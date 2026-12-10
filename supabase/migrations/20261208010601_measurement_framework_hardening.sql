-- Reusable workflow measurement semantics, strict provenance, audited exclusions,
-- and human-reviewed baseline candidates. Existing v2 reporters remain compatible.

create table public.measurement_specifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_id uuid not null,
  workflow_id uuid,
  measurement_source_id uuid,
  spec_key text not null check (spec_key ~ '^[a-z][a-z0-9-]{2,63}$'),
  name text not null check (length(trim(name)) between 2 and 160),
  description text,
  measurement_kind text not null check (measurement_kind in ('duration','count','rate','percentage','currency','quantity','binary','ratio')),
  canonical_unit text not null check (length(trim(canonical_unit)) between 1 and 40),
  metric_role text not null default 'workflow_performance'
    check (metric_role in ('system_health','workflow_performance','process_performance','business_outcome','economic_outcome')),
  measurement_basis text not null check (length(trim(measurement_basis)) between 3 and 1000),
  start_boundary_description text,
  completion_boundary_description text,
  expected_sample_size integer check (expected_sample_size is null or expected_sample_size > 0),
  expected_aggregation text check (expected_aggregation is null or length(trim(expected_aggregation)) between 1 and 160),
  provenance_mode text not null default 'reported_value'
    check (provenance_mode in ('explicit_boundaries','reported_value','mapped_source')),
  provenance_policy text not null default 'legacy_compatible'
    check (provenance_policy in ('legacy_compatible','strict_production')),
  minimum_baseline_sample_count integer not null check (minimum_baseline_sample_count >= 2),
  baseline_statistic text not null default 'median' check (baseline_statistic in ('median','mean','latest')),
  workflow_version_policy text not null default 'warn_on_change'
    check (workflow_version_policy in ('not_required','warn_on_change','require_consistent')),
  stage5_eligible boolean not null default true,
  definition_version integer not null default 1 check (definition_version > 0),
  status text not null default 'active' check (status in ('draft','active','retired')),
  created_by_membership_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,metric_id,id),
  unique (organization_id,metric_id,workflow_id,definition_version),
  check (measurement_kind <> 'duration' or provenance_mode <> 'explicit_boundaries'
    or (nullif(trim(start_boundary_description),'') is not null and nullif(trim(completion_boundary_description),'') is not null)),
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete cascade,
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete cascade,
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete set null (measurement_source_id),
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create unique index measurement_specifications_active_metric_workflow_idx
  on public.measurement_specifications (organization_id,metric_id,coalesce(workflow_id,'00000000-0000-0000-0000-000000000000'::uuid))
  where status='active';
create index measurement_specifications_workflow_idx
  on public.measurement_specifications (organization_id,workflow_id,status);

alter table public.metric_ingestion_credentials
  add column measurement_specification_id uuid,
  add foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete set null (measurement_specification_id);

alter table public.metric_ingestion_events
  add column measurement_specification_id uuid,
  add foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete set null (measurement_specification_id);

alter table public.metric_observations
  drop constraint if exists metric_observations_classification_boundary_check,
  add column measurement_specification_id uuid,
  add column measurement_definition_version integer check (measurement_definition_version is null or measurement_definition_version > 0),
  add column provenance_validated boolean not null default false,
  add foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete restrict;

create index metric_observations_specification_timeline_idx
  on public.metric_observations (organization_id,measurement_specification_id,measured_at desc);

create table public.metric_observation_exclusions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_id uuid not null,
  observation_id uuid not null,
  measurement_specification_id uuid,
  reason text not null check (reason in ('instrumentation_failure','duplicate','known_nonrepresentative','corrupted_boundaries')),
  explanation text not null check (length(trim(explanation)) between 3 and 2000),
  excluded_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,observation_id),
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete cascade,
  foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete restrict,
  foreign key (observation_id) references public.metric_observations(id) on delete restrict,
  foreign key (organization_id,excluded_by_membership_id)
    references public.organization_memberships(organization_id,id) on delete restrict
);

create index metric_observation_exclusions_metric_idx
  on public.metric_observation_exclusions (organization_id,metric_id,created_at desc);

create table public.metric_baseline_candidates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  metric_id uuid not null,
  measurement_specification_id uuid not null,
  measurement_source_id uuid,
  status text not null default 'pending' check (status in ('pending','verified','rejected','more_data_required')),
  sample_count integer not null check (sample_count >= 2),
  window_start timestamptz not null,
  window_end timestamptz not null check (window_end >= window_start),
  statistic_used text not null check (statistic_used in ('median','mean','latest')),
  candidate_value numeric(18,4) not null,
  minimum numeric(18,4) not null,
  maximum numeric(18,4) not null,
  median numeric(18,4) not null,
  p75 numeric(18,4) not null,
  p90 numeric(18,4) not null,
  iqr numeric(18,4) not null,
  mad numeric(18,4) not null,
  excluded_counts jsonb not null default '{}'::jsonb check (jsonb_typeof(excluded_counts)='object'),
  workflow_versions text[] not null default '{}',
  measurement_definition_versions integer[] not null default '{}',
  provenance_status text not null check (provenance_status in ('strict_validated','legacy_compatible')),
  created_by_membership_id uuid not null,
  reviewed_by_membership_id uuid,
  reviewed_at timestamptz,
  review_notes text,
  baseline_id uuid,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (status='pending' or (reviewed_by_membership_id is not null and reviewed_at is not null)),
  unique (organization_id,metric_id,id),
  foreign key (organization_id,metric_id) references public.measurement_metrics(organization_id,id) on delete cascade,
  foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete restrict,
  foreign key (organization_id,measurement_source_id) references public.measurement_sources(organization_id,id) on delete set null (measurement_source_id),
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,reviewed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create unique index metric_baseline_candidates_pending_idx
  on public.metric_baseline_candidates (organization_id,measurement_specification_id) where status='pending';

alter table public.metric_baselines
  drop constraint if exists metric_baselines_organization_id_metric_id_key,
  add column baseline_candidate_id uuid,
  add column measurement_specification_id uuid,
  add column measurement_definition_version integer check (measurement_definition_version is null or measurement_definition_version > 0),
  add column statistic_used text check (statistic_used is null or statistic_used in ('median','mean','latest','manual')),
  add column workflow_versions text[] not null default '{}',
  add column supersedes_baseline_id uuid,
  add foreign key (organization_id,metric_id,baseline_candidate_id)
    references public.metric_baseline_candidates(organization_id,metric_id,id) on delete restrict,
  add foreign key (organization_id,metric_id,measurement_specification_id)
    references public.measurement_specifications(organization_id,metric_id,id) on delete restrict,
  add foreign key (supersedes_baseline_id) references public.metric_baselines(id) on delete restrict;

alter table public.metric_baseline_candidates
  add foreign key (baseline_id) references public.metric_baselines(id) on delete restrict;

create unique index metric_baselines_one_open_review_idx
  on public.metric_baselines (organization_id,metric_id) where verification_status in ('pending','submitted');
create index metric_baselines_verified_history_idx
  on public.metric_baselines (organization_id,metric_id,verified_at desc) where verification_status='verified';

alter table public.measurement_specifications enable row level security;
alter table public.metric_observation_exclusions enable row level security;
alter table public.metric_baseline_candidates enable row level security;
revoke all on public.measurement_specifications,public.metric_observation_exclusions,public.metric_baseline_candidates from anon;
grant select,insert,update on public.measurement_specifications to authenticated;
grant select,insert on public.metric_observation_exclusions to authenticated;
grant select on public.metric_baseline_candidates to authenticated;

create policy "Internal users manage measurement specifications" on public.measurement_specifications
  for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users record observation exclusions" on public.metric_observation_exclusions
  for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage baseline candidates" on public.metric_baseline_candidates
  for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));

create trigger measurement_specifications_updated_at before update on public.measurement_specifications
  for each row execute function public.set_updated_at();
create trigger metric_baseline_candidates_updated_at before update on public.metric_baseline_candidates
  for each row execute function public.set_updated_at();

create function private.validate_measurement_specification() returns trigger
language plpgsql security definer set search_path='' as $$
declare metric_unit text; actor uuid;
begin
  select unit into metric_unit from public.measurement_metrics
    where organization_id=new.organization_id and id=new.metric_id and status='active';
  if metric_unit is null or metric_unit<>new.canonical_unit then
    raise exception 'Specification unit must match its active metric';
  end if;
  if new.workflow_id is not null and not exists (
    select 1 from public.workflow_metrics where organization_id=new.organization_id
      and workflow_id=new.workflow_id and metric_id=new.metric_id
  ) then raise exception 'Specification workflow must be linked to its metric'; end if;
  if new.measurement_source_id is not null and not exists (
    select 1 from public.measurement_sources where organization_id=new.organization_id
      and id=new.measurement_source_id and (workflow_id is null or workflow_id is not distinct from new.workflow_id)
  ) then raise exception 'Specification source must belong to the selected workflow'; end if;
  if tg_op='UPDATE' then
    if (new.organization_id,new.metric_id,new.workflow_id,new.spec_key,new.definition_version)
      is distinct from (old.organization_id,old.metric_id,old.workflow_id,old.spec_key,old.definition_version) then
      raise exception 'Specification identity and version are immutable; create a new version';
    end if;
    if old.status='retired' then raise exception 'Retired specifications are immutable'; end if;
    new.created_by_membership_id:=old.created_by_membership_id;
  else
    select id into actor from public.organization_memberships where organization_id=new.organization_id
      and user_id=(select auth.uid()) and status='active' and role in ('delaro_admin','delaro_consultant');
    if actor is null and auth.uid() is null and exists(select 1 from public.organization_memberships
      where organization_id=new.organization_id and id=new.created_by_membership_id and status='active'
        and role in ('delaro_admin','delaro_consultant')) then
      actor:=new.created_by_membership_id;
    end if;
    if actor is null then raise exception 'Active internal measurement owner required'; end if;
    new.created_by_membership_id:=actor;
  end if;
  return new;
end $$;
revoke all on function private.validate_measurement_specification() from public,anon,authenticated;
create trigger measurement_specification_guard before insert or update on public.measurement_specifications
  for each row execute function private.validate_measurement_specification();

create function private.stamp_measurement_governance() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  select id into actor from public.organization_memberships where organization_id=new.organization_id
    and user_id=(select auth.uid()) and status='active' and role in ('delaro_admin','delaro_consultant');
  if actor is null then raise exception 'Active internal reviewer required'; end if;
  if tg_table_name='metric_observation_exclusions' then
    if not exists(select 1 from public.metric_observations where id=new.observation_id
      and organization_id=new.organization_id and metric_id=new.metric_id
      and measurement_specification_id is not distinct from new.measurement_specification_id) then
      raise exception 'Observation exclusion ownership mismatch';
    end if;
    new.excluded_by_membership_id:=actor;
    return new;
  end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor; return new; end if;
  if old.status<>'pending' then raise exception 'Reviewed baseline candidates are immutable'; end if;
  if (new.organization_id,new.metric_id,new.measurement_specification_id,new.sample_count,new.window_start,new.window_end,
      new.statistic_used,new.candidate_value,new.minimum,new.maximum,new.median,new.p75,new.p90,new.iqr,new.mad,
      new.excluded_counts,new.workflow_versions,new.measurement_definition_versions,new.provenance_status)
    is distinct from
     (old.organization_id,old.metric_id,old.measurement_specification_id,old.sample_count,old.window_start,old.window_end,
      old.statistic_used,old.candidate_value,old.minimum,old.maximum,old.median,old.p75,old.p90,old.iqr,old.mad,
      old.excluded_counts,old.workflow_versions,old.measurement_definition_versions,old.provenance_status) then
    raise exception 'Baseline candidate evidence is immutable';
  end if;
  if new.status='pending' then
    new.reviewed_by_membership_id:=null; new.reviewed_at:=null;
  else
    new.reviewed_by_membership_id:=actor; new.reviewed_at:=clock_timestamp();
  end if;
  return new;
end $$;
revoke all on function private.stamp_measurement_governance() from public,anon,authenticated;
create trigger metric_observation_exclusion_guard before insert on public.metric_observation_exclusions
  for each row execute function private.stamp_measurement_governance();
create trigger metric_baseline_candidate_guard before insert or update on public.metric_baseline_candidates
  for each row execute function private.stamp_measurement_governance();

-- Attach the single active specification to compatible legacy-v2 observations.
create function private.attach_measurement_specification() returns trigger
language plpgsql security definer set search_path='' as $$
declare specification public.measurement_specifications%rowtype; event_workflow uuid;
begin
  if new.measurement_specification_id is not null then return new; end if;
  select workflow_id into event_workflow from public.metric_ingestion_events
    where organization_id=new.organization_id and metric_id=new.metric_id and external_event_id=new.external_event_id;
  select * into specification from public.measurement_specifications
    where organization_id=new.organization_id and metric_id=new.metric_id and status='active'
      and workflow_id is not distinct from event_workflow limit 1;
  if found then
    new.measurement_specification_id:=specification.id;
    new.measurement_definition_version:=specification.definition_version;
    new.provenance_validated:=case
      when specification.provenance_policy='legacy_compatible' then true
      when new.observation_classification='representative'
        and (specification.measurement_kind<>'duration' or
          (new.processing_started_at is not null and new.processing_completed_at is not null
            and new.processing_completed_at>=new.processing_started_at)) then true
      else false end;
  end if;
  return new;
end $$;
revoke all on function private.attach_measurement_specification() from public,anon,authenticated;
create trigger metric_observation_attach_spec before insert on public.metric_observations
  for each row execute function private.attach_measurement_specification();

-- Strict specifications only allow provenance-validated representative records
-- into verified business results. Legacy-compatible metrics retain prior behavior.
create or replace function private.pilot_guard_measurement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare source_ok boolean; strict_spec boolean := false;
begin
  if tg_op in ('UPDATE','DELETE') and old.verification_status='verified' then raise exception 'Verified measurement is immutable'; end if;
  if tg_op='DELETE' then return old; end if;
  if tg_op='INSERT' and new.verification_status='verified' then raise exception 'Submit measurement before review'; end if;
  if tg_op='UPDATE' and (new.organization_id,new.metric_id) is distinct from (old.organization_id,old.metric_id) then
    raise exception 'Measurement ownership is immutable';
  end if;
  if tg_table_name='metric_observations' and tg_op='UPDATE' then
    if (new.observation_classification,new.processing_started_at,new.processing_completed_at,new.duration_basis,new.workflow_version,
        new.workflow_execution_id,new.measurement_specification_id,new.measurement_definition_version,new.provenance_validated)
      is distinct from
       (old.observation_classification,old.processing_started_at,old.processing_completed_at,old.duration_basis,old.workflow_version,
        old.workflow_execution_id,old.measurement_specification_id,old.measurement_definition_version,old.provenance_validated) then
      if not (auth.uid() is null and old.measurement_specification_id is null and new.measurement_specification_id is not null
        and (new.observation_classification,new.processing_started_at,new.processing_completed_at,new.duration_basis,new.workflow_version,new.workflow_execution_id)
          is not distinct from
            (old.observation_classification,old.processing_started_at,old.processing_completed_at,old.duration_basis,old.workflow_version,old.workflow_execution_id)) then
        raise exception 'Observation provenance is immutable';
      end if;
    end if;
  end if;
  if new.verification_status='verified' then
    if tg_table_name='metric_observations' then
      select exists(select 1 from public.measurement_specifications s where s.id=new.measurement_specification_id
        and s.organization_id=new.organization_id and s.metric_id=new.metric_id and s.provenance_policy='strict_production') into strict_spec;
      if new.observation_classification in ('synthetic_connectivity','controlled_internal') then
        raise exception 'Synthetic or controlled observations cannot be verified';
      end if;
      if strict_spec and (new.observation_classification<>'representative' or not new.provenance_validated) then
        raise exception 'Strict measurements require validated representative provenance';
      end if;
    elsif tg_table_name='metric_baselines' then
      select exists(select 1 from public.measurement_specifications s where s.id=new.measurement_specification_id
        and s.organization_id=new.organization_id and s.metric_id=new.metric_id and s.provenance_policy='strict_production') into strict_spec;
      if exists(select 1 from public.measurement_specifications s where s.organization_id=new.organization_id
          and s.metric_id=new.metric_id and s.status='active' and s.provenance_policy='strict_production')
        and (not strict_spec or new.baseline_candidate_id is null or new.sample_size is null
          or new.sample_size<(select minimum_baseline_sample_count from public.measurement_specifications where id=new.measurement_specification_id)) then
        raise exception 'Strict baselines require a sufficient human-reviewed candidate';
      end if;
    end if;
    select exists(select 1 from public.measurement_evidence e where e.organization_id=new.organization_id
      and e.metric_id=new.metric_id and e.id=new.evidence_id and e.verification_status='verified' and e.client_visible) into source_ok;
    if not source_ok then raise exception 'Verified measurement requires verified published evidence'; end if;
    if new.period_end>current_date then raise exception 'Future measurement period cannot be verified'; end if;
    if tg_table_name='metric_observations' and new.measured_at>now() then raise exception 'Future observation cannot be verified'; end if;
    new.verified_by_membership_id:=private.pilot_internal_reviewer(new.organization_id);
    new.verified_at:=now();
  else
    new.verified_by_membership_id:=null; new.verified_at:=null;
  end if;
  return new;
end $$;

-- A strict source becomes healthy only from validated representative activity.
create or replace function private.stage4c_note_observation_health()
returns trigger language plpgsql security definer set search_path='' as $$
declare policy text;
begin
  select provenance_policy into policy from public.measurement_specifications where id=new.measurement_specification_id;
  if new.measurement_source_id is not null and new.measurement_status in ('observed','verified')
    and ((coalesce(policy,'legacy_compatible')='legacy_compatible' and new.observation_classification in ('unclassified','representative'))
      or (policy='strict_production' and new.observation_classification='representative' and new.provenance_validated)) then
    update public.measurement_sources source set status='healthy',last_successful_at=clock_timestamp(),
      last_record_at=greatest(coalesce(source.last_record_at,new.measured_at),new.measured_at),consecutive_failures=0,
      health_summary='Latest eligible representative measurement received',health_checked_at=clock_timestamp()
    where source.organization_id=new.organization_id and source.id=new.measurement_source_id and source.status<>'disabled';
  end if;
  return new;
end $$;

create function public.rotate_metric_ingestion_credential_v2(
  target_metric_id uuid,target_workflow_id uuid,target_specification_id uuid,new_credential_id uuid,
  new_secret_hash text,new_token_hint text,credential_label text default 'n8n metric reporter',credential_rate_limit integer default 60
) returns uuid language plpgsql security invoker set search_path='' as $$
declare target_org uuid; actor uuid;
begin
  select organization_id into target_org from public.measurement_metrics where id=target_metric_id and status='active';
  if target_org is null or not private.has_org_role(target_org,array['delaro_admin','delaro_consultant']::public.organization_member_role[]) then
    raise insufficient_privilege using message='Internal metric access required';
  end if;
  select id into actor from public.organization_memberships where organization_id=target_org and user_id=(select auth.uid())
    and status='active' and role in ('delaro_admin','delaro_consultant');
  if not exists(select 1 from public.measurement_specifications where id=target_specification_id
    and organization_id=target_org and metric_id=target_metric_id and workflow_id is not distinct from target_workflow_id and status='active') then
    raise check_violation using message='Active measurement specification required';
  end if;
  update public.metric_ingestion_credentials set status='revoked',revoked_at=clock_timestamp(),revoked_by_membership_id=actor
    where organization_id=target_org and metric_id=target_metric_id and workflow_id is not distinct from target_workflow_id and status='active';
  insert into public.metric_ingestion_credentials(id,organization_id,metric_id,workflow_id,measurement_specification_id,label,
    secret_hash,token_hint,rate_limit_per_minute,created_by_membership_id)
  values(new_credential_id,target_org,target_metric_id,target_workflow_id,target_specification_id,trim(credential_label),
    new_secret_hash,new_token_hint,credential_rate_limit,actor);
  return new_credential_id;
end $$;
revoke all on function public.rotate_metric_ingestion_credential_v2(uuid,uuid,uuid,uuid,text,text,text,integer) from public,anon;
grant execute on function public.rotate_metric_ingestion_credential_v2(uuid,uuid,uuid,uuid,text,text,text,integer) to authenticated;

create function public.ingest_metric_observation_v3(
  target_credential_id uuid,supplied_secret_hash text,reported_spec_key text,external_event_key text,
  reported_measurement_kind text,reported_value numeric,reported_unit text,reported_measured_at timestamptz,reported_period_start date,reported_period_end date,
  reported_sample_size integer,reported_aggregation_method text,reported_source_reference text,reported_source text,
  reported_payload_digest text,reported_observation_classification text,reported_processing_started_at timestamptz,
  reported_processing_completed_at timestamptz,reported_duration_basis text,reported_workflow_version text,
  reported_workflow_execution_id text,reported_measurement_definition_version integer
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  credential public.metric_ingestion_credentials%rowtype; metric public.measurement_metrics%rowtype;
  specification public.measurement_specifications%rowtype; inserted_event uuid; observation uuid;
  current_window timestamptz:=date_trunc('minute',clock_timestamp()); window_count integer; boundary_seconds numeric; boundary_value numeric;
begin
  select * into credential from public.metric_ingestion_credentials stored where stored.id=target_credential_id
    and stored.secret_hash=supplied_secret_hash and stored.status='active' and (stored.expires_at is null or stored.expires_at>clock_timestamp());
  if not found then raise insufficient_privilege using message='Invalid integration credential'; end if;
  select * into metric from public.measurement_metrics stored where stored.organization_id=credential.organization_id
    and stored.id=credential.metric_id and stored.status='active';
  if not found then raise insufficient_privilege using message='Metric is not active'; end if;
  select * into specification from public.measurement_specifications stored where stored.organization_id=credential.organization_id
    and stored.metric_id=credential.metric_id and stored.workflow_id is not distinct from credential.workflow_id
    and stored.spec_key=reported_spec_key and stored.status='active';
  if not found or (credential.measurement_specification_id is not null and credential.measurement_specification_id<>specification.id) then
    raise insufficient_privilege using message='Credential is not scoped to this measurement specification';
  end if;
  if reported_measurement_definition_version<>specification.definition_version
    or reported_measurement_kind is distinct from specification.measurement_kind
    or reported_unit is distinct from specification.canonical_unit or reported_unit is distinct from metric.unit
    or reported_measured_at>clock_timestamp()+interval '5 minutes' or reported_measured_at<clock_timestamp()-interval '365 days'
    or (reported_period_end is not null and reported_period_start is not null and reported_period_end<reported_period_start)
    or reported_sample_size is distinct from specification.expected_sample_size
    or reported_aggregation_method is distinct from specification.expected_aggregation
    or reported_source not in ('n8n_metric_reporter','api_metric_reporter')
    or reported_observation_classification not in ('unclassified','representative','controlled_internal','synthetic_connectivity')
    or reported_payload_digest !~ '^[0-9a-f]{64}$' or length(coalesce(reported_source_reference,''))>500
    or length(coalesce(reported_workflow_execution_id,'')) not between 1 and 96
    or external_event_key<>reported_workflow_execution_id||'-'||specification.spec_key then
    raise data_exception using message='Invalid metric observation';
  end if;
  if reported_observation_classification='representative' and specification.provenance_policy='strict_production'
    and specification.workflow_version_policy<>'not_required' and nullif(trim(reported_workflow_version),'') is null then
    raise data_exception using message='Strict representative observations require a workflow version';
  end if;
  if specification.measurement_kind='duration' and specification.provenance_mode='explicit_boundaries' then
    if reported_processing_started_at is null or reported_processing_completed_at is null
      or reported_processing_completed_at<=reported_processing_started_at
      or reported_processing_completed_at>reported_processing_started_at+interval '6 hours'
      or reported_duration_basis is distinct from specification.measurement_basis then
      raise data_exception using message='Invalid duration provenance';
    end if;
    boundary_seconds:=extract(epoch from (reported_processing_completed_at-reported_processing_started_at));
    boundary_value:=case lower(specification.canonical_unit)
      when 'seconds' then boundary_seconds when 'second' then boundary_seconds
      when 'minutes' then boundary_seconds/60 when 'minute' then boundary_seconds/60
      when 'hours' then boundary_seconds/3600 when 'hour' then boundary_seconds/3600
      else null end;
    if boundary_value is null or reported_value<=0
      or abs(reported_value-boundary_value)>greatest(case when boundary_value>=1 then 0.004 else 0.0001 end,boundary_value*0.001)
      or abs(extract(epoch from (reported_measured_at-reported_processing_completed_at)))>5 then
      raise data_exception using message='Reported duration does not match its boundaries';
    end if;
  elsif reported_processing_started_at is not null or reported_processing_completed_at is not null then
    raise data_exception using message='This measurement specification does not accept duration boundaries';
  end if;
  update public.metric_ingestion_credentials set last_used_at=clock_timestamp() where id=credential.id;
  insert into public.metric_ingestion_rate_windows(credential_id,organization_id,window_started_at,request_count)
    values(credential.id,credential.organization_id,current_window,1)
    on conflict(credential_id,window_started_at) do update set request_count=public.metric_ingestion_rate_windows.request_count+1
      where public.metric_ingestion_rate_windows.request_count<credential.rate_limit_per_minute returning request_count into window_count;
  if window_count is null then raise program_limit_exceeded using message='Metric event rate limit exceeded'; end if;
  insert into public.metric_ingestion_events(organization_id,metric_id,workflow_id,credential_id,measurement_specification_id,
    external_event_id,source,payload_digest)
  values(credential.organization_id,credential.metric_id,credential.workflow_id,credential.id,specification.id,
    external_event_key,reported_source,reported_payload_digest)
  on conflict(organization_id,metric_id,external_event_id) do nothing returning id into inserted_event;
  if inserted_event is null then
    select id into observation from public.metric_observations where organization_id=credential.organization_id
      and metric_id=credential.metric_id and external_event_id=external_event_key;
    return jsonb_build_object('accepted',true,'duplicate',true,'observation_id',observation);
  end if;
  insert into public.metric_observations(organization_id,metric_id,measured_value,measured_at,period_start,period_end,
    source_description,source_reference,sample_size,aggregation_method,ingestion_method,measurement_status,external_event_id,
    client_visible,verification_status,observation_classification,processing_started_at,processing_completed_at,duration_basis,
    workflow_version,workflow_execution_id,measurement_specification_id,measurement_definition_version,provenance_validated)
  values(credential.organization_id,credential.metric_id,reported_value,reported_measured_at,reported_period_start,reported_period_end,
    'Authenticated workflow observation',nullif(trim(reported_source_reference),''),reported_sample_size,reported_aggregation_method,
    case when reported_source='n8n_metric_reporter' then 'n8n' else 'api' end,'observed',external_event_key,
    metric.auto_publish_observations and reported_observation_classification='representative','submitted',reported_observation_classification,
    reported_processing_started_at,reported_processing_completed_at,nullif(trim(reported_duration_basis),''),
    nullif(trim(reported_workflow_version),''),reported_workflow_execution_id,specification.id,specification.definition_version,true)
  returning id into observation;
  update public.metric_ingestion_events set observation_id=observation where id=inserted_event;
  return jsonb_build_object('accepted',true,'duplicate',false,'observation_id',observation);
end $$;
revoke all on function public.ingest_metric_observation_v3(uuid,text,text,text,text,numeric,text,timestamptz,date,date,integer,text,text,text,text,text,timestamptz,timestamptz,text,text,text,integer)
  from public,anon,authenticated;
grant execute on function public.ingest_metric_observation_v3(uuid,text,text,text,text,numeric,text,timestamptz,date,date,integer,text,text,text,text,text,timestamptz,timestamptz,text,text,text,integer)
  to service_role;

create function public.generate_metric_baseline_candidate(target_specification_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare spec public.measurement_specifications%rowtype; actor uuid; candidate uuid; eligible_count integer;
declare window_first timestamptz; window_last timestamptz; minimum_value numeric; maximum_value numeric;
declare median_value numeric; p75_value numeric; p90_value numeric; iqr_value numeric; mad_value numeric; mean_value numeric; latest_value numeric;
declare versions text[]; definition_versions integer[]; excluded jsonb;
begin
  select * into spec from public.measurement_specifications where id=target_specification_id and status='active';
  if not found or not private.has_org_role(spec.organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]) then
    raise insufficient_privilege using message='Internal measurement access required';
  end if;
  select id into actor from public.organization_memberships where organization_id=spec.organization_id and user_id=(select auth.uid())
    and status='active' and role in ('delaro_admin','delaro_consultant');
  with eligible as (
    select observation.* from public.metric_observations observation
    where observation.organization_id=spec.organization_id and observation.metric_id=spec.metric_id
      and observation.measurement_status in ('observed','verified') and observation.verification_status<>'rejected'
      and not exists(select 1 from public.metric_observation_exclusions x where x.organization_id=observation.organization_id and x.observation_id=observation.id)
      and ((spec.provenance_policy='strict_production' and observation.measurement_specification_id=spec.id
          and observation.measurement_definition_version=spec.definition_version and observation.observation_classification='representative'
          and observation.provenance_validated)
        or (spec.provenance_policy='legacy_compatible' and observation.observation_classification in ('representative','unclassified')))
  ), median_stat as (
    select percentile_cont(0.5) within group(order by measured_value) value from eligible
  ), deviations as (
    select abs(eligible.measured_value-median_stat.value) deviation from eligible cross join median_stat
  )
  select count(*),min(measured_at),max(measured_at),min(measured_value),max(measured_value),avg(measured_value),
    percentile_cont(0.5) within group(order by measured_value),percentile_cont(0.75) within group(order by measured_value),
    percentile_cont(0.9) within group(order by measured_value),
    percentile_cont(0.75) within group(order by measured_value)-percentile_cont(0.25) within group(order by measured_value),
    (select percentile_cont(0.5) within group(order by deviation) from deviations),
    (array_agg(measured_value order by measured_at desc))[1],
    array_remove(array_agg(distinct workflow_version),null),array_remove(array_agg(distinct measurement_definition_version),null)
  into eligible_count,window_first,window_last,minimum_value,maximum_value,mean_value,median_value,p75_value,p90_value,iqr_value,mad_value,
    latest_value,versions,definition_versions from eligible;
  if eligible_count<spec.minimum_baseline_sample_count then
    raise check_violation using message='Insufficient representative evidence';
  end if;
  if spec.workflow_version_policy='require_consistent' and cardinality(versions)>1 then
    raise check_violation using message='Baseline window crosses workflow versions';
  end if;
  select jsonb_build_object(
    'synthetic_connectivity',count(*) filter(where observation_classification='synthetic_connectivity'),
    'controlled_internal',count(*) filter(where observation_classification='controlled_internal'),
    'unclassified',count(*) filter(where observation_classification='unclassified'),
    'rejected',count(*) filter(where verification_status='rejected'),
    'audited_exclusion',(select count(*) from public.metric_observation_exclusions where organization_id=spec.organization_id and metric_id=spec.metric_id)
  ) into excluded from public.metric_observations where organization_id=spec.organization_id and metric_id=spec.metric_id;
  update public.metric_baseline_candidates set status='more_data_required',review_notes='Superseded by a refreshed candidate'
    where organization_id=spec.organization_id and measurement_specification_id=spec.id and status='pending';
  insert into public.metric_baseline_candidates(organization_id,metric_id,measurement_specification_id,measurement_source_id,
    sample_count,window_start,window_end,statistic_used,candidate_value,minimum,maximum,median,p75,p90,iqr,mad,excluded_counts,
    workflow_versions,measurement_definition_versions,provenance_status,created_by_membership_id)
  values(spec.organization_id,spec.metric_id,spec.id,spec.measurement_source_id,eligible_count,window_first,window_last,spec.baseline_statistic,
    case spec.baseline_statistic when 'mean' then mean_value when 'latest' then latest_value else median_value end,
    minimum_value,maximum_value,median_value,p75_value,p90_value,iqr_value,mad_value,excluded,coalesce(versions,'{}'),
    coalesce(definition_versions,'{}'),case when spec.provenance_policy='strict_production' then 'strict_validated' else 'legacy_compatible' end,actor)
  returning id into candidate;
  return candidate;
end $$;
revoke all on function public.generate_metric_baseline_candidate(uuid) from public,anon;
grant execute on function public.generate_metric_baseline_candidate(uuid) to authenticated;

create function public.review_metric_baseline_candidate(target_candidate_id uuid,review_outcome text,target_evidence_id uuid,review_comment text)
returns uuid language plpgsql security definer set search_path='' as $$
declare candidate public.metric_baseline_candidates%rowtype; spec public.measurement_specifications%rowtype;
declare baseline uuid; prior_baseline uuid; current_eligible_count integer;
begin
  select * into candidate from public.metric_baseline_candidates where id=target_candidate_id for update;
  if not found or not private.has_org_role(candidate.organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]) then
    raise insufficient_privilege using message='Internal measurement review required';
  end if;
  if candidate.status<>'pending' or review_outcome not in ('verified','rejected','more_data_required') then
    raise check_violation using message='Invalid baseline candidate review';
  end if;
  if review_outcome='verified' then
    select * into spec from public.measurement_specifications where id=candidate.measurement_specification_id and status='active';
    if candidate.sample_count<spec.minimum_baseline_sample_count then raise check_violation using message='Insufficient representative evidence'; end if;
    select count(*) into current_eligible_count from public.metric_observations observation
    where observation.organization_id=candidate.organization_id and observation.metric_id=candidate.metric_id
      and observation.measurement_status in ('observed','verified') and observation.verification_status<>'rejected'
      and not exists(select 1 from public.metric_observation_exclusions x where x.organization_id=observation.organization_id and x.observation_id=observation.id)
      and ((spec.provenance_policy='strict_production' and observation.measurement_specification_id=spec.id
          and observation.measurement_definition_version=spec.definition_version and observation.observation_classification='representative'
          and observation.provenance_validated)
        or (spec.provenance_policy='legacy_compatible' and observation.observation_classification in ('representative','unclassified')));
    if current_eligible_count<>candidate.sample_count then
      raise check_violation using message='Baseline candidate is stale; regenerate it from current eligible evidence';
    end if;
    if not exists(select 1 from public.measurement_evidence where id=target_evidence_id and organization_id=candidate.organization_id
      and metric_id=candidate.metric_id and verification_status='verified' and client_visible) then
      raise check_violation using message='Verified published evidence is required';
    end if;
    if spec.measurement_source_id is not null and not exists(select 1 from public.measurement_sources
      where id=spec.measurement_source_id and organization_id=spec.organization_id and status='healthy') then
      raise check_violation using message='Measurement source must be healthy';
    end if;
    select id into prior_baseline from public.metric_baselines where organization_id=candidate.organization_id
      and metric_id=candidate.metric_id and verification_status='verified' order by verified_at desc nulls last limit 1;
    insert into public.metric_baselines(organization_id,metric_id,value,period_start,period_end,source_description,evidence_id,
      verification_status,sample_size,aggregation_method,baseline_candidate_id,measurement_specification_id,
      measurement_definition_version,statistic_used,workflow_versions,supersedes_baseline_id)
    values(candidate.organization_id,candidate.metric_id,candidate.candidate_value,candidate.window_start::date,candidate.window_end::date,
      'Human-reviewed representative workflow observations',target_evidence_id,'submitted',candidate.sample_count,candidate.statistic_used,
      candidate.id,candidate.measurement_specification_id,spec.definition_version,candidate.statistic_used,candidate.workflow_versions,prior_baseline)
    returning id into baseline;
    update public.metric_baselines set verification_status='verified' where id=baseline;
    update public.metric_baseline_candidates set status='verified',review_notes=nullif(trim(review_comment),''),baseline_id=baseline where id=candidate.id;
  else
    update public.metric_baseline_candidates set status=review_outcome,review_notes=nullif(trim(review_comment),'') where id=candidate.id;
  end if;
  return baseline;
end $$;
revoke all on function public.review_metric_baseline_candidate(uuid,text,uuid,text) from public,anon;
grant execute on function public.review_metric_baseline_candidate(uuid,text,uuid,text) to authenticated;

-- Test Email Agent becomes a strict reference implementation without altering
-- any recorded value, timestamp, classification, or source evidence.
insert into public.measurement_specifications(
  organization_id,metric_id,workflow_id,measurement_source_id,spec_key,name,description,measurement_kind,canonical_unit,
  metric_role,measurement_basis,start_boundary_description,completion_boundary_description,expected_sample_size,
  expected_aggregation,provenance_mode,provenance_policy,minimum_baseline_sample_count,baseline_statistic,
  workflow_version_policy,stage5_eligible,definition_version,status,created_by_membership_id
)
select organization.id,metric.id,workflow.id,source.id,'email-processing-duration','Email processing duration',
  'Reference implementation for explicit business-processing duration measurement.','duration',metric.unit,'process_performance',
  'n8n_trigger_to_gmail_draft_audit_complete','Workflow trigger accepted the email-processing execution.',
  'Gmail draft creation and audit logging completed successfully.',1,'individual completed processing duration',
  'explicit_boundaries','strict_production',5,'median','require_consistent',true,1,'active',
  (select membership.id from public.organization_memberships membership where membership.organization_id=organization.id
    and membership.status='active' and membership.role='delaro_admin' order by membership.created_at limit 1)
from public.organizations organization
join public.measurement_metrics metric on metric.organization_id=organization.id and metric.name='Email processing duration'
join public.workflow_metrics link on link.organization_id=organization.id and link.metric_id=metric.id
join public.implementation_workflows workflow on workflow.organization_id=organization.id and workflow.id=link.workflow_id
left join public.measurement_sources source on source.organization_id=organization.id and source.workflow_id=workflow.id
where organization.name='Atlantic Operations Group' and workflow.external_workflow_id='3oa8wXNd6cJSD79V'
on conflict do nothing;

update public.metric_observations observation set
  measurement_specification_id=specification.id,
  measurement_definition_version=specification.definition_version,
  provenance_validated=(observation.observation_classification='representative'
    and observation.processing_started_at is not null and observation.processing_completed_at is not null)
from public.measurement_specifications specification
where specification.organization_id=observation.organization_id and specification.metric_id=observation.metric_id
  and specification.spec_key='email-processing-duration' and specification.status='active'
  and observation.measurement_specification_id is null;

update public.metric_ingestion_credentials credential set measurement_specification_id=specification.id
from public.measurement_specifications specification
where specification.organization_id=credential.organization_id and specification.metric_id=credential.metric_id
  and specification.workflow_id is not distinct from credential.workflow_id and specification.spec_key='email-processing-duration'
  and specification.status='active' and credential.status='active';

comment on table public.measurement_specifications is 'Versioned, declarative measurement semantics. No executable code or client credentials.';
comment on table public.metric_baseline_candidates is 'Descriptive candidate statistics awaiting explicit human review; never a verified baseline by itself.';
comment on table public.metric_observation_exclusions is 'Append-only audit record for explicit observation exclusions. Raw observations remain retained.';
comment on column public.metric_observations.provenance_validated is 'True only when the active specification validation succeeded at ingestion.';
