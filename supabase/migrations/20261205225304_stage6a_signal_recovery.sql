-- Stage 6A checkpoint 3: reviewed signal-assisted opening, stable
-- deduplication, recurrence, and conservative recovery evidence.

create table public.incident_response_policies (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 180),
  category text not null check (category in (
    'workflow_failure','source_outage','authentication','integration_failure','data_freshness',
    'performance_degradation','processing_backlog','external_provider_outage',
    'business_process_disruption','other'
  )),
  signal_type text check (signal_type is null or length(trim(signal_type)) between 2 and 120),
  workflow_id uuid,
  measurement_source_id uuid,
  recurrence_window_minutes integer not null default 0 check (recurrence_window_minutes between 0 and 525600),
  move_to_monitoring_on_recovery boolean not null default false,
  auto_resolution_enabled boolean not null default false,
  recovery_evidence_count integer not null default 0 check (recovery_evidence_count between 0 and 1000),
  status text not null default 'active' check (status in ('active','disabled')),
  created_by_membership_id uuid,
  updated_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  check (num_nonnulls(workflow_id,measurement_source_id)<=1),
  check (not auto_resolution_enabled or recovery_evidence_count>0),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete cascade,
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (created_by_membership_id),
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (updated_by_membership_id)
);

create table public.incident_recovery_observations (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  evidence_type text not null check (evidence_type in (
    'workflow_success','source_healthy','signal_resolved','metric_recovered','manual_observation'
  )),
  evidence_reference text not null check (length(trim(evidence_reference)) between 2 and 500),
  summary text not null check (length(trim(summary)) between 2 and 1000),
  source_signal_id uuid,
  actor_membership_id uuid,
  recorded_by text not null check (recorded_by in ('automation','internal_user')),
  observed_at timestamptz not null,
  created_at timestamptz not null default now(),
  unique (organization_id,incident_id,evidence_reference),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,source_signal_id) references public.operational_signals(organization_id,id) on delete set null (source_signal_id),
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete set null (actor_membership_id),
  check (evidence_reference !~* '(bearer[[:space:]]|password=|token=|api[_-]?key=)')
);

create index incident_response_policies_lookup_idx on public.incident_response_policies
  (organization_id,category,status,workflow_id,measurement_source_id);
create index incident_response_policies_workflow_fk_idx on public.incident_response_policies (organization_id,workflow_id);
create index incident_response_policies_source_fk_idx on public.incident_response_policies (organization_id,measurement_source_id);
create index incident_response_policies_created_by_fk_idx on public.incident_response_policies (organization_id,created_by_membership_id);
create index incident_response_policies_updated_by_fk_idx on public.incident_response_policies (organization_id,updated_by_membership_id);
create index incident_recovery_timeline_idx on public.incident_recovery_observations (organization_id,incident_id,observed_at desc,id desc);
create index incident_recovery_signal_fk_idx on public.incident_recovery_observations (organization_id,source_signal_id);
create index incident_recovery_actor_fk_idx on public.incident_recovery_observations (organization_id,actor_membership_id);

create function private.stage6a_guard_response_policy() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if (select auth.role())='service_role' then raise insufficient_privilege using message='Incident policies require human review'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor;
  elsif new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.created_by_membership_id is distinct from old.created_by_membership_id then
    raise check_violation using message='Incident policy identity is immutable';
  end if;
  new.updated_by_membership_id:=actor;
  return new;
end $$;
revoke all on function private.stage6a_guard_response_policy() from public,anon,authenticated,service_role;
create trigger incident_response_policies_guard before insert or update on public.incident_response_policies
  for each row execute function private.stage6a_guard_response_policy();
create trigger incident_response_policies_updated_at before update on public.incident_response_policies
  for each row execute function public.set_updated_at();

-- Replace the checkpoint-2 guard with a narrow automation exception. Direct
-- service-role writes remain blocked; only the recovery RPC sets this local
-- transaction flag, and only monitoring/resolved transitions are accepted.
create or replace function private.stage6a_guard_incident() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; owner_valid boolean; automated_recovery boolean;
begin
  automated_recovery:=(select auth.role())='service_role'
    and current_setting('delaro.incident_automation',true)='recovery';
  actor:=private.stage6a_incident_actor(new.organization_id);
  if (select auth.role())='service_role' and not automated_recovery then
    raise insufficient_privilege using message='Use a governed incident automation function';
  end if;
  if actor is null and not automated_recovery then
    raise insufficient_privilege using message='Internal incident access required';
  end if;

  if tg_op='INSERT' then
    if automated_recovery then raise insufficient_privilege using message='Recovery automation cannot create incidents'; end if;
    if new.status<>'open' then raise check_violation using message='New incidents must begin open'; end if;
    new.incident_number:=private.stage6a_next_incident_number(new.organization_id);
    new.created_by_membership_id:=actor;
    new.reported_by_membership_id:=coalesce(new.reported_by_membership_id,actor);
    new.first_detected_at:=coalesce(new.first_detected_at,clock_timestamp());
    new.detected_at:=coalesce(new.detected_at,new.first_detected_at);
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.incident_number is distinct from old.incident_number or new.created_at is distinct from old.created_at
      or new.created_by_membership_id is distinct from old.created_by_membership_id
      or new.first_detected_at is distinct from old.first_detected_at then
      raise check_violation using message='Incident identity and origin are immutable';
    end if;
    if new.status is distinct from old.status and not private.stage6a_valid_incident_transition(old.status,new.status) then
      raise check_violation using message='Invalid incident lifecycle transition';
    end if;
    if automated_recovery then
      if new.status is not distinct from old.status or new.status not in ('monitoring','resolved') then
        raise insufficient_privilege using message='Recovery automation may only monitor or resolve';
      end if;
      if new.title is distinct from old.title or new.client_summary is distinct from old.client_summary
        or new.severity is distinct from old.severity or new.category is distinct from old.category
        or new.source_type is distinct from old.source_type or new.primary_signal_id is distinct from old.primary_signal_id
        or new.workflow_id is distinct from old.workflow_id or new.measurement_source_id is distinct from old.measurement_source_id
        or new.system_id is distinct from old.system_id or new.process_id is distinct from old.process_id
        or new.operational_area_id is distinct from old.operational_area_id or new.metric_id is distinct from old.metric_id
        or new.owner_membership_id is distinct from old.owner_membership_id
        or new.reported_by_membership_id is distinct from old.reported_by_membership_id
        or new.client_visibility is distinct from old.client_visibility or new.significant is distinct from old.significant then
        raise insufficient_privilege using message='Recovery automation cannot change reviewed incident fields';
      end if;
    end if;
  end if;

  if not automated_recovery and new.owner_membership_id is not null then
    select exists(select 1 from public.organization_memberships membership
      where membership.organization_id=new.organization_id and membership.id=new.owner_membership_id
        and membership.status='active' and membership.role in ('delaro_admin','delaro_consultant')) into owner_valid;
    if not owner_valid then raise check_violation using message='Incident owner must be an active Delaro member'; end if;
  end if;
  if not automated_recovery and (tg_op='INSERT' or new.owner_membership_id is distinct from old.owner_membership_id) then
    if new.owner_membership_id is null then
      new.owner_assigned_at:=null; new.owner_assigned_by_membership_id:=null;
    else
      new.owner_assigned_at:=clock_timestamp(); new.owner_assigned_by_membership_id:=actor;
    end if;
  end if;

  if not automated_recovery and tg_op='UPDATE' and new.client_visibility is distinct from old.client_visibility then
    if new.client_visibility='internal_only' then
      new.client_reviewed_by_membership_id:=null; new.client_reviewed_at:=null;
    else
      new.client_reviewed_by_membership_id:=actor; new.client_reviewed_at:=clock_timestamp();
    end if;
  elsif tg_op='INSERT' and new.client_visibility<>'internal_only' then
    new.client_reviewed_by_membership_id:=actor; new.client_reviewed_at:=clock_timestamp();
  end if;

  if tg_op='UPDATE' and new.status is distinct from old.status then
    case new.status
      when 'acknowledged' then new.acknowledged_at:=clock_timestamp();
      when 'investigating' then
        new.acknowledged_at:=coalesce(old.acknowledged_at,clock_timestamp());
        new.investigation_started_at:=coalesce(old.investigation_started_at,clock_timestamp());
      when 'mitigating' then
        new.acknowledged_at:=coalesce(old.acknowledged_at,clock_timestamp());
        new.investigation_started_at:=coalesce(old.investigation_started_at,clock_timestamp());
      when 'monitoring' then
        new.acknowledged_at:=coalesce(old.acknowledged_at,clock_timestamp());
        new.investigation_started_at:=coalesce(old.investigation_started_at,clock_timestamp());
        new.mitigated_at:=coalesce(old.mitigated_at,clock_timestamp());
      when 'resolved' then
        new.acknowledged_at:=coalesce(old.acknowledged_at,clock_timestamp());
        new.investigation_started_at:=coalesce(old.investigation_started_at,clock_timestamp());
        new.resolved_at:=clock_timestamp(); new.closed_at:=null;
      when 'closed' then new.closed_at:=clock_timestamp();
      when 'open' then
        new.recurrence_count:=old.recurrence_count+1; new.detected_at:=clock_timestamp();
        new.acknowledged_at:=null; new.investigation_started_at:=null; new.mitigated_at:=null;
        new.resolved_at:=null; new.closed_at:=null;
      when 'dismissed' then
        new.acknowledged_at:=null; new.investigation_started_at:=null; new.mitigated_at:=null;
        new.resolved_at:=null; new.closed_at:=null;
      else null;
    end case;
  end if;
  return new;
end $$;
revoke all on function private.stage6a_guard_incident() from public,anon,authenticated,service_role;

create function public.open_incident_from_signal(
  target_organization_id uuid,
  target_signal_id uuid,
  target_category text,
  target_severity text,
  target_title text,
  target_client_summary text,
  target_owner_membership_id uuid
) returns uuid
language plpgsql security definer set search_path='' as $$
declare actor uuid; signal public.operational_signals%rowtype; identity text; incident_id uuid;
  recurrence_minutes integer:=0; recent public.incidents%rowtype;
begin
  actor:=private.stage6a_incident_actor(target_organization_id);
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

create function public.record_incident_recovery(
  target_organization_id uuid,
  target_incident_id uuid,
  target_evidence_type text,
  target_evidence_reference text,
  target_summary text,
  target_observed_at timestamptz,
  target_signal_id uuid default null
) returns text
language plpgsql security definer set search_path='' as $$
declare incident public.incidents%rowtype; policy public.incident_response_policies%rowtype;
  evidence_count integer; inserted_id bigint; next_status text;
begin
  if (select auth.role())<>'service_role' then raise insufficient_privilege using message='Service role required'; end if;
  select * into incident from public.incidents item
    where item.organization_id=target_organization_id and item.id=target_incident_id for update;
  if not found then raise foreign_key_violation using message='Incident not found'; end if;
  if incident.status in ('closed','dismissed') then return incident.status; end if;

  insert into public.incident_recovery_observations(
    organization_id,incident_id,evidence_type,evidence_reference,summary,source_signal_id,recorded_by,observed_at
  ) values (
    target_organization_id,target_incident_id,target_evidence_type,target_evidence_reference,target_summary,target_signal_id,'automation',target_observed_at
  ) on conflict (organization_id,incident_id,evidence_reference) do nothing returning id into inserted_id;
  if inserted_id is null then return incident.status; end if;
  insert into public.incident_events(organization_id,incident_id,event_type,summary,metadata,occurred_at)
  values(target_organization_id,target_incident_id,'recovery_observed','Recovery evidence recorded.',
    jsonb_build_object('evidenceType',target_evidence_type,'evidenceReference',target_evidence_reference),target_observed_at);

  select * into policy from public.incident_response_policies candidate
  where candidate.organization_id=target_organization_id and candidate.status='active' and candidate.category=incident.category
    and (candidate.workflow_id is null or candidate.workflow_id=incident.workflow_id)
    and (candidate.measurement_source_id is null or candidate.measurement_source_id=incident.measurement_source_id)
  order by ((candidate.workflow_id is not null)::int+(candidate.measurement_source_id is not null)::int) desc,candidate.created_at desc limit 1;
  if not found then return incident.status; end if;

  select count(*) into evidence_count from public.incident_recovery_observations observation
  where observation.organization_id=target_organization_id and observation.incident_id=target_incident_id
    and observation.observed_at>=incident.detected_at;
  perform set_config('delaro.incident_automation','recovery',true);
  if policy.auto_resolution_enabled and evidence_count>=policy.recovery_evidence_count
    and incident.status in ('acknowledged','investigating','mitigating','monitoring') then
    next_status:='resolved';
  elsif policy.move_to_monitoring_on_recovery and incident.status in ('acknowledged','investigating','mitigating') then
    next_status:='monitoring';
  else
    return incident.status;
  end if;
  update public.incidents set status=next_status where organization_id=target_organization_id and id=target_incident_id;
  return next_status;
end $$;
revoke all on function public.record_incident_recovery(uuid,uuid,text,text,text,timestamptz,uuid) from public,anon,authenticated,service_role;
grant execute on function public.record_incident_recovery(uuid,uuid,text,text,text,timestamptz,uuid) to service_role;

alter table public.incident_response_policies enable row level security;
alter table public.incident_recovery_observations enable row level security;
revoke all on public.incident_response_policies,public.incident_recovery_observations from anon,authenticated;
grant select,insert,update on public.incident_response_policies to authenticated;
grant select on public.incident_recovery_observations to authenticated;
create policy "Internal users manage incident response policies" on public.incident_response_policies for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read incident recovery evidence" on public.incident_recovery_observations for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));

comment on function public.open_incident_from_signal(uuid,uuid,text,text,text,text,uuid) is
  'Human-reviewed signal-assisted incident opening with active-condition deduplication and configured recurrence.';
comment on function public.record_incident_recovery(uuid,uuid,text,text,text,timestamptz,uuid) is
  'Service-only recovery evidence ingestion. May monitor or resolve under explicit policy; never closes an incident.';
