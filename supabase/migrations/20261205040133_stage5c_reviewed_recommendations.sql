-- Stage 5C reviewed recommendations. Drafting and comparison are separate from
-- human recommendation, and architecture eligibility is never granted by an
-- automated writer.

create table public.investigation_recommendations (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  investigation_id uuid not null,
  constraint_id uuid not null,
  selected_option_id uuid,
  decision_id uuid,
  status text not null default 'draft' check (status in (
    'draft','under_review','recommended','rejected','deferred','approved_for_architecture'
  )),
  rationale text check (rationale is null or length(rationale)<=10000),
  simplest_reliable_rationale text check (simplest_reliable_rationale is null or length(simplest_reliable_rationale)<=4000),
  expected_operational_outcome text check (expected_operational_outcome is null or length(expected_operational_outcome)<=4000),
  risks text[] not null default '{}',
  assumptions text[] not null default '{}',
  economic_context text check (economic_context is null or length(economic_context)<=4000),
  initiative_id uuid,
  implementation_id uuid,
  created_by_membership_id uuid not null,
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  approved_for_architecture_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,investigation_id),
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete cascade,
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,selected_option_id) references public.intervention_options(organization_id,id) on delete restrict,
  foreign key (organization_id,decision_id) references public.decisions(organization_id,id) on delete restrict,
  foreign key (organization_id,initiative_id) references public.initiatives(organization_id,id) on delete restrict,
  foreign key (organization_id,implementation_id) references public.implementations(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status in ('recommended','rejected','deferred','approved_for_architecture'))=(reviewed_at is not null)),
  check ((status in ('recommended','rejected','deferred','approved_for_architecture'))=(reviewed_by_membership_id is not null)),
  check ((status='approved_for_architecture')=(approved_for_architecture_at is not null)),
  check (implementation_id is null or initiative_id is not null)
);

create table public.recommendation_alternatives (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recommendation_id uuid not null,
  option_id uuid not null,
  rationale text not null check (length(trim(rationale)) between 3 and 4000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,recommendation_id,option_id),
  foreign key (organization_id,recommendation_id) references public.investigation_recommendations(organization_id,id) on delete cascade,
  foreign key (organization_id,option_id) references public.intervention_options(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.recommendation_evidence (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recommendation_id uuid not null,
  investigation_evidence_id uuid not null,
  role text not null check (role in ('supporting','counterevidence','risk','assumption')),
  rationale text not null check (length(trim(rationale)) between 3 and 2000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,recommendation_id,investigation_evidence_id,role),
  foreign key (organization_id,recommendation_id) references public.investigation_recommendations(organization_id,id) on delete cascade,
  foreign key (organization_id,investigation_evidence_id) references public.investigation_evidence(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.recommendation_measurement_plans (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  recommendation_id uuid not null,
  metric_id uuid,
  metric_name text not null check (length(trim(metric_name)) between 2 and 180),
  unit text not null check (length(trim(unit)) between 1 and 40),
  baseline_value numeric,
  target_value numeric,
  measurement_window text not null check (length(trim(measurement_window)) between 3 and 500),
  data_source text not null check (length(trim(data_source)) between 3 and 1000),
  verification_method text not null check (length(trim(verification_method)) between 3 and 2000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,recommendation_id,metric_name),
  foreign key (organization_id,recommendation_id) references public.investigation_recommendations(organization_id,id) on delete cascade,
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index investigation_recommendations_review_idx on public.investigation_recommendations(organization_id,status,updated_at desc);
create index recommendation_alternatives_option_idx on public.recommendation_alternatives(organization_id,option_id);
create index recommendation_evidence_source_idx on public.recommendation_evidence(organization_id,investigation_evidence_id);
create index recommendation_measurement_plans_metric_idx on public.recommendation_measurement_plans(organization_id,metric_id) where metric_id is not null;

create function private.stage5c_guard_recommendation() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; investigation_constraint uuid; option_investigation uuid; option_state text; option_category text; plan_count integer;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Human Delaro recommendation review is required'; end if;
  select constraint_id into investigation_constraint from public.constraint_investigations
    where organization_id=new.organization_id and id=new.investigation_id;
  if investigation_constraint is null then raise no_data_found using message='Investigation not found'; end if;
  new.constraint_id:=investigation_constraint;
  if new.selected_option_id is not null then
    select investigation_id,status,category into option_investigation,option_state,option_category
      from public.intervention_options where organization_id=new.organization_id and id=new.selected_option_id;
    if option_investigation is distinct from new.investigation_id then
      raise check_violation using message='The selected intervention must belong to this investigation';
    end if;
  end if;
  if tg_op='INSERT' then
    new.created_by_membership_id:=actor;
    if new.status<>'draft' then raise check_violation using message='A recommendation must begin as a draft'; end if;
  else
    if new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
      or new.investigation_id is distinct from old.investigation_id or new.constraint_id is distinct from old.constraint_id
      or new.created_by_membership_id is distinct from old.created_by_membership_id or new.created_at is distinct from old.created_at then
      raise check_violation using message='Recommendation identity and provenance are immutable';
    end if;
    if new.status is distinct from old.status and not (
      (old.status='draft' and new.status in ('under_review','rejected','deferred')) or
      (old.status='under_review' and new.status in ('draft','recommended','rejected','deferred')) or
      (old.status='recommended' and new.status in ('under_review','approved_for_architecture','deferred')) or
      (old.status in ('rejected','deferred') and new.status='under_review') or
      (old.status='approved_for_architecture' and new.status='under_review')
    ) then raise check_violation using message='Invalid recommendation lifecycle transition'; end if;
  end if;
  if new.status in ('recommended','approved_for_architecture') and (tg_op='INSERT' or old.status is distinct from new.status) then
    if new.selected_option_id is null or option_state<>'viable' then
      raise check_violation using message='A reviewed viable intervention is required';
    end if;
    if length(trim(coalesce(new.rationale,'')))<10 or length(trim(coalesce(new.expected_operational_outcome,'')))<5
      or length(trim(coalesce(new.simplest_reliable_rationale,'')))<10 then
      raise check_violation using message='Recommendation rationale, outcome, and simplest reliable basis are required';
    end if;
    select count(*) into plan_count from public.recommendation_measurement_plans
      where organization_id=new.organization_id and recommendation_id=new.id;
    if option_category<>'no_intervention' and plan_count=0 then
      raise check_violation using message='A measurable outcome plan is required before recommendation';
    end if;
  end if;
  if new.status in ('recommended','rejected','deferred','approved_for_architecture') and (tg_op='INSERT' or old.status is distinct from new.status) then
    new.reviewed_by_membership_id:=actor; new.reviewed_at:=clock_timestamp();
  elsif new.status in ('draft','under_review') then new.reviewed_by_membership_id:=null; new.reviewed_at:=null; end if;
  if new.status='approved_for_architecture' then new.approved_for_architecture_at:=coalesce(new.approved_for_architecture_at,clock_timestamp());
  else new.approved_for_architecture_at:=null; end if;
  if new.initiative_id is not null and new.status<>'approved_for_architecture' then
    raise check_violation using message='Architecture handoff requires an approved recommendation';
  end if;
  new.updated_at:=clock_timestamp();
  return new;
end $$;

create function private.stage5c_guard_recommendation_detail() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; recommendation_investigation uuid; related_investigation uuid;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal recommendation access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor;
  elsif new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.recommendation_id is distinct from old.recommendation_id or new.created_by_membership_id is distinct from old.created_by_membership_id
    or new.created_at is distinct from old.created_at then
    raise check_violation using message='Recommendation detail provenance is immutable';
  end if;
  if tg_table_name='recommendation_alternatives' then
    select investigation_id into recommendation_investigation from public.investigation_recommendations
      where organization_id=new.organization_id and id=new.recommendation_id;
    select investigation_id into related_investigation from public.intervention_options
      where organization_id=new.organization_id and id=new.option_id;
  elsif tg_table_name='recommendation_evidence' then
    select recommendation.investigation_id,evidence.investigation_id into recommendation_investigation,related_investigation
      from public.investigation_recommendations recommendation
      join public.investigation_evidence evidence on evidence.organization_id=recommendation.organization_id
      where recommendation.organization_id=new.organization_id and recommendation.id=new.recommendation_id
        and evidence.id=new.investigation_evidence_id;
  else
    new.updated_at:=clock_timestamp(); return new;
  end if;
  if recommendation_investigation is null or related_investigation is null or recommendation_investigation<>related_investigation then
    raise check_violation using message='Recommendation details must remain within one investigation';
  end if;
  return new;
end $$;

create function private.stage5c_record_recommendation_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; event_name text; event_summary text;
begin
  actor:=private.stage5b_internal_actor(new.organization_id);
  if tg_op='INSERT' then event_name:='recommendation_drafted'; event_summary:='Recommendation drafted.';
  elsif new.status is distinct from old.status then
    event_name:=case when new.status='approved_for_architecture' then 'recommendation_approved' else 'recommendation_reviewed' end;
    event_summary:='Recommendation moved from '||replace(old.status,'_',' ')||' to '||replace(new.status,'_',' ')||'.';
  else return new; end if;
  insert into public.investigation_events(organization_id,investigation_id,event_type,summary,actor_membership_id)
  values(new.organization_id,new.investigation_id,event_name,event_summary,actor);
  return new;
end $$;

create trigger investigation_recommendations_guard before insert or update on public.investigation_recommendations
  for each row execute function private.stage5c_guard_recommendation();
create trigger investigation_recommendations_events after insert or update on public.investigation_recommendations
  for each row execute function private.stage5c_record_recommendation_event();
create trigger recommendation_alternatives_guard before insert or update on public.recommendation_alternatives
  for each row execute function private.stage5c_guard_recommendation_detail();
create trigger recommendation_evidence_guard before insert or update on public.recommendation_evidence
  for each row execute function private.stage5c_guard_recommendation_detail();
create trigger recommendation_measurement_plans_guard before insert or update on public.recommendation_measurement_plans
  for each row execute function private.stage5c_guard_recommendation_detail();

alter table public.investigation_recommendations enable row level security;
alter table public.recommendation_alternatives enable row level security;
alter table public.recommendation_evidence enable row level security;
alter table public.recommendation_measurement_plans enable row level security;

create policy investigation_recommendations_internal_select on public.investigation_recommendations for select to authenticated using (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_recommendations_internal_insert on public.investigation_recommendations for insert to authenticated with check (private.stage5b_internal_actor(organization_id) is not null);
create policy investigation_recommendations_internal_update on public.investigation_recommendations for update to authenticated using (private.stage5b_internal_actor(organization_id) is not null) with check (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_alternatives_internal_select on public.recommendation_alternatives for select to authenticated using (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_alternatives_internal_insert on public.recommendation_alternatives for insert to authenticated with check (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_evidence_internal_select on public.recommendation_evidence for select to authenticated using (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_evidence_internal_insert on public.recommendation_evidence for insert to authenticated with check (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_measurement_plans_internal_select on public.recommendation_measurement_plans for select to authenticated using (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_measurement_plans_internal_insert on public.recommendation_measurement_plans for insert to authenticated with check (private.stage5b_internal_actor(organization_id) is not null);
create policy recommendation_measurement_plans_internal_update on public.recommendation_measurement_plans for update to authenticated using (private.stage5b_internal_actor(organization_id) is not null) with check (private.stage5b_internal_actor(organization_id) is not null);

revoke all on public.investigation_recommendations,public.recommendation_alternatives,public.recommendation_evidence,public.recommendation_measurement_plans from public,anon;
grant select,insert,update on public.investigation_recommendations,public.recommendation_measurement_plans to authenticated;
grant select,insert on public.recommendation_alternatives,public.recommendation_evidence to authenticated;
