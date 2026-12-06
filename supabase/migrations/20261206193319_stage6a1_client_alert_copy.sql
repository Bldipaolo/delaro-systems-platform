-- Stage 6A.1: client alerts must describe the lifecycle event that produced
-- them. Reviewed client updates take precedence; conservative generated copy
-- is used only when no matching reviewed update existed at event time.

create function private.stage6a_client_alert_message(
  target_incident_id uuid,
  target_alert_type text,
  target_at timestamptz
) returns text
language plpgsql security definer set search_path='' as $$
declare
  incident public.incidents%rowtype;
  candidate_types text[];
  reviewed_summary text;
begin
  select * into incident
  from public.incidents item
  where item.id=target_incident_id;

  if not found or incident.client_visibility<>'client_visible' then
    return null;
  end if;

  candidate_types:=case target_alert_type
    when 'opened' then array['investigating','general']::text[]
    when 'reopened' then array['investigating','general']::text[]
    when 'recovery_observed' then array['monitoring','general']::text[]
    when 'resolved' then array['resolved']::text[]
    when 'severity_changed' then array['general']::text[]
    else array[]::text[]
  end;

  select update_record.summary into reviewed_summary
  from public.incident_client_updates update_record
  where update_record.organization_id=incident.organization_id
    and update_record.incident_id=incident.id
    and update_record.publication_status='published'
    and update_record.update_type=any(candidate_types)
    and update_record.published_at is not null
    and update_record.published_at<=target_at
  order by array_position(candidate_types,update_record.update_type),
    update_record.published_at desc,
    update_record.id desc
  limit 1;

  if reviewed_summary is not null then
    return reviewed_summary;
  end if;

  return case target_alert_type
    when 'opened' then incident.client_summary
    when 'reopened' then 'This issue has recurred. ' || incident.client_summary
    when 'recovery_observed' then 'Recovery has been observed. Delaro is monitoring for stable operation.'
    when 'resolved' then 'This incident has been resolved and normal operation has been restored.'
    when 'severity_changed' then 'The client-visible severity for this incident is now '
      || initcap(replace(incident.severity,'_',' '))
      || '. Delaro is continuing to monitor the response.'
    else null
  end;
end $$;

revoke all on function private.stage6a_client_alert_message(uuid,text,timestamptz)
  from public,anon,authenticated,service_role;

create or replace function private.stage6a_queue_rule_alert(
  target_incident_id uuid,
  target_rule_id uuid,
  target_alert_type text,
  target_token text,
  target_incident_event_id bigint,
  target_at timestamptz
) returns integer
language plpgsql security definer set search_path='' as $$
declare
  incident public.incidents%rowtype;
  rule public.incident_alert_rules%rowtype;
  recipient public.organization_memberships%rowtype;
  queued integer:=0;
  allowed boolean;
  key text;
  client_message text;
begin
  select * into incident from public.incidents where id=target_incident_id;
  select * into rule from public.incident_alert_rules
    where id=target_rule_id and organization_id=incident.organization_id and status='active';
  if not found then return 0; end if;
  if private.stage6a_alert_severity_rank(incident.severity)<private.stage6a_alert_severity_rank(rule.minimum_severity)
    or (rule.category is not null and rule.category<>incident.category)
    or (rule.workflow_id is not null and rule.workflow_id is distinct from incident.workflow_id)
    or (rule.measurement_source_id is not null and rule.measurement_source_id is distinct from incident.measurement_source_id)
    or (rule.audience='client' and incident.client_visibility<>'client_visible') then return 0; end if;

  if rule.audience='client' then
    client_message:=private.stage6a_client_alert_message(incident.id,target_alert_type,target_at);
    if client_message is null then return 0; end if;
  end if;
  allowed:=private.stage6a_alert_within_business_hours(rule,incident.severity,target_at);

  for recipient in
    select membership.* from public.organization_memberships membership
    where membership.organization_id=incident.organization_id and membership.status='active' and (
      (rule.recipient_type='owner' and membership.id=incident.owner_membership_id) or
      (rule.recipient_type='membership' and membership.id=rule.recipient_membership_id) or
      (rule.recipient_type='internal_admins' and membership.role='delaro_admin')
    )
  loop
    key:=encode(extensions.digest(
      incident.organization_id::text || '|' || incident.id::text || '|' || rule.id::text || '|' || recipient.id::text || '|' || target_alert_type || '|' || target_token,
      'sha256'
    ),'hex');
    insert into public.incident_alerts(
      organization_id,incident_id,incident_event_id,rule_id,recipient_membership_id,audience,channel,alert_type,
      dedup_key,subject,message,status,defer_reason,delivered_at
    ) values (
      incident.organization_id,incident.id,target_incident_event_id,rule.id,recipient.id,rule.audience,rule.channel,target_alert_type,key,
      incident.reference || ' · ' || incident.title,
      case when rule.audience='client' then client_message
        else incident.reference || ' is ' || replace(incident.status,'_',' ') || ' with ' || incident.severity || ' severity.' end,
      case when not allowed then 'deferred' when rule.channel='in_app' then 'delivered' else 'pending' end,
      case when not allowed then 'outside_business_hours' end,
      case when allowed and rule.channel='in_app' then target_at end
    ) on conflict (organization_id,dedup_key) do nothing;
    if found then queued:=queued+1; end if;
  end loop;
  return queued;
end $$;

revoke all on function private.stage6a_queue_rule_alert(uuid,uuid,text,text,bigint,timestamptz)
  from public,anon,authenticated,service_role;

comment on function private.stage6a_client_alert_message(uuid,text,timestamptz) is
  'Returns reviewed or conservative lifecycle-aware client alert copy without internal diagnostics.';
