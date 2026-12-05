-- Stage 5C causal context. Evidence is append-only and keeps observations,
-- inferences, and human conclusions distinct. A mechanism can be supported or
-- rejected after review, but is never represented as causal certainty.

create table public.investigation_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  statement_type text not null check (statement_type in ('observed_fact','inference','human_conclusion')),
  evidence_role text not null check (evidence_role in ('supporting','counterevidence','context')),
  source_type text not null check (source_type in (
    'operational_signal','hypothesis_evidence','metric','workflow','measurement_source','process','system','document','analyst_observation'
  )),
  signal_id uuid,
  hypothesis_evidence_id uuid,
  metric_id uuid,
  workflow_id uuid,
  measurement_source_id uuid,
  process_id uuid,
  system_id uuid,
  document_id uuid,
  statement text not null check (length(trim(statement)) between 3 and 4000),
  source_reference text check (source_reference is null or length(source_reference)<=1000),
  verification_state text not null default 'observed' check (verification_state in ('observed','verified','disputed')),
  observed_at timestamptz,
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,signal_id) references public.operational_signals(organization_id,id) on delete restrict,
  foreign key (organization_id,hypothesis_evidence_id) references public.constraint_hypothesis_evidence(organization_id,id) on delete restrict,
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete restrict,
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete restrict,
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete restrict,
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete restrict,
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete restrict,
  foreign key (organization_id,document_id) references public.client_documents(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check (
    (source_type='analyst_observation' and num_nonnulls(signal_id,hypothesis_evidence_id,metric_id,workflow_id,measurement_source_id,process_id,system_id,document_id)=0)
    or (source_type<>'analyst_observation' and num_nonnulls(signal_id,hypothesis_evidence_id,metric_id,workflow_id,measurement_source_id,process_id,system_id,document_id)=1)
  ),
  check ((source_type='operational_signal')=(signal_id is not null)),
  check ((source_type='hypothesis_evidence')=(hypothesis_evidence_id is not null)),
  check ((source_type='metric')=(metric_id is not null)),
  check ((source_type='workflow')=(workflow_id is not null)),
  check ((source_type='measurement_source')=(measurement_source_id is not null)),
  check ((source_type='process')=(process_id is not null)),
  check ((source_type='system')=(system_id is not null)),
  check ((source_type='document')=(document_id is not null))
);

create table public.causal_mechanisms (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  constraint_id uuid not null,
  title text not null check (length(trim(title)) between 3 and 180),
  description text not null check (length(trim(description)) between 10 and 4000),
  status text not null default 'candidate' check (status in ('candidate','investigating','supported','rejected')),
  confidence text not null default 'low' check (confidence in ('low','moderate','high')),
  analyst_notes text check (analyst_notes is null or length(analyst_notes)<=10000),
  created_by_membership_id uuid not null,
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status in ('supported','rejected'))=(reviewed_at is not null)),
  check ((status in ('supported','rejected'))=(reviewed_by_membership_id is not null))
);

create table public.causal_mechanism_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  mechanism_id uuid not null,
  investigation_evidence_id uuid not null,
  evidence_role text not null check (evidence_role in ('supporting','counterevidence','context')),
  rationale text not null check (length(trim(rationale)) between 3 and 2000),
  linked_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,mechanism_id,investigation_evidence_id),
  foreign key (organization_id,mechanism_id) references public.causal_mechanisms(organization_id,id) on delete cascade,
  foreign key (organization_id,investigation_evidence_id) references public.investigation_evidence(organization_id,id) on delete restrict,
  foreign key (organization_id,linked_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index investigation_evidence_timeline_idx on public.investigation_evidence(organization_id,investigation_id,observed_at,created_at);
create index causal_mechanisms_review_idx on public.causal_mechanisms(organization_id,investigation_id,status,confidence);
create index causal_mechanism_evidence_role_idx on public.causal_mechanism_evidence(organization_id,mechanism_id,evidence_role);

create function private.stage5c_guard_evidence() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; investigation_constraint uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal investigation evidence access required'; end if;
  if tg_op<>'INSERT' then raise check_violation using message='Investigation evidence is append-only'; end if;
  select constraint_id into investigation_constraint from public.constraint_investigations
    where organization_id=new.organization_id and id=new.investigation_id;
  if investigation_constraint is null then raise no_data_found using message='Investigation not found'; end if;
  new.created_by_membership_id:=actor;
  return new;
end $$;

create function private.stage5c_guard_mechanism() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; investigation_constraint uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal causal review access required'; end if;
  select constraint_id into investigation_constraint from public.constraint_investigations
    where organization_id=new.organization_id and id=new.investigation_id;
  if investigation_constraint is null then raise no_data_found using message='Investigation not found'; end if;
  new.constraint_id:=investigation_constraint;
  if tg_op='INSERT' then
    new.created_by_membership_id:=actor;
    if new.status<>'candidate' then raise check_violation using message='A causal mechanism must begin as a candidate'; end if;
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.investigation_id is distinct from old.investigation_id or new.constraint_id is distinct from old.constraint_id
      or new.created_by_membership_id is distinct from old.created_by_membership_id or new.created_at is distinct from old.created_at then
      raise check_violation using message='Causal mechanism identity and provenance are immutable';
    end if;
    if new.status is distinct from old.status and not (
      (old.status='candidate' and new.status in ('investigating','rejected')) or
      (old.status='investigating' and new.status in ('supported','rejected')) or
      (old.status='supported' and new.status='investigating') or
      (old.status='rejected' and new.status='investigating')
    ) then raise check_violation using message='Invalid causal mechanism transition'; end if;
  end if;
  if new.status in ('supported','rejected') and (tg_op='INSERT' or old.status is distinct from new.status) then
    new.reviewed_by_membership_id:=actor; new.reviewed_at:=clock_timestamp();
  elsif new.status not in ('supported','rejected') then
    new.reviewed_by_membership_id:=null; new.reviewed_at:=null;
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;

create function private.stage5c_guard_mechanism_evidence() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; mechanism_investigation uuid; evidence_investigation uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal causal evidence access required'; end if;
  if tg_op<>'INSERT' then raise check_violation using message='Causal evidence links are append-only'; end if;
  select investigation_id into mechanism_investigation from public.causal_mechanisms
    where organization_id=new.organization_id and id=new.mechanism_id;
  select investigation_id into evidence_investigation from public.investigation_evidence
    where organization_id=new.organization_id and id=new.investigation_evidence_id;
  if mechanism_investigation is null or evidence_investigation is null or mechanism_investigation<>evidence_investigation then
    raise check_violation using message='Causal evidence must belong to the same investigation';
  end if;
  new.linked_by_membership_id:=actor;
  return new;
end $$;

create function private.stage5c_record_causal_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; investigation uuid; event_name text; event_summary text;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if tg_table_name='investigation_evidence' then
    investigation:=new.investigation_id; event_name:='evidence_added';
    event_summary:=case new.statement_type when 'observed_fact' then 'Observed fact added: ' when 'inference' then 'Inference added: ' else 'Human conclusion added: ' end||new.statement;
  else
    investigation:=new.investigation_id;
    if tg_op='INSERT' then event_name:='mechanism_added'; event_summary:='Candidate causal mechanism added: '||new.title;
    elsif new.status='rejected' and old.status is distinct from 'rejected' then event_name:='mechanism_rejected'; event_summary:='Causal mechanism rejected: '||new.title;
    else return new; end if;
  end if;
  insert into public.investigation_events(organization_id,investigation_id,event_type,summary,actor_membership_id)
  values(new.organization_id,investigation,event_name,left(event_summary,1000),actor);
  return new;
end $$;

create trigger investigation_evidence_guard before insert or update on public.investigation_evidence
  for each row execute function private.stage5c_guard_evidence();
create trigger investigation_evidence_events after insert on public.investigation_evidence
  for each row execute function private.stage5c_record_causal_event();
create trigger causal_mechanisms_guard before insert or update on public.causal_mechanisms
  for each row execute function private.stage5c_guard_mechanism();
create trigger causal_mechanisms_events after insert or update on public.causal_mechanisms
  for each row execute function private.stage5c_record_causal_event();
create trigger causal_mechanism_evidence_guard before insert or update on public.causal_mechanism_evidence
  for each row execute function private.stage5c_guard_mechanism_evidence();

alter table public.investigation_evidence enable row level security;
alter table public.causal_mechanisms enable row level security;
alter table public.causal_mechanism_evidence enable row level security;

create policy investigation_evidence_internal_select on public.investigation_evidence for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_evidence_internal_insert on public.investigation_evidence for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy causal_mechanisms_internal_select on public.causal_mechanisms for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy causal_mechanisms_internal_insert on public.causal_mechanisms for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy causal_mechanisms_internal_update on public.causal_mechanisms for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy causal_mechanism_evidence_internal_select on public.causal_mechanism_evidence for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy causal_mechanism_evidence_internal_insert on public.causal_mechanism_evidence for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);

revoke all on public.investigation_evidence,public.causal_mechanisms,public.causal_mechanism_evidence from public,anon;
grant select,insert on public.investigation_evidence,public.causal_mechanism_evidence to authenticated;
grant select,insert,update on public.causal_mechanisms to authenticated;
