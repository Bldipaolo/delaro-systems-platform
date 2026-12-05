-- Stage 5C intervention comparison. Options are technology-neutral and their
-- tradeoffs are stored as explicit, explained ratings rather than an opaque
-- aggregate score.

create table public.intervention_options (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  constraint_id uuid not null,
  category text not null check (category in (
    'process_redesign','policy_change','remove_unnecessary_work','staffing_capacity','training','ownership_change',
    'deterministic_software','workflow_automation','system_integration','internal_software','reporting_visibility',
    'decision_support','ai_assisted','agentic_system','infrastructure_change','no_intervention'
  )),
  title text not null check (length(trim(title)) between 3 and 180),
  description text not null check (length(trim(description)) between 10 and 4000),
  status text not null default 'draft' check (status in ('draft','under_review','viable','rejected')),
  expected_operational_outcome text check (expected_operational_outcome is null or length(expected_operational_outcome)<=4000),
  expected_impact_label text not null default 'unknown' check (expected_impact_label in ('unknown','low','medium','high')),
  expected_impact_basis text check (expected_impact_basis is null or length(expected_impact_basis)<=4000),
  simplest_reliable_rationale text check (simplest_reliable_rationale is null or length(simplest_reliable_rationale)<=4000),
  economic_model_id uuid,
  implementation_cost_amount numeric(18,2) check (implementation_cost_amount is null or implementation_cost_amount>=0),
  implementation_cost_currency text check (implementation_cost_currency is null or implementation_cost_currency ~ '^[A-Z]{3}$'),
  cost_evidence_state text not null default 'unavailable' check (cost_evidence_state in ('unavailable','estimated','observed','verified')),
  created_by_membership_id uuid not null,
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,economic_model_id) references public.value_models(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status in ('viable','rejected'))=(reviewed_at is not null)),
  check ((status in ('viable','rejected'))=(reviewed_by_membership_id is not null)),
  check ((implementation_cost_amount is null)=(implementation_cost_currency is null)),
  check (implementation_cost_amount is not null or cost_evidence_state='unavailable')
);

create table public.intervention_option_evaluations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  option_id uuid not null,
  dimension text not null check (dimension in (
    'operational_impact','addressability','implementation_difficulty','organizational_complexity','risk','time_to_value',
    'cost','maintainability','security','auditability','measurement_quality','reversibility','strategic_leverage'
  )),
  rating text not null check (rating in ('unknown','low','medium','high')),
  rationale text not null check (length(trim(rationale)) between 3 and 2000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,option_id,dimension),
  foreign key (organization_id,option_id) references public.intervention_options(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.intervention_cost_assumptions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  option_id uuid not null,
  category text not null check (category in ('delaro_effort','software','infrastructure','client_labor','maintenance','training','staffing','other')),
  amount numeric(18,2) not null check (amount>=0),
  currency text not null check (currency ~ '^[A-Z]{3}$'),
  cost_type text not null check (cost_type in ('estimate','observed','verified_actual')),
  recurrence text not null check (recurrence in ('one_time','monthly','annual','other')),
  basis text not null check (length(trim(basis)) between 3 and 2000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,option_id) references public.intervention_options(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index intervention_options_review_idx on public.intervention_options(organization_id,investigation_id,status,category);
create index intervention_option_evaluations_compare_idx on public.intervention_option_evaluations(organization_id,option_id,dimension);
create index intervention_cost_assumptions_option_idx on public.intervention_cost_assumptions(organization_id,option_id);

create function private.stage5c_guard_option() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; investigation_constraint uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal intervention review access required'; end if;
  select constraint_id into investigation_constraint from public.constraint_investigations
    where organization_id=new.organization_id and id=new.investigation_id;
  if investigation_constraint is null then raise no_data_found using message='Investigation not found'; end if;
  new.constraint_id:=investigation_constraint;
  if tg_op='INSERT' then
    new.created_by_membership_id:=actor;
    if new.status<>'draft' then raise check_violation using message='An intervention option must begin as a draft'; end if;
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.investigation_id is distinct from old.investigation_id or new.constraint_id is distinct from old.constraint_id
      or new.created_by_membership_id is distinct from old.created_by_membership_id or new.created_at is distinct from old.created_at then
      raise check_violation using message='Intervention option identity and provenance are immutable';
    end if;
    if new.status is distinct from old.status and not (
      (old.status='draft' and new.status in ('under_review','rejected')) or
      (old.status='under_review' and new.status in ('draft','viable','rejected')) or
      (old.status in ('viable','rejected') and new.status='under_review')
    ) then raise check_violation using message='Invalid intervention option transition'; end if;
  end if;
  if new.status in ('viable','rejected') and (tg_op='INSERT' or old.status is distinct from new.status) then
    new.reviewed_by_membership_id:=actor; new.reviewed_at:=clock_timestamp();
  elsif new.status not in ('viable','rejected') then new.reviewed_by_membership_id:=null; new.reviewed_at:=null; end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;

create function private.stage5c_guard_option_detail() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal intervention comparison access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor;
  elsif new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.option_id is distinct from old.option_id or new.created_by_membership_id is distinct from old.created_by_membership_id
    or new.created_at is distinct from old.created_at then
    raise check_violation using message='Intervention comparison provenance is immutable';
  end if;
  if tg_table_name='intervention_option_evaluations' then new.updated_at:=clock_timestamp(); end if;
  return new;
end $$;

create function private.stage5c_record_option_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if tg_op<>'INSERT' then return new; end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  insert into public.investigation_events(organization_id,investigation_id,event_type,summary,actor_membership_id)
  values(new.organization_id,new.investigation_id,'option_added',left('Intervention option added: '||new.title,1000),actor);
  return new;
end $$;

create trigger intervention_options_guard before insert or update on public.intervention_options
  for each row execute function private.stage5c_guard_option();
create trigger intervention_options_events after insert on public.intervention_options
  for each row execute function private.stage5c_record_option_event();
create trigger intervention_option_evaluations_guard before insert or update on public.intervention_option_evaluations
  for each row execute function private.stage5c_guard_option_detail();
create trigger intervention_cost_assumptions_guard before insert or update on public.intervention_cost_assumptions
  for each row execute function private.stage5c_guard_option_detail();

alter table public.intervention_options enable row level security;
alter table public.intervention_option_evaluations enable row level security;
alter table public.intervention_cost_assumptions enable row level security;

create policy intervention_options_internal_select on public.intervention_options for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_options_internal_insert on public.intervention_options for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_options_internal_update on public.intervention_options for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_option_evaluations_internal_select on public.intervention_option_evaluations for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_option_evaluations_internal_insert on public.intervention_option_evaluations for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_option_evaluations_internal_update on public.intervention_option_evaluations for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_cost_assumptions_internal_select on public.intervention_cost_assumptions for select to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_cost_assumptions_internal_insert on public.intervention_cost_assumptions for insert to authenticated
  with check (private.stage5b_internal_actor(organization_id) is not null);
create policy intervention_cost_assumptions_internal_update on public.intervention_cost_assumptions for update to authenticated
  using (private.stage5b_internal_actor(organization_id) is not null)
  with check (private.stage5b_internal_actor(organization_id) is not null);

revoke all on public.intervention_options,public.intervention_option_evaluations,public.intervention_cost_assumptions from public,anon;
grant select,insert,update on public.intervention_options,public.intervention_option_evaluations,public.intervention_cost_assumptions to authenticated;
