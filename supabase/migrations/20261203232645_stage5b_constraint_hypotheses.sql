-- Stage 5B: reviewed constraint hypotheses connect persistent signals to the
-- existing process constraint and opportunity model. Hypotheses are internal
-- by default and cannot be confirmed by automated/service writers.

create table public.constraint_hypotheses (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  cluster_key text not null check (cluster_key ~ '^[0-9a-f]{64}$'),
  title text not null check (length(trim(title)) between 3 and 180),
  summary text not null check (length(trim(summary)) between 10 and 2000),
  hypothesis_type text not null default 'operational' check (hypothesis_type in (
    'operational','technical','human_capacity','information_flow','decision'
  )),
  status text not null default 'candidate' check (status in (
    'candidate','investigating','supported','confirmed','rejected'
  )),
  confidence text not null default 'low' check (confidence in ('low','moderate','high')),
  confidence_score numeric(5,2) not null default 0 check (confidence_score between 0 and 100),
  score_components jsonb not null default '{}'::jsonb check (jsonb_typeof(score_components)='object'),
  operational_area_id uuid,
  process_id uuid,
  step_id uuid,
  system_id uuid,
  current_window_start timestamptz,
  current_window_end timestamptz,
  supporting_signal_count integer not null default 0 check (supporting_signal_count>=0),
  counterevidence_count integer not null default 0 check (counterevidence_count>=0),
  unknowns text[] not null default '{}',
  investigation_suggestions text[] not null default '{}',
  analyst_notes text check (analyst_notes is null or length(analyst_notes)<=10000),
  linked_constraint_id uuid,
  opportunity_id uuid,
  first_evaluated_at timestamptz not null default now(),
  last_evaluated_at timestamptz not null default now(),
  created_by_membership_id uuid,
  updated_by_membership_id uuid,
  confirmed_by_membership_id uuid,
  confirmed_at timestamptz,
  rejected_by_membership_id uuid,
  rejected_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,cluster_key),
  check (step_id is null or process_id is not null),
  check (current_window_end is null or (current_window_start is not null and current_window_end>=current_window_start)),
  check ((status='confirmed')=(confirmed_at is not null and confirmed_by_membership_id is not null and linked_constraint_id is not null)),
  check ((status='rejected')=(rejected_at is not null and rejected_by_membership_id is not null)),
  check (status<>'confirmed' or rejected_at is null),
  check (score_components::text !~* '"[^\"]*(secret|token|password|authorization|api[_ -]?key)[^\"]*"[[:space:]]*:'),
  foreign key (organization_id,operational_area_id) references public.operational_areas(organization_id,id) on delete set null (operational_area_id),
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete restrict,
  foreign key (organization_id,step_id) references public.process_steps(organization_id,id) on delete restrict,
  foreign key (organization_id,process_id,step_id) references public.process_steps(organization_id,process_id,id) on delete restrict,
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete restrict,
  foreign key (organization_id,linked_constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,opportunity_id) references public.opportunities(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (created_by_membership_id),
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (updated_by_membership_id),
  foreign key (organization_id,confirmed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,rejected_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.constraint_hypothesis_signal_links (
  organization_id uuid not null,
  hypothesis_id uuid not null,
  signal_id uuid not null,
  evidence_role text not null check (evidence_role in ('supporting','counterevidence','context')),
  rationale text not null check (length(trim(rationale)) between 3 and 1000),
  relevance_score numeric(5,2) not null default 50 check (relevance_score between 0 and 100),
  created_by_membership_id uuid,
  created_at timestamptz not null default now(),
  primary key (organization_id,hypothesis_id,signal_id,evidence_role),
  foreign key (organization_id,hypothesis_id) references public.constraint_hypotheses(organization_id,id) on delete cascade,
  foreign key (organization_id,signal_id) references public.operational_signals(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete set null (created_by_membership_id)
);

create table public.constraint_hypothesis_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  hypothesis_id uuid not null,
  evidence_kind text not null check (evidence_kind in ('supporting','counterevidence','unknown','investigation')),
  source_type text not null check (source_type in ('signal','metric','workflow','process','process_step','system','analyst_note')),
  signal_id uuid,
  metric_id uuid,
  workflow_id uuid,
  process_id uuid,
  step_id uuid,
  system_id uuid,
  note text not null check (length(trim(note)) between 3 and 2000),
  verification_state text not null default 'observed' check (verification_state in ('observed','verified','disputed')),
  supersedes_evidence_id uuid,
  created_by_membership_id uuid,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  check (num_nonnulls(signal_id,metric_id,workflow_id,process_id,step_id,system_id)<=1),
  foreign key (organization_id,hypothesis_id) references public.constraint_hypotheses(organization_id,id) on delete cascade,
  foreign key (organization_id,signal_id) references public.operational_signals(organization_id,id) on delete restrict,
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete restrict,
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete restrict,
  foreign key (organization_id,process_id) references public.processes(organization_id,id) on delete restrict,
  foreign key (organization_id,step_id) references public.process_steps(organization_id,id) on delete restrict,
  foreign key (organization_id,system_id) references public.systems(organization_id,id) on delete restrict,
  foreign key (organization_id,supersedes_evidence_id) references public.constraint_hypothesis_evidence(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.constraint_hypothesis_events (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  hypothesis_id uuid not null,
  event_type text not null check (event_type in (
    'created','reevaluated','investigation_started','supported','confirmed','rejected','reopened','constraint_linked','opportunity_linked','note_added'
  )),
  summary text not null check (length(trim(summary)) between 3 and 500),
  from_status text,
  to_status text,
  actor_membership_id uuid,
  occurred_at timestamptz not null default now(),
  foreign key (organization_id,hypothesis_id) references public.constraint_hypotheses(organization_id,id) on delete cascade,
  foreign key (organization_id,actor_membership_id) references public.organization_memberships(organization_id,id) on delete set null (actor_membership_id)
);

create table public.constraint_signal_links (
  organization_id uuid not null,
  constraint_id uuid not null,
  signal_id uuid not null,
  evidence_role text not null check (evidence_role in ('supporting','counterevidence','context')),
  rationale text not null check (length(trim(rationale)) between 3 and 1000),
  linked_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  primary key (organization_id,constraint_id,signal_id,evidence_role),
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete cascade,
  foreign key (organization_id,signal_id) references public.operational_signals(organization_id,id) on delete restrict,
  foreign key (organization_id,linked_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index constraint_hypotheses_queue_idx on public.constraint_hypotheses
  (organization_id,status,confidence,last_evaluated_at desc);
create index constraint_hypotheses_context_idx on public.constraint_hypotheses
  (organization_id,operational_area_id,process_id,step_id,system_id);
create index constraint_hypotheses_constraint_idx on public.constraint_hypotheses
  (organization_id,linked_constraint_id) where linked_constraint_id is not null;
create index constraint_hypothesis_signal_links_signal_idx on public.constraint_hypothesis_signal_links
  (organization_id,signal_id,hypothesis_id);
create index constraint_hypothesis_evidence_timeline_idx on public.constraint_hypothesis_evidence
  (organization_id,hypothesis_id,created_at);
create index constraint_hypothesis_events_timeline_idx on public.constraint_hypothesis_events
  (organization_id,hypothesis_id,occurred_at desc);
create index constraint_signal_links_signal_idx on public.constraint_signal_links
  (organization_id,signal_id,constraint_id);

create function private.stage5b_internal_actor(target_organization_id uuid)
returns uuid language sql stable security definer set search_path='' as $$
  select membership.id
  from public.organization_memberships membership
  where membership.organization_id=target_organization_id
    and membership.user_id=(select auth.uid())
    and membership.status='active'
    and membership.role in ('delaro_admin','delaro_consultant')
  order by membership.created_at
  limit 1;
$$;
revoke all on function private.stage5b_internal_actor(uuid) from public,anon,authenticated;
grant execute on function private.stage5b_internal_actor(uuid) to authenticated;

create function private.stage5b_guard_hypothesis() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; service_writer boolean := (select auth.role())='service_role';
begin
  if tg_op='UPDATE' and (new.organization_id is distinct from old.organization_id or new.id is distinct from old.id or new.cluster_key is distinct from old.cluster_key) then
    raise check_violation using message='Constraint hypothesis identity is immutable';
  end if;
  if service_writer then
    if tg_op='INSERT' and new.status<>'candidate' then
      raise insufficient_privilege using message='Automated synthesis may create candidate hypotheses only';
    end if;
    if tg_op='UPDATE' and (
      new.status is distinct from old.status
      or new.analyst_notes is distinct from old.analyst_notes
      or new.linked_constraint_id is distinct from old.linked_constraint_id
      or new.opportunity_id is distinct from old.opportunity_id
      or new.confirmed_by_membership_id is distinct from old.confirmed_by_membership_id
      or new.rejected_by_membership_id is distinct from old.rejected_by_membership_id
    ) then raise insufficient_privilege using message='Automated synthesis cannot perform human review actions'; end if;
    return new;
  end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint intelligence access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor; end if;
  new.updated_by_membership_id:=actor;
  if new.status='confirmed' and (tg_op='INSERT' or old.status is distinct from 'confirmed') then
    new.confirmed_by_membership_id:=actor; new.confirmed_at:=clock_timestamp();
    new.rejected_by_membership_id:=null; new.rejected_at:=null;
  elsif new.status='rejected' and (tg_op='INSERT' or old.status is distinct from 'rejected') then
    new.rejected_by_membership_id:=actor; new.rejected_at:=clock_timestamp();
    new.confirmed_by_membership_id:=null; new.confirmed_at:=null;
  elsif new.status not in ('confirmed','rejected') then
    new.confirmed_by_membership_id:=null; new.confirmed_at:=null;
    new.rejected_by_membership_id:=null; new.rejected_at:=null;
  end if;
  return new;
end $$;
create trigger constraint_hypotheses_guard before insert or update on public.constraint_hypotheses
  for each row execute function private.stage5b_guard_hypothesis();

create function private.stage5b_stamp_link_actor() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if (select auth.role())='service_role' then return new; end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint intelligence access required'; end if;
  new.created_by_membership_id:=actor;
  return new;
end $$;
create trigger constraint_hypothesis_signal_links_actor before insert on public.constraint_hypothesis_signal_links
  for each row execute function private.stage5b_stamp_link_actor();
create trigger constraint_hypothesis_evidence_actor before insert on public.constraint_hypothesis_evidence
  for each row execute function private.stage5b_stamp_link_actor();

create function private.stage5b_stamp_constraint_signal_actor() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint intelligence access required'; end if;
  new.linked_by_membership_id:=actor;
  return new;
end $$;
create trigger constraint_signal_links_actor before insert on public.constraint_signal_links
  for each row execute function private.stage5b_stamp_constraint_signal_actor();

create function private.stage5b_evidence_immutable() returns trigger
language plpgsql set search_path='' as $$
begin raise check_violation using message='Constraint evidence is append-only; add a correction or superseding record'; end $$;
create trigger constraint_hypothesis_evidence_immutable before update or delete on public.constraint_hypothesis_evidence
  for each row execute function private.stage5b_evidence_immutable();

create function private.stage5b_record_hypothesis_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; event_name text; event_summary text;
begin
  actor:=case when (select auth.role())='service_role' then null else private.stage5b_internal_actor(new.organization_id) end;
  if tg_op='INSERT' then event_name:='created'; event_summary:=new.title || ' surfaced as a candidate constraint.';
  elsif new.status is distinct from old.status then
    event_name:=case new.status when 'investigating' then case when old.status='rejected' then 'reopened' else 'investigation_started' end
      when 'supported' then 'supported' when 'confirmed' then 'confirmed' when 'rejected' then 'rejected' else 'reevaluated' end;
    event_summary:=new.title || ' moved from ' || replace(old.status,'_',' ') || ' to ' || replace(new.status,'_',' ') || '.';
  elsif new.linked_constraint_id is distinct from old.linked_constraint_id then event_name:='constraint_linked'; event_summary:=new.title || ' was linked to a formal constraint.';
  elsif new.opportunity_id is distinct from old.opportunity_id then event_name:='opportunity_linked'; event_summary:=new.title || ' was linked to an opportunity.';
  elsif new.confidence_score is distinct from old.confidence_score or new.last_evaluated_at is distinct from old.last_evaluated_at then event_name:='reevaluated'; event_summary:=new.title || ' was reevaluated against current evidence.';
  else return new; end if;
  insert into public.constraint_hypothesis_events(organization_id,hypothesis_id,event_type,summary,from_status,to_status,actor_membership_id)
  values(new.organization_id,new.id,event_name,event_summary,case when tg_op='UPDATE' then old.status end,new.status,actor);
  return new;
end $$;
create trigger constraint_hypotheses_events after insert or update on public.constraint_hypotheses
  for each row execute function private.stage5b_record_hypothesis_event();

create trigger constraint_hypotheses_updated_at before update on public.constraint_hypotheses
  for each row execute function public.set_updated_at();

alter table public.constraint_hypotheses enable row level security;
alter table public.constraint_hypothesis_signal_links enable row level security;
alter table public.constraint_hypothesis_evidence enable row level security;
alter table public.constraint_hypothesis_events enable row level security;
alter table public.constraint_signal_links enable row level security;

revoke all on public.constraint_hypotheses,public.constraint_hypothesis_signal_links,
  public.constraint_hypothesis_evidence,public.constraint_hypothesis_events,public.constraint_signal_links
  from anon,authenticated;
grant select,insert,update on public.constraint_hypotheses to authenticated;
grant select,insert on public.constraint_hypothesis_signal_links,public.constraint_hypothesis_evidence,public.constraint_signal_links to authenticated;
grant select on public.constraint_hypothesis_events to authenticated;

create policy "Internal users manage constraint hypotheses" on public.constraint_hypotheses for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users add hypothesis signal links" on public.constraint_hypothesis_signal_links for insert to authenticated
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read hypothesis signal links" on public.constraint_hypothesis_signal_links for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users add hypothesis evidence" on public.constraint_hypothesis_evidence for insert to authenticated
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read hypothesis evidence" on public.constraint_hypothesis_evidence for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read hypothesis events" on public.constraint_hypothesis_events for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users link constraint signals" on public.constraint_signal_links for insert to authenticated
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users read constraint signals" on public.constraint_signal_links for select to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));

