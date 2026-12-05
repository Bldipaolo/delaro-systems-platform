-- Stage 5C: private, human-owned investigations created from confirmed
-- operational constraints. Context is copied from the confirmed constraint in
-- the database so browser-supplied organization or relationship IDs are never
-- authoritative.

create table public.constraint_investigations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  constraint_id uuid not null,
  source_hypothesis_id uuid,
  operational_area_id uuid,
  process_id uuid not null,
  step_id uuid,
  system_id uuid,
  status text not null default 'open' check (status in (
    'open','gathering_evidence','analyzing','ready_for_recommendation','closed','rejected_no_action'
  )),
  owner_membership_id uuid,
  objective text not null check (length(trim(objective)) between 10 and 2000),
  known_facts text[] not null default '{}',
  unknowns text[] not null default '{}',
  analyst_conclusion text check (analyst_conclusion is null or length(analyst_conclusion)<=10000),
  closure_reason text check (closure_reason is null or length(trim(closure_reason)) between 3 and 4000),
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  closed_at timestamptz,
  unique (organization_id,id),
  unique (organization_id,constraint_id),
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,source_hypothesis_id) references public.constraint_hypotheses(organization_id,id) on delete restrict,
  foreign key (organization_id,operational_area_id) references public.operational_areas(organization_id,id) on delete restrict,
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete restrict,
  foreign key (organization_id,step_id) references public.process_steps(organization_id,id) on delete restrict,
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete restrict,
  foreign key (organization_id,owner_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status in ('closed','rejected_no_action'))=(closed_at is not null)),
  check (status not in ('closed','rejected_no_action') or closure_reason is not null)
);

create table public.investigation_questions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  question text not null check (length(trim(question)) between 5 and 1000),
  rationale text check (rationale is null or length(rationale)<=4000),
  evidence_needed text check (evidence_needed is null or length(evidence_needed)<=4000),
  status text not null default 'open' check (status in ('open','answered','not_available','not_relevant')),
  answer text check (answer is null or length(answer)<=10000),
  analyst_note text check (analyst_note is null or length(analyst_note)<=10000),
  confidence text check (confidence is null or confidence in ('low','moderate','high')),
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  answered_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status='answered')=(answered_at is not null)),
  check (status<>'answered' or answer is not null)
);

create table public.investigation_evidence_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  title text not null check (length(trim(title)) between 3 and 180),
  description text not null check (length(trim(description)) between 5 and 4000),
  data_category text not null check (data_category in (
    'queue_depth','staffing_hours','approval_volume','error_count','exception_rate','manual_handling_time',
    'transaction_volume','capacity_limit','system_latency','handoff_timing','other'
  )),
  status text not null default 'open' check (status in ('open','received','unavailable','cancelled')),
  client_visible boolean not null default false,
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status in ('received','unavailable','cancelled'))=(resolved_at is not null))
);

create table public.investigation_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  event_type text not null check (event_type in (
    'opened','status_changed','question_added','question_answered','evidence_requested','evidence_received',
    'evidence_added','mechanism_added','mechanism_rejected','option_added','recommendation_drafted',
    'recommendation_reviewed','recommendation_approved','closed','reopened'
  )),
  summary text not null check (length(trim(summary)) between 3 and 1000),
  from_status text,
  to_status text,
  actor_membership_id uuid not null,
  metadata jsonb not null default '{}'::jsonb check (jsonb_typeof(metadata)='object'),
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index constraint_investigations_queue_idx on public.constraint_investigations(organization_id,status,updated_at desc);
create index investigation_questions_open_idx on public.investigation_questions(organization_id,investigation_id,status) where status='open';
create index investigation_evidence_requests_open_idx on public.investigation_evidence_requests(organization_id,investigation_id,status) where status='open';
create index investigation_events_timeline_idx on public.investigation_events(organization_id,investigation_id,created_at desc);

create function private.stage5c_guard_investigation() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; source_id uuid; mapped_process uuid; mapped_step uuid; mapped_system uuid; mapped_area uuid; confirmed_time timestamptz;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal investigation access required'; end if;
  if tg_op='INSERT' then
    select constraint_record.source_hypothesis_id,constraint_record.process_id,constraint_record.step_id,constraint_record.system_id,
      process_record.operational_area_id,constraint_record.confirmed_at
      into source_id,mapped_process,mapped_step,mapped_system,mapped_area,confirmed_time
    from public.process_constraints constraint_record
    join public.processes process_record on process_record.organization_id=constraint_record.organization_id and process_record.id=constraint_record.process_id
    where constraint_record.organization_id=new.organization_id and constraint_record.id=new.constraint_id;
    if mapped_process is null or source_id is null or confirmed_time is null then
      raise check_violation using message='Only a human-confirmed constraint may be investigated';
    end if;
    new.source_hypothesis_id:=source_id; new.process_id:=mapped_process; new.step_id:=mapped_step;
    new.system_id:=mapped_system; new.operational_area_id:=mapped_area;
    new.created_by_membership_id:=actor; new.updated_by_membership_id:=actor;
    new.owner_membership_id:=coalesce(new.owner_membership_id,actor);
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.constraint_id is distinct from old.constraint_id or new.source_hypothesis_id is distinct from old.source_hypothesis_id
      or new.process_id is distinct from old.process_id or new.step_id is distinct from old.step_id
      or new.system_id is distinct from old.system_id or new.operational_area_id is distinct from old.operational_area_id
      or new.created_by_membership_id is distinct from old.created_by_membership_id or new.created_at is distinct from old.created_at then
      raise check_violation using message='Investigation identity and provenance are immutable';
    end if;
    if new.status is distinct from old.status and not (
      (old.status='open' and new.status in ('gathering_evidence','analyzing','closed','rejected_no_action')) or
      (old.status='gathering_evidence' and new.status in ('open','analyzing','closed','rejected_no_action')) or
      (old.status='analyzing' and new.status in ('gathering_evidence','ready_for_recommendation','closed','rejected_no_action')) or
      (old.status='ready_for_recommendation' and new.status in ('analyzing','closed','rejected_no_action')) or
      (old.status in ('closed','rejected_no_action') and new.status='open')
    ) then raise check_violation using message='Invalid investigation lifecycle transition'; end if;
    new.updated_by_membership_id:=actor;
  end if;
  new.updated_at:=clock_timestamp();
  if new.status in ('closed','rejected_no_action') and (tg_op='INSERT' or old.status is distinct from new.status) then new.closed_at:=clock_timestamp();
  elsif new.status not in ('closed','rejected_no_action') then new.closed_at:=null; new.closure_reason:=null; end if;
  return new;
end $$;

create function private.stage5c_guard_investigation_child() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal investigation access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor; end if;
  new.updated_by_membership_id:=actor; new.updated_at:=clock_timestamp();
  if tg_table_name='investigation_questions' then
    if new.status='answered' and (tg_op='INSERT' or old.status is distinct from 'answered') then new.answered_at:=clock_timestamp();
    elsif new.status<>'answered' then new.answered_at:=null; end if;
  elsif tg_table_name='investigation_evidence_requests' then
    if new.status in ('received','unavailable','cancelled') and (tg_op='INSERT' or old.status is distinct from new.status) then new.resolved_at:=clock_timestamp();
    elsif new.status='open' then new.resolved_at:=null; end if;
  end if;
  return new;
end $$;

create function private.stage5c_record_investigation_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; event_name text; event_summary text;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if tg_op='INSERT' then event_name:='opened'; event_summary:='Investigation opened.';
  elsif new.status is distinct from old.status then
    event_name:=case when old.status in ('closed','rejected_no_action') then 'reopened'
      when new.status in ('closed','rejected_no_action') then 'closed' else 'status_changed' end;
    event_summary:='Investigation moved from '||replace(old.status,'_',' ')||' to '||replace(new.status,'_',' ')||'.';
  else return new; end if;
  insert into public.investigation_events(organization_id,investigation_id,event_type,summary,from_status,to_status,actor_membership_id)
  values(new.organization_id,new.id,event_name,event_summary,case when tg_op='UPDATE' then old.status end,new.status,actor);
  return new;
end $$;

create function private.stage5c_record_child_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; event_name text; event_summary text;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if tg_table_name='investigation_questions' then
    event_name:=case when tg_op='UPDATE' and new.status='answered' and old.status is distinct from 'answered' then 'question_answered' else 'question_added' end;
    event_summary:=case when event_name='question_answered' then 'Investigation question answered: ' else 'Investigation question added: ' end||new.question;
  else
    event_name:=case when tg_op='UPDATE' and new.status='received' and old.status is distinct from 'received' then 'evidence_received' else 'evidence_requested' end;
    event_summary:=case when event_name='evidence_received' then 'Requested evidence received: ' else 'Evidence requested: ' end||new.title;
  end if;
  if tg_op='INSERT' or event_name in ('question_answered','evidence_received') then
    insert into public.investigation_events(organization_id,investigation_id,event_type,summary,actor_membership_id)
    values(new.organization_id,new.investigation_id,event_name,left(event_summary,1000),actor);
  end if;
  return new;
end $$;

create trigger constraint_investigations_guard before insert or update on public.constraint_investigations
  for each row execute function private.stage5c_guard_investigation();
create trigger constraint_investigations_events after insert or update on public.constraint_investigations
  for each row execute function private.stage5c_record_investigation_event();
create trigger investigation_questions_guard before insert or update on public.investigation_questions
  for each row execute function private.stage5c_guard_investigation_child();
create trigger investigation_questions_events after insert or update on public.investigation_questions
  for each row execute function private.stage5c_record_child_event();
create trigger investigation_evidence_requests_guard before insert or update on public.investigation_evidence_requests
  for each row execute function private.stage5c_guard_investigation_child();
create trigger investigation_evidence_requests_events after insert or update on public.investigation_evidence_requests
  for each row execute function private.stage5c_record_child_event();

create function public.open_constraint_investigation(target_organization_id uuid,target_constraint_id uuid,target_objective text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare investigation_id uuid;
begin
  if private.stage5b_internal_actor(target_organization_id) is null then
    raise insufficient_privilege using message='Internal investigation access required';
  end if;
  select id into investigation_id from public.constraint_investigations
    where organization_id=target_organization_id and constraint_id=target_constraint_id;
  if investigation_id is not null then return investigation_id; end if;
  begin
    insert into public.constraint_investigations(organization_id,constraint_id,process_id,objective,created_by_membership_id,updated_by_membership_id)
    values(target_organization_id,target_constraint_id,null,trim(target_objective),private.stage5b_internal_actor(target_organization_id),private.stage5b_internal_actor(target_organization_id))
    returning id into investigation_id;
  exception when unique_violation then
    select id into investigation_id from public.constraint_investigations
      where organization_id=target_organization_id and constraint_id=target_constraint_id;
  end;
  return investigation_id;
end $$;

alter table public.constraint_investigations enable row level security;
alter table public.investigation_questions enable row level security;
alter table public.investigation_evidence_requests enable row level security;
alter table public.investigation_events enable row level security;

create policy constraint_investigations_internal_select on public.constraint_investigations for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy constraint_investigations_internal_insert on public.constraint_investigations for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy constraint_investigations_internal_update on public.constraint_investigations for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);

create policy investigation_questions_internal_select on public.investigation_questions for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_questions_internal_insert on public.investigation_questions for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_questions_internal_update on public.investigation_questions for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);

create policy investigation_evidence_requests_internal_select on public.investigation_evidence_requests for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_evidence_requests_internal_insert on public.investigation_evidence_requests for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_evidence_requests_internal_update on public.investigation_evidence_requests for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);

create policy investigation_events_internal_select on public.investigation_events for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);

revoke all on public.constraint_investigations,public.investigation_questions,public.investigation_evidence_requests,public.investigation_events from public,anon;
grant select,insert,update on public.constraint_investigations,public.investigation_questions,public.investigation_evidence_requests to authenticated;
grant select on public.investigation_events to authenticated;
revoke all on function public.open_constraint_investigation(uuid,uuid,text) from public,anon;
grant execute on function public.open_constraint_investigation(uuid,uuid,text) to authenticated;
