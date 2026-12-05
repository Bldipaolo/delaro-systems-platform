-- Stage 6A checkpoint 2: tenant-scoped incident response lifecycle.
-- Signals remain the detection system; incidents coordinate a governed response.

create table private.incident_counters (
  organization_id uuid primary key references public.organizations(id) on delete cascade,
  last_number bigint not null default 0 check (last_number >= 0),
  updated_at timestamptz not null default now()
);
revoke all on private.incident_counters from public,anon,authenticated;

create table public.incidents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_number bigint not null,
  reference text generated always as ('INC-' || lpad(incident_number::text,6,'0')) stored,
  identity_key text check (identity_key is null or identity_key ~ '^[0-9a-f]{64}$'),
  title text not null check (length(trim(title)) between 2 and 180),
  client_summary text not null check (length(trim(client_summary)) between 2 and 1200),
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null default 'open' check (status in (
    'open','acknowledged','investigating','mitigating','monitoring','resolved','closed','dismissed'
  )),
  category text not null check (category in (
    'workflow_failure','source_outage','authentication','integration_failure','data_freshness',
    'performance_degradation','processing_backlog','external_provider_outage',
    'business_process_disruption','other'
  )),
  source_type text not null check (source_type in (
    'manual','operational_signal','workflow_telemetry','measurement_source','client_report','system_monitor'
  )),
  primary_signal_id uuid,
  workflow_id uuid,
  measurement_source_id uuid,
  system_id uuid,
  process_id uuid,
  operational_area_id uuid,
  metric_id uuid,
  owner_membership_id uuid,
  created_by_membership_id uuid,
  reported_by_membership_id uuid,
  owner_assigned_at timestamptz,
  owner_assigned_by_membership_id uuid,
  first_detected_at timestamptz not null default now(),
  detected_at timestamptz not null default now(),
  acknowledged_at timestamptz,
  investigation_started_at timestamptz,
  mitigated_at timestamptz,
  resolved_at timestamptz,
  closed_at timestamptz,
  recurrence_count integer not null default 0 check (recurrence_count >= 0),
  client_visibility text not null default 'internal_only'
    check (client_visibility in ('internal_only','reviewed','client_visible')),
  client_reviewed_by_membership_id uuid,
  client_reviewed_at timestamptz,
  significant boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,incident_number),
  check (detected_at >= first_detected_at),
  check ((owner_membership_id is null) = (owner_assigned_at is null)),
  check ((owner_membership_id is null) = (owner_assigned_by_membership_id is null)),
  check (severity not in ('high','critical') or status in ('resolved','closed','dismissed') or owner_membership_id is not null),
  check ((status in ('acknowledged','investigating','mitigating','monitoring','resolved','closed')) = (acknowledged_at is not null)),
  check ((status in ('investigating','mitigating','monitoring','resolved','closed')) = (investigation_started_at is not null)),
  check ((status in ('resolved','closed')) = (resolved_at is not null)),
  check ((status='closed') = (closed_at is not null)),
  check (
    (client_visibility='internal_only' and client_reviewed_by_membership_id is null and client_reviewed_at is null) or
    (client_visibility in ('reviewed','client_visible') and client_reviewed_by_membership_id is not null and client_reviewed_at is not null)
  ),
  foreign key (organization_id,primary_signal_id) references public.operational_signals(organization_id,id) on delete set null (primary_signal_id),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete set null (workflow_id),
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete set null (measurement_source_id),
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete set null (system_id),
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete set null (process_id),
  foreign key (organization_id,operational_area_id) references public.operational_areas(organization_id,id) on delete set null (operational_area_id),
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete set null (metric_id),
  foreign key (organization_id,owner_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reported_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (reported_by_membership_id),
  foreign key (organization_id,owner_assigned_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,client_reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.incident_internal_details (
  organization_id uuid not null,
  incident_id uuid not null,
  internal_description text check (internal_description is null or length(internal_description)<=10000),
  root_cause_status text not null default 'unknown' check (root_cause_status in ('unknown','under_investigation','supported','confirmed')),
  root_cause_summary text check (root_cause_summary is null or length(root_cause_summary)<=5000),
  linked_investigation_id uuid,
  updated_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (organization_id,incident_id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,linked_investigation_id) references public.constraint_investigations(organization_id,id) on delete set null (linked_investigation_id),
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (updated_by_membership_id)
);

create table public.incident_signal_links (
  organization_id uuid not null,
  incident_id uuid not null,
  signal_id uuid not null,
  relationship text not null default 'supporting' check (relationship in ('primary','supporting','recovery','context')),
  linked_by_membership_id uuid,
  linked_at timestamptz not null default now(),
  primary key (organization_id,incident_id,signal_id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,signal_id) references public.operational_signals(organization_id,id) on delete restrict,
  foreign key (organization_id,linked_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.incident_events (
  id bigint generated always as identity primary key,
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  event_type text not null check (event_type in (
    'opened','severity_changed','owner_assigned','owner_reassigned','acknowledged',
    'investigation_started','mitigation_started','monitoring_started','recovery_observed',
    'resolved','reopened','closed','dismissed','signal_linked','note_added',
    'mitigation_recorded','client_update_published'
  )),
  summary text not null check (length(trim(summary)) between 2 and 1000),
  from_status text,
  to_status text,
  from_severity text,
  to_severity text,
  actor_membership_id uuid,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete set null (actor_membership_id),
  check (metadata::text !~* '"[^\"]*(secret|token|password|authorization|api[_ -]?key)[^\"]*"[[:space:]]*:')
);

create table public.incident_notes (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  note_type text not null check (note_type in ('investigation','mitigation','client_communication','root_cause','follow_up')),
  note text not null check (length(trim(note)) between 2 and 10000),
  actor_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.incident_mitigations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  action_taken text not null check (length(trim(action_taken)) between 2 and 5000),
  reason text check (reason is null or length(reason)<=3000),
  observed_result text check (observed_result is null or length(observed_result)<=3000),
  evidence_reference text check (evidence_reference is null or length(evidence_reference)<=1000),
  actor_membership_id uuid not null,
  occurred_at timestamptz not null default now(),
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.incident_client_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  update_type text not null check (update_type in ('investigating','monitoring','resolved','general')),
  title text not null check (length(trim(title)) between 2 and 180),
  summary text not null check (length(trim(summary)) between 2 and 2000),
  publication_status text not null default 'draft' check (publication_status in ('draft','published','withdrawn')),
  created_by_membership_id uuid not null,
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  check ((publication_status='published') = (reviewed_by_membership_id is not null and reviewed_at is not null and published_at is not null)),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

-- Client access uses intentionally narrow publication tables. The incident
-- record, actor attribution, identity key, and internal relationships remain
-- unavailable even when a client update has been published.
create table public.client_incidents (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  reference text not null,
  title text not null,
  summary text not null,
  severity text not null check (severity in ('low','medium','high','critical')),
  status text not null check (status in ('open','acknowledged','investigating','mitigating','monitoring','resolved','closed','dismissed')),
  workflow_id uuid,
  measurement_source_id uuid,
  system_id uuid,
  process_id uuid,
  operational_area_id uuid,
  metric_id uuid,
  started_at timestamptz not null,
  resolved_at timestamptz,
  updated_at timestamptz not null,
  primary key (organization_id,incident_id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete set null (workflow_id),
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete set null (measurement_source_id),
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete set null (system_id),
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete set null (process_id),
  foreign key (organization_id,operational_area_id) references public.operational_areas(organization_id,id) on delete set null (operational_area_id),
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete set null (metric_id)
);

create table public.client_incident_updates (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  update_id uuid not null,
  incident_id uuid not null,
  update_type text not null check (update_type in ('investigating','monitoring','resolved','general')),
  title text not null,
  summary text not null,
  published_at timestamptz not null,
  primary key (organization_id,update_id),
  foreign key (organization_id,update_id) references public.incident_client_updates(organization_id,id) on delete cascade,
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade
);

create index incidents_active_idx on public.incidents (organization_id,severity,status,detected_at desc,id)
  where status in ('open','acknowledged','investigating','mitigating','monitoring');
create index incidents_history_idx on public.incidents (organization_id,detected_at desc,id desc);
create index incidents_owner_idx on public.incidents (organization_id,owner_membership_id,status) where owner_membership_id is not null;
create index incidents_workflow_idx on public.incidents (organization_id,workflow_id,detected_at desc) where workflow_id is not null;
create index incidents_source_idx on public.incidents (organization_id,measurement_source_id,detected_at desc) where measurement_source_id is not null;
create index incidents_process_idx on public.incidents (organization_id,process_id,detected_at desc) where process_id is not null;
create index incidents_metric_idx on public.incidents (organization_id,metric_id,detected_at desc) where metric_id is not null;
create unique index incidents_active_identity_idx on public.incidents (organization_id,identity_key)
  where identity_key is not null and status in ('open','acknowledged','investigating','mitigating','monitoring');
create index incident_signal_links_signal_idx on public.incident_signal_links (organization_id,signal_id,linked_at desc);
create index incident_events_timeline_idx on public.incident_events (organization_id,incident_id,occurred_at desc,id desc);
create index incident_notes_timeline_idx on public.incident_notes (organization_id,incident_id,created_at desc,id);
create index incident_mitigations_timeline_idx on public.incident_mitigations (organization_id,incident_id,occurred_at desc,id);
create index incident_client_updates_timeline_idx on public.incident_client_updates (organization_id,incident_id,published_at desc,id)
  where publication_status='published';
create index client_incidents_active_idx on public.client_incidents (organization_id,severity,status,started_at desc,incident_id)
  where status in ('open','acknowledged','investigating','mitigating','monitoring');
create index client_incidents_history_idx on public.client_incidents (organization_id,started_at desc,incident_id desc);
create index client_incident_updates_timeline_idx on public.client_incident_updates (organization_id,incident_id,published_at desc,update_id);

create function private.stage6a_incident_actor(target_organization_id uuid)
returns uuid language sql stable security definer set search_path='' as $$
  select membership.id
  from public.organization_memberships membership
  where membership.organization_id=target_organization_id
    and membership.user_id=(select auth.uid())
    and membership.status='active'
    and membership.role in ('delaro_admin','delaro_consultant')
  order by membership.created_at
  limit 1
$$;
revoke all on function private.stage6a_incident_actor(uuid) from public,anon,authenticated,service_role;

create function private.stage6a_next_incident_number(target_organization_id uuid)
returns bigint language sql volatile security definer set search_path='' as $$
  insert into private.incident_counters(organization_id,last_number,updated_at)
  values(target_organization_id,1,clock_timestamp())
  on conflict (organization_id) do update
    set last_number=private.incident_counters.last_number+1,updated_at=excluded.updated_at
  returning last_number
$$;
revoke all on function private.stage6a_next_incident_number(uuid) from public,anon,authenticated,service_role;

create function private.stage6a_valid_incident_transition(from_status text,to_status text)
returns boolean language sql immutable set search_path='' as $$
  select case from_status
    when 'open' then to_status in ('acknowledged','dismissed')
    when 'acknowledged' then to_status in ('investigating','mitigating','monitoring','resolved','dismissed')
    when 'investigating' then to_status in ('mitigating','monitoring','resolved','dismissed')
    when 'mitigating' then to_status in ('monitoring','resolved','investigating')
    when 'monitoring' then to_status in ('investigating','mitigating','resolved')
    when 'resolved' then to_status in ('closed','open','monitoring')
    when 'closed' then to_status='open'
    when 'dismissed' then to_status='open'
    else false end
$$;
revoke all on function private.stage6a_valid_incident_transition(text,text) from public,anon,authenticated,service_role;

create function private.stage6a_guard_incident() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; owner_valid boolean;
begin
  actor:=private.stage6a_incident_actor(new.organization_id);
  if (select auth.role())='service_role' then
    raise insufficient_privilege using message='Use a governed incident automation function';
  end if;
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;

  if tg_op='INSERT' then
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
  end if;

  if new.owner_membership_id is not null then
    select exists(select 1 from public.organization_memberships membership
      where membership.organization_id=new.organization_id and membership.id=new.owner_membership_id
        and membership.status='active' and membership.role in ('delaro_admin','delaro_consultant')) into owner_valid;
    if not owner_valid then raise check_violation using message='Incident owner must be an active Delaro member'; end if;
  end if;
  if tg_op='INSERT' or new.owner_membership_id is distinct from old.owner_membership_id then
    if new.owner_membership_id is null then
      new.owner_assigned_at:=null; new.owner_assigned_by_membership_id:=null;
    else
      new.owner_assigned_at:=clock_timestamp(); new.owner_assigned_by_membership_id:=actor;
    end if;
  end if;

  if tg_op='UPDATE' and new.client_visibility is distinct from old.client_visibility then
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
create trigger incidents_guard before insert or update on public.incidents
  for each row execute function private.stage6a_guard_incident();

create function private.stage6a_record_incident_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; kind text; event_summary text;
begin
  actor:=private.stage6a_incident_actor(new.organization_id);
  if tg_op='INSERT' then
    insert into public.incident_events(organization_id,incident_id,event_type,summary,to_status,to_severity,actor_membership_id)
    values(new.organization_id,new.id,'opened',new.reference || ' opened: ' || new.title,new.status,new.severity,actor);
    if new.owner_membership_id is not null then
      insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,metadata)
      values(new.organization_id,new.id,'owner_assigned','Incident owner assigned.',actor,jsonb_build_object('ownerMembershipId',new.owner_membership_id));
    end if;
    return new;
  end if;
  if new.status is distinct from old.status then
    kind:=case new.status when 'acknowledged' then 'acknowledged' when 'investigating' then 'investigation_started'
      when 'mitigating' then 'mitigation_started' when 'monitoring' then 'monitoring_started'
      when 'resolved' then 'resolved' when 'closed' then 'closed' when 'dismissed' then 'dismissed'
      when 'open' then 'reopened' end;
    event_summary:=new.reference || ' moved from ' || replace(old.status,'_',' ') || ' to ' || replace(new.status,'_',' ') || '.';
    insert into public.incident_events(organization_id,incident_id,event_type,summary,from_status,to_status,actor_membership_id)
    values(new.organization_id,new.id,kind,event_summary,old.status,new.status,actor);
  end if;
  if new.severity is distinct from old.severity then
    insert into public.incident_events(organization_id,incident_id,event_type,summary,from_severity,to_severity,actor_membership_id)
    values(new.organization_id,new.id,'severity_changed','Incident severity changed.',old.severity,new.severity,actor);
  end if;
  if new.owner_membership_id is distinct from old.owner_membership_id then
    kind:=case when old.owner_membership_id is null then 'owner_assigned' else 'owner_reassigned' end;
    insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,metadata)
    values(new.organization_id,new.id,kind,'Incident owner changed.',actor,
      jsonb_build_object('previousOwnerMembershipId',old.owner_membership_id,'ownerMembershipId',new.owner_membership_id));
  end if;
  return new;
end $$;
revoke all on function private.stage6a_record_incident_event() from public,anon,authenticated,service_role;
create trigger incidents_lifecycle after insert or update on public.incidents
  for each row execute function private.stage6a_record_incident_event();

create function private.stage6a_guard_internal_detail() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  if tg_op='UPDATE' and (new.organization_id is distinct from old.organization_id or new.incident_id is distinct from old.incident_id) then
    raise check_violation using message='Incident detail identity is immutable';
  end if;
  new.updated_by_membership_id:=actor;
  return new;
end $$;
revoke all on function private.stage6a_guard_internal_detail() from public,anon,authenticated,service_role;
create trigger incident_internal_details_guard before insert or update on public.incident_internal_details
  for each row execute function private.stage6a_guard_internal_detail();

create function private.stage6a_guard_append_only_response() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if tg_op<>'INSERT' then raise insufficient_privilege using message='Incident response records are append-only'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  new.actor_membership_id:=actor;
  return new;
end $$;
revoke all on function private.stage6a_guard_append_only_response() from public,anon,authenticated,service_role;
create trigger incident_notes_guard before insert or update or delete on public.incident_notes
  for each row execute function private.stage6a_guard_append_only_response();
create trigger incident_mitigations_guard before insert or update or delete on public.incident_mitigations
  for each row execute function private.stage6a_guard_append_only_response();

create function private.stage6a_record_response_event() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,occurred_at)
  values(new.organization_id,new.incident_id,case tg_table_name when 'incident_notes' then 'note_added' else 'mitigation_recorded' end,
    case tg_table_name when 'incident_notes' then 'Internal ' || replace(new.note_type,'_',' ') || ' note added.' else 'Mitigation action recorded.' end,
    new.actor_membership_id,case tg_table_name when 'incident_mitigations' then new.occurred_at else new.created_at end);
  return new;
end $$;
revoke all on function private.stage6a_record_response_event() from public,anon,authenticated,service_role;
create trigger incident_notes_event after insert on public.incident_notes
  for each row execute function private.stage6a_record_response_event();
create trigger incident_mitigations_event after insert on public.incident_mitigations
  for each row execute function private.stage6a_record_response_event();

create function private.stage6a_guard_signal_link() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  new.linked_by_membership_id:=actor;
  return new;
end $$;
revoke all on function private.stage6a_guard_signal_link() from public,anon,authenticated,service_role;
create trigger incident_signal_links_guard before insert on public.incident_signal_links
  for each row execute function private.stage6a_guard_signal_link();
create function private.stage6a_record_signal_link() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,metadata)
  values(new.organization_id,new.incident_id,'signal_linked','Operational signal linked to incident.',new.linked_by_membership_id,
    jsonb_build_object('signalId',new.signal_id,'relationship',new.relationship));
  return new;
end $$;
revoke all on function private.stage6a_record_signal_link() from public,anon,authenticated,service_role;
create trigger incident_signal_links_event after insert on public.incident_signal_links
  for each row execute function private.stage6a_record_signal_link();

create function private.stage6a_guard_client_update() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if (select auth.role())='service_role' then raise insufficient_privilege using message='Client updates require human review'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  if tg_op='INSERT' then
    new.created_by_membership_id:=actor;
    if new.publication_status<>'draft' then raise check_violation using message='Client updates begin as drafts'; end if;
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.incident_id is distinct from old.incident_id or new.created_by_membership_id is distinct from old.created_by_membership_id
      or new.created_at is distinct from old.created_at then raise check_violation using message='Client update identity is immutable'; end if;
    if old.publication_status='published' and (
      new.title is distinct from old.title or new.summary is distinct from old.summary or new.update_type is distinct from old.update_type
    ) then raise check_violation using message='Published client updates are immutable'; end if;
    if new.publication_status='published' and old.publication_status is distinct from 'published' then
      if not exists(select 1 from public.incidents incident where incident.organization_id=new.organization_id
        and incident.id=new.incident_id and incident.client_visibility='client_visible') then
        raise check_violation using message='Incident must be client-visible before publishing an update';
      end if;
      new.reviewed_by_membership_id:=actor; new.reviewed_at:=clock_timestamp(); new.published_at:=clock_timestamp();
    elsif new.publication_status<>'published' then
      new.reviewed_by_membership_id:=null; new.reviewed_at:=null; new.published_at:=null;
    end if;
  end if;
  return new;
end $$;
revoke all on function private.stage6a_guard_client_update() from public,anon,authenticated,service_role;
create trigger incident_client_updates_guard before insert or update on public.incident_client_updates
  for each row execute function private.stage6a_guard_client_update();
create function private.stage6a_record_client_update() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.publication_status='published' and old.publication_status is distinct from 'published' then
    insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,metadata)
    values(new.organization_id,new.incident_id,'client_update_published','Reviewed client update published.',new.reviewed_by_membership_id,
      jsonb_build_object('clientUpdateId',new.id,'updateType',new.update_type));
  end if;
  return new;
end $$;
revoke all on function private.stage6a_record_client_update() from public,anon,authenticated,service_role;
create trigger incident_client_updates_event after update on public.incident_client_updates
  for each row execute function private.stage6a_record_client_update();

create function private.stage6a_sync_client_incident() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.client_visibility='client_visible' then
    insert into public.client_incidents(
      organization_id,incident_id,reference,title,summary,severity,status,workflow_id,measurement_source_id,
      system_id,process_id,operational_area_id,metric_id,started_at,resolved_at,updated_at
    ) values (
      new.organization_id,new.id,new.reference,new.title,new.client_summary,new.severity,new.status,new.workflow_id,new.measurement_source_id,
      new.system_id,new.process_id,new.operational_area_id,new.metric_id,new.detected_at,new.resolved_at,new.updated_at
    ) on conflict (organization_id,incident_id) do update set
      reference=excluded.reference,title=excluded.title,summary=excluded.summary,severity=excluded.severity,status=excluded.status,
      workflow_id=excluded.workflow_id,measurement_source_id=excluded.measurement_source_id,system_id=excluded.system_id,
      process_id=excluded.process_id,operational_area_id=excluded.operational_area_id,metric_id=excluded.metric_id,
      started_at=excluded.started_at,resolved_at=excluded.resolved_at,updated_at=excluded.updated_at;
  else
    delete from public.client_incidents where organization_id=new.organization_id and incident_id=new.id;
  end if;
  return new;
end $$;
revoke all on function private.stage6a_sync_client_incident() from public,anon,authenticated,service_role;
create trigger incidents_client_projection after insert or update on public.incidents
  for each row execute function private.stage6a_sync_client_incident();

create function private.stage6a_sync_client_update() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.publication_status='published' then
    insert into public.client_incident_updates(organization_id,update_id,incident_id,update_type,title,summary,published_at)
    values(new.organization_id,new.id,new.incident_id,new.update_type,new.title,new.summary,new.published_at)
    on conflict (organization_id,update_id) do update set
      update_type=excluded.update_type,title=excluded.title,summary=excluded.summary,published_at=excluded.published_at;
  else
    delete from public.client_incident_updates where organization_id=new.organization_id and update_id=new.id;
  end if;
  return new;
end $$;
revoke all on function private.stage6a_sync_client_update() from public,anon,authenticated,service_role;
create trigger incident_client_updates_projection after insert or update on public.incident_client_updates
  for each row execute function private.stage6a_sync_client_update();

create trigger incidents_updated_at before update on public.incidents for each row execute function public.set_updated_at();
create trigger incident_internal_details_updated_at before update on public.incident_internal_details for each row execute function public.set_updated_at();
create trigger incident_client_updates_updated_at before update on public.incident_client_updates for each row execute function public.set_updated_at();

alter table public.incidents enable row level security;
alter table public.incident_internal_details enable row level security;
alter table public.incident_signal_links enable row level security;
alter table public.incident_events enable row level security;
alter table public.incident_notes enable row level security;
alter table public.incident_mitigations enable row level security;
alter table public.incident_client_updates enable row level security;
alter table public.client_incidents enable row level security;
alter table public.client_incident_updates enable row level security;

revoke all on public.incidents,public.incident_internal_details,public.incident_signal_links,
  public.incident_events,public.incident_notes,public.incident_mitigations,public.incident_client_updates,
  public.client_incidents,public.client_incident_updates from anon,authenticated;
grant select,insert,update on public.incidents to authenticated;
grant select,insert,update on public.incident_internal_details to authenticated;
grant select,insert on public.incident_signal_links,public.incident_notes,public.incident_mitigations to authenticated;
grant select on public.incident_events to authenticated;
grant select,insert,update on public.incident_client_updates to authenticated;
grant select on public.client_incidents,public.client_incident_updates to authenticated;

create policy "Internal users manage incidents" on public.incidents for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident details" on public.incident_internal_details for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident signal links" on public.incident_signal_links for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read incident events" on public.incident_events for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users add incident notes" on public.incident_notes for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users insert incident notes" on public.incident_notes for insert to authenticated
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users add incident mitigations" on public.incident_mitigations for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users insert incident mitigations" on public.incident_mitigations for insert to authenticated
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident client updates" on public.incident_client_updates for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Members read client incident publications" on public.client_incidents for select to authenticated
  using (private.is_org_member(organization_id));
create policy "Members read client incident update publications" on public.client_incident_updates for select to authenticated
  using (private.is_org_member(organization_id) and exists(
    select 1 from public.client_incidents incident where incident.organization_id=client_incident_updates.organization_id
      and incident.incident_id=client_incident_updates.incident_id
  ));

comment on table public.incidents is 'Client-safe incident identity and governed response lifecycle. Internal detail is stored separately.';
comment on table public.incident_events is 'Append-only internal incident audit timeline.';
comment on table public.incident_client_updates is 'Human-reviewed client-safe incident communication.';
comment on table public.client_incidents is 'Narrow client-readable incident projection maintained by database triggers.';
comment on table public.client_incident_updates is 'Narrow client-readable publication projection without internal attribution.';
