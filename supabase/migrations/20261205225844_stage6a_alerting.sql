-- Stage 6A checkpoint 4: alerts notify people about incidents; incidents stay
-- the system of record. Delivery rows never contain provider credentials.

alter table public.incident_events add constraint incident_events_organization_id_id_key unique (organization_id,id);

create table public.incident_alert_rules (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 2 and 180),
  channel text not null check (channel in ('in_app','email','slack','teams')),
  audience text not null default 'internal' check (audience in ('internal','client')),
  trigger_event text not null check (trigger_event in (
    'opened','severity_changed','unacknowledged','reopened','resolved','recovery_observed'
  )),
  minimum_severity text not null default 'high' check (minimum_severity in ('low','medium','high','critical')),
  category text,
  workflow_id uuid,
  measurement_source_id uuid,
  recipient_type text not null check (recipient_type in ('owner','membership','internal_admins')),
  recipient_membership_id uuid,
  unacknowledged_minutes integer check (unacknowledged_minutes is null or unacknowledged_minutes between 1 and 10080),
  business_hours_only boolean not null default false,
  business_timezone text,
  business_start time,
  business_end time,
  business_days smallint[],
  critical_overrides_business_hours boolean not null default true,
  status text not null default 'active' check (status in ('active','disabled')),
  created_by_membership_id uuid,
  updated_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  check ((recipient_type='membership') = (recipient_membership_id is not null)),
  check ((trigger_event='unacknowledged') = (unacknowledged_minutes is not null)),
  check (not business_hours_only or (
    business_timezone is not null and business_start is not null and business_end is not null
    and business_days is not null and cardinality(business_days)>0
  )),
  check (business_days is null or business_days <@ array[1,2,3,4,5,6,7]::smallint[]),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete cascade,
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete cascade,
  foreign key (organization_id,recipient_membership_id) references public.organization_memberships(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (created_by_membership_id),
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (updated_by_membership_id)
);

create table public.incident_alerts (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  incident_event_id bigint,
  rule_id uuid not null,
  recipient_membership_id uuid not null,
  audience text not null check (audience in ('internal','client')),
  channel text not null check (channel in ('in_app','email','slack','teams')),
  alert_type text not null check (alert_type in (
    'opened','severity_changed','unacknowledged','reopened','resolved','recovery_observed'
  )),
  dedup_key text not null check (dedup_key ~ '^[0-9a-f]{64}$'),
  subject text not null check (length(trim(subject)) between 2 and 240),
  message text not null check (length(trim(message)) between 2 and 2000),
  status text not null check (status in ('pending','deferred','delivering','delivered','failed','suppressed','cancelled')),
  defer_reason text,
  read_at timestamptz,
  first_queued_at timestamptz not null default now(),
  last_attempt_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,dedup_key),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,incident_event_id) references public.incident_events(organization_id,id) on delete set null (incident_event_id),
  foreign key (organization_id,rule_id) references public.incident_alert_rules(organization_id,id) on delete restrict,
  foreign key (organization_id,recipient_membership_id) references public.organization_memberships(organization_id,id) on delete cascade
);

create table public.incident_alert_deliveries (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  alert_id uuid not null,
  provider text not null check (length(trim(provider)) between 2 and 80),
  outcome text not null check (outcome in ('delivered','failed','deferred','suppressed')),
  provider_reference text check (provider_reference is null or length(provider_reference)<=500),
  error_code text check (error_code is null or length(error_code)<=120),
  error_summary text check (error_summary is null or length(error_summary)<=1000),
  attempted_at timestamptz not null default now(),
  foreign key (organization_id,alert_id) references public.incident_alerts(organization_id,id) on delete cascade,
  check (coalesce(provider_reference,'') !~* '(bearer[[:space:]]|password=|token=|api[_-]?key=)'),
  check (coalesce(error_summary,'') !~* '(bearer[[:space:]]|password=|token=|api[_-]?key=)')
);

create index incident_alert_rules_match_idx on public.incident_alert_rules
  (organization_id,status,trigger_event,minimum_severity,category);
create index incident_alert_rules_workflow_fk_idx on public.incident_alert_rules (organization_id,workflow_id);
create index incident_alert_rules_source_fk_idx on public.incident_alert_rules (organization_id,measurement_source_id);
create index incident_alert_rules_recipient_fk_idx on public.incident_alert_rules (organization_id,recipient_membership_id);
create index incident_alert_rules_created_by_fk_idx on public.incident_alert_rules (organization_id,created_by_membership_id);
create index incident_alert_rules_updated_by_fk_idx on public.incident_alert_rules (organization_id,updated_by_membership_id);
create index incident_alerts_inbox_idx on public.incident_alerts (recipient_membership_id,read_at,created_at desc,id desc)
  where channel='in_app' and status='delivered';
create index incident_alerts_delivery_queue_idx on public.incident_alerts (status,channel,first_queued_at,id)
  where status in ('pending','deferred','failed');
create index incident_alerts_incident_idx on public.incident_alerts (organization_id,incident_id,created_at desc,id desc);
create index incident_alerts_event_fk_idx on public.incident_alerts (incident_event_id);
create index incident_alerts_rule_fk_idx on public.incident_alerts (organization_id,rule_id);
create index incident_alerts_recipient_fk_idx on public.incident_alerts (organization_id,recipient_membership_id);
create index incident_alert_deliveries_alert_idx on public.incident_alert_deliveries (organization_id,alert_id,attempted_at desc,id desc);

create function private.stage6a_alert_severity_rank(value text)
returns integer language sql immutable set search_path='' as $$
  select case value when 'low' then 1 when 'medium' then 2 when 'high' then 3 when 'critical' then 4 else 0 end
$$;
revoke all on function private.stage6a_alert_severity_rank(text) from public,anon,authenticated,service_role;

create function private.stage6a_alert_within_business_hours(
  target_rule public.incident_alert_rules,
  target_severity text,
  target_at timestamptz
) returns boolean language plpgsql stable security definer set search_path='' as $$
declare local_time timestamp; local_day smallint;
begin
  if not target_rule.business_hours_only then return true; end if;
  if target_severity='critical' and target_rule.critical_overrides_business_hours then return true; end if;
  local_time:=target_at at time zone target_rule.business_timezone;
  local_day:=extract(isodow from local_time)::smallint;
  return local_day=any(target_rule.business_days)
    and local_time::time>=target_rule.business_start and local_time::time<target_rule.business_end;
end $$;
revoke all on function private.stage6a_alert_within_business_hours(public.incident_alert_rules,text,timestamptz) from public,anon,authenticated,service_role;

create function private.stage6a_guard_alert_rule() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; recipient_role text;
begin
  if (select auth.role())='service_role' then raise insufficient_privilege using message='Alert rules require human review'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal alert access required'; end if;
  if new.business_hours_only and not exists(select 1 from pg_catalog.pg_timezone_names where name=new.business_timezone) then
    raise check_violation using message='Alert business timezone is invalid';
  end if;
  if new.channel in ('slack','teams') then
    raise feature_not_supported using message='External chat delivery requires a configured adapter';
  end if;
  if new.recipient_membership_id is not null then
    select membership.role::text into recipient_role from public.organization_memberships membership
    where membership.organization_id=new.organization_id and membership.id=new.recipient_membership_id and membership.status='active';
    if recipient_role is null then raise check_violation using message='Alert recipient must be an active organization member'; end if;
    if new.audience='internal' and recipient_role not in ('delaro_admin','delaro_consultant') then
      raise check_violation using message='Internal alerts require an internal Delaro recipient';
    end if;
    if new.audience='client' and recipient_role not in ('client_admin','client_user','read_only') then
      raise check_violation using message='Client alerts require a client recipient';
    end if;
  end if;
  if new.audience='client' and new.recipient_type<>'membership' then
    raise check_violation using message='Client alert rules require an explicit recipient';
  end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor;
  elsif new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.created_by_membership_id is distinct from old.created_by_membership_id then
    raise check_violation using message='Alert rule identity is immutable';
  end if;
  new.updated_by_membership_id:=actor;
  return new;
end $$;
revoke all on function private.stage6a_guard_alert_rule() from public,anon,authenticated,service_role;
create trigger incident_alert_rules_guard before insert or update on public.incident_alert_rules
  for each row execute function private.stage6a_guard_alert_rule();
create trigger incident_alert_rules_updated_at before update on public.incident_alert_rules
  for each row execute function public.set_updated_at();

create function private.stage6a_queue_rule_alert(
  target_incident_id uuid,
  target_rule_id uuid,
  target_alert_type text,
  target_token text,
  target_incident_event_id bigint,
  target_at timestamptz
) returns integer
language plpgsql security definer set search_path='' as $$
declare incident public.incidents%rowtype; rule public.incident_alert_rules%rowtype;
  recipient public.organization_memberships%rowtype; queued integer:=0; allowed boolean; key text;
begin
  select * into incident from public.incidents where id=target_incident_id;
  select * into rule from public.incident_alert_rules where id=target_rule_id and organization_id=incident.organization_id and status='active';
  if not found then return 0; end if;
  if private.stage6a_alert_severity_rank(incident.severity)<private.stage6a_alert_severity_rank(rule.minimum_severity)
    or (rule.category is not null and rule.category<>incident.category)
    or (rule.workflow_id is not null and rule.workflow_id is distinct from incident.workflow_id)
    or (rule.measurement_source_id is not null and rule.measurement_source_id is distinct from incident.measurement_source_id)
    or (rule.audience='client' and incident.client_visibility<>'client_visible') then return 0; end if;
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
      case when rule.audience='client' then incident.client_summary
        else incident.reference || ' is ' || replace(incident.status,'_',' ') || ' with ' || incident.severity || ' severity.' end,
      case when not allowed then 'deferred' when rule.channel='in_app' then 'delivered' else 'pending' end,
      case when not allowed then 'outside_business_hours' end,
      case when allowed and rule.channel='in_app' then target_at end
    ) on conflict (organization_id,dedup_key) do nothing;
    if found then queued:=queued+1; end if;
  end loop;
  return queued;
end $$;
revoke all on function private.stage6a_queue_rule_alert(uuid,uuid,text,text,bigint,timestamptz) from public,anon,authenticated,service_role;

create function private.stage6a_queue_incident_event_alerts() returns trigger
language plpgsql security definer set search_path='' as $$
declare incident public.incidents%rowtype; rule public.incident_alert_rules%rowtype; token text;
begin
  if new.event_type not in ('opened','severity_changed','reopened','resolved','recovery_observed') then return new; end if;
  select * into incident from public.incidents where organization_id=new.organization_id and id=new.incident_id;
  if not found then return new; end if;
  token:=incident.detected_at::text || '|' || coalesce(new.to_severity,'');
  for rule in select * from public.incident_alert_rules candidate
    where candidate.organization_id=new.organization_id and candidate.status='active' and candidate.trigger_event=new.event_type
  loop
    perform private.stage6a_queue_rule_alert(incident.id,rule.id,new.event_type,token,new.id,new.occurred_at);
  end loop;
  return new;
end $$;
revoke all on function private.stage6a_queue_incident_event_alerts() from public,anon,authenticated,service_role;
create trigger incident_events_alerts after insert on public.incident_events
  for each row execute function private.stage6a_queue_incident_event_alerts();

create function public.queue_due_incident_escalations(target_at timestamptz default now()) returns integer
language plpgsql security definer set search_path='' as $$
declare incident public.incidents%rowtype; rule public.incident_alert_rules%rowtype; queued integer:=0;
begin
  if (select auth.role())<>'service_role' then raise insufficient_privilege using message='Service role required'; end if;
  for incident in select item.* from public.incidents item
    where item.status='open' and item.acknowledged_at is null
  loop
    for rule in select candidate.* from public.incident_alert_rules candidate
      where candidate.organization_id=incident.organization_id and candidate.status='active'
        and candidate.trigger_event='unacknowledged'
        and incident.detected_at+make_interval(mins=>candidate.unacknowledged_minutes)<=target_at
    loop
      queued:=queued+private.stage6a_queue_rule_alert(
        incident.id,rule.id,'unacknowledged',incident.detected_at::text,null,target_at
      );
    end loop;
  end loop;
  return queued;
end $$;
revoke all on function public.queue_due_incident_escalations(timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.queue_due_incident_escalations(timestamptz) to service_role;

create function public.release_due_incident_alerts(target_at timestamptz default now()) returns integer
language plpgsql security definer set search_path='' as $$
declare alert public.incident_alerts%rowtype; incident public.incidents%rowtype;
  rule public.incident_alert_rules%rowtype; released integer:=0;
begin
  if (select auth.role())<>'service_role' then raise insufficient_privilege using message='Service role required'; end if;
  for alert in select item.* from public.incident_alerts item where item.status='deferred' for update skip locked
  loop
    select * into incident from public.incidents where organization_id=alert.organization_id and id=alert.incident_id;
    select * into rule from public.incident_alert_rules where organization_id=alert.organization_id and id=alert.rule_id and status='active';
    if found and private.stage6a_alert_within_business_hours(rule,incident.severity,target_at) then
      update public.incident_alerts set status=case when alert.channel='in_app' then 'delivered' else 'pending' end,
        defer_reason=null,delivered_at=case when alert.channel='in_app' then target_at else delivered_at end
      where id=alert.id;
      released:=released+1;
    end if;
  end loop;
  return released;
end $$;
revoke all on function public.release_due_incident_alerts(timestamptz) from public,anon,authenticated,service_role;
grant execute on function public.release_due_incident_alerts(timestamptz) to service_role;

create function private.stage6a_guard_alert_read() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if (select auth.role())='service_role' then return new; end if;
  if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.incident_id is distinct from old.incident_id or new.rule_id is distinct from old.rule_id
    or new.recipient_membership_id is distinct from old.recipient_membership_id or new.audience is distinct from old.audience
    or new.channel is distinct from old.channel or new.alert_type is distinct from old.alert_type
    or new.dedup_key is distinct from old.dedup_key or new.subject is distinct from old.subject
    or new.message is distinct from old.message or new.status is distinct from old.status
    or new.first_queued_at is distinct from old.first_queued_at or new.delivered_at is distinct from old.delivered_at then
    raise insufficient_privilege using message='Alert recipients may only update read state';
  end if;
  return new;
end $$;
revoke all on function private.stage6a_guard_alert_read() from public,anon,authenticated,service_role;
create trigger incident_alerts_read_guard before update on public.incident_alerts
  for each row execute function private.stage6a_guard_alert_read();
create trigger incident_alerts_updated_at before update on public.incident_alerts
  for each row execute function public.set_updated_at();

create function public.record_incident_alert_delivery(
  target_alert_id uuid,
  target_outcome text,
  target_provider text,
  target_provider_reference text default null,
  target_error_code text default null,
  target_error_summary text default null
) returns void
language plpgsql security definer set search_path='' as $$
declare alert public.incident_alerts%rowtype;
begin
  if (select auth.role())<>'service_role' then raise insufficient_privilege using message='Service role required'; end if;
  select * into alert from public.incident_alerts where id=target_alert_id for update;
  if not found then raise foreign_key_violation using message='Alert not found'; end if;
  insert into public.incident_alert_deliveries(
    organization_id,alert_id,provider,outcome,provider_reference,error_code,error_summary
  ) values(alert.organization_id,alert.id,target_provider,target_outcome,target_provider_reference,target_error_code,target_error_summary);
  update public.incident_alerts set
    status=case target_outcome when 'delivered' then 'delivered' when 'failed' then 'failed'
      when 'deferred' then 'deferred' else 'suppressed' end,
    last_attempt_at=clock_timestamp(),delivered_at=case when target_outcome='delivered' then clock_timestamp() else delivered_at end
  where id=alert.id;
end $$;
revoke all on function public.record_incident_alert_delivery(uuid,text,text,text,text,text) from public,anon,authenticated,service_role;
grant execute on function public.record_incident_alert_delivery(uuid,text,text,text,text,text) to service_role;

alter table public.incident_alert_rules enable row level security;
alter table public.incident_alerts enable row level security;
alter table public.incident_alert_deliveries enable row level security;
revoke all on public.incident_alert_rules,public.incident_alerts,public.incident_alert_deliveries from anon,authenticated;
grant select,insert,update on public.incident_alert_rules to authenticated;
grant select,update on public.incident_alerts to authenticated;
grant select on public.incident_alert_deliveries to authenticated;
create policy "Internal users manage incident alert rules" on public.incident_alert_rules for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Authorized users read incident alerts" on public.incident_alerts for select to authenticated
  using (
    private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[])
    or exists(select 1 from public.organization_memberships membership
      where membership.organization_id=incident_alerts.organization_id and membership.id=incident_alerts.recipient_membership_id
        and membership.user_id=(select auth.uid()) and membership.status='active')
  );
create policy "Recipients update incident alert read state" on public.incident_alerts for update to authenticated
  using (exists(select 1 from public.organization_memberships membership
    where membership.organization_id=incident_alerts.organization_id and membership.id=incident_alerts.recipient_membership_id
      and membership.user_id=(select auth.uid()) and membership.status='active'))
  with check (exists(select 1 from public.organization_memberships membership
    where membership.organization_id=incident_alerts.organization_id and membership.id=incident_alerts.recipient_membership_id
      and membership.user_id=(select auth.uid()) and membership.status='active'));
create policy "Internal users read incident alert delivery audit" on public.incident_alert_deliveries for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));

comment on table public.incident_alerts is 'Deduplicated notification queue and in-app inbox. Incident state remains authoritative.';
comment on table public.incident_alert_deliveries is 'Credential-free append-only delivery audit for email and future channel adapters.';
