-- The reviewed signal-opening RPC needs no elevated privileges. Run it as the
-- caller so table RLS remains in force in addition to the explicit role check.
create or replace function public.open_incident_from_signal(
  target_organization_id uuid,
  target_signal_id uuid,
  target_category text,
  target_severity text,
  target_title text,
  target_client_summary text,
  target_owner_membership_id uuid
) returns uuid
language plpgsql security invoker set search_path='' as $$
declare actor uuid; signal public.operational_signals%rowtype; identity text; incident_id uuid;
  recurrence_minutes integer:=0; recent public.incidents%rowtype;
begin
  select membership.id into actor
  from public.organization_memberships membership
  where membership.organization_id=target_organization_id
    and membership.user_id=(select auth.uid())
    and membership.status='active'
    and membership.role in ('delaro_admin','delaro_consultant')
  order by membership.created_at limit 1;
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  select * into signal from public.operational_signals item
    where item.organization_id=target_organization_id and item.id=target_signal_id;
  if not found then raise foreign_key_violation using message='Signal is unavailable in this organization'; end if;
  identity:=encode(extensions.digest(
    target_organization_id::text || '|' || target_category || '|' || signal.entity_type || '|' || signal.related_entity_id::text,
    'sha256'
  ),'hex');
  perform pg_advisory_xact_lock(hashtextextended(identity,0));

  select incident.id into incident_id from public.incidents incident
  where incident.organization_id=target_organization_id and incident.identity_key=identity
    and incident.status in ('open','acknowledged','investigating','mitigating','monitoring')
  order by incident.detected_at desc limit 1;
  if incident_id is not null then
    insert into public.incident_signal_links(organization_id,incident_id,signal_id,relationship)
    values(target_organization_id,incident_id,target_signal_id,'supporting') on conflict do nothing;
    return incident_id;
  end if;

  select policy.recurrence_window_minutes into recurrence_minutes
  from public.incident_response_policies policy
  where policy.organization_id=target_organization_id and policy.status='active' and policy.category=target_category
    and (policy.signal_type is null or policy.signal_type=signal.signal_type)
    and (policy.workflow_id is null or policy.workflow_id=signal.workflow_id)
    and (policy.measurement_source_id is null or policy.measurement_source_id=signal.measurement_source_id)
  order by ((policy.workflow_id is not null)::int+(policy.measurement_source_id is not null)::int+(policy.signal_type is not null)::int) desc,
    policy.created_at desc limit 1;
  recurrence_minutes:=coalesce(recurrence_minutes,0);
  if recurrence_minutes>0 then
    select * into recent from public.incidents incident
    where incident.organization_id=target_organization_id and incident.identity_key=identity
      and incident.status in ('resolved','closed','dismissed')
      and coalesce(incident.closed_at,incident.resolved_at,incident.updated_at)>=clock_timestamp()-make_interval(mins=>recurrence_minutes)
    order by coalesce(incident.closed_at,incident.resolved_at,incident.updated_at) desc limit 1;
    if found then
      update public.incidents set status='open',primary_signal_id=target_signal_id where id=recent.id returning id into incident_id;
      insert into public.incident_signal_links(organization_id,incident_id,signal_id,relationship)
      values(target_organization_id,incident_id,target_signal_id,'supporting') on conflict do nothing;
      return incident_id;
    end if;
  end if;

  insert into public.incidents(
    organization_id,identity_key,title,client_summary,severity,category,source_type,primary_signal_id,
    workflow_id,measurement_source_id,process_id,operational_area_id,metric_id,owner_membership_id
  ) values (
    target_organization_id,identity,target_title,target_client_summary,target_severity,target_category,'operational_signal',target_signal_id,
    signal.workflow_id,signal.measurement_source_id,signal.process_id,signal.operational_area_id,signal.metric_id,target_owner_membership_id
  ) returning id into incident_id;
  insert into public.incident_signal_links(organization_id,incident_id,signal_id,relationship)
  values(target_organization_id,incident_id,target_signal_id,'primary');
  return incident_id;
end $$;
revoke all on function public.open_incident_from_signal(uuid,uuid,text,text,text,text,uuid) from public,anon,authenticated,service_role;
grant execute on function public.open_incident_from_signal(uuid,uuid,text,text,text,text,uuid) to authenticated;
