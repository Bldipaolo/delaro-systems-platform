-- Live measurement pilot: preserve transport checks while making real business
-- observations independently identifiable, reviewable, and safe for analysis.

alter table public.metric_observations
  add column observation_classification text not null default 'unclassified'
    check (observation_classification in ('unclassified','representative','controlled_internal','synthetic_connectivity')),
  add column processing_started_at timestamptz,
  add column processing_completed_at timestamptz,
  add column duration_basis text check (duration_basis is null or length(duration_basis) between 1 and 180),
  add column workflow_version text check (workflow_version is null or length(workflow_version) between 1 and 120),
  add column workflow_execution_id text check (workflow_execution_id is null or length(workflow_execution_id) between 1 and 180),
  add constraint metric_observations_processing_boundary_check check (
    (processing_started_at is null and processing_completed_at is null and duration_basis is null and workflow_execution_id is null)
    or (
      processing_started_at is not null and processing_completed_at is not null
      and processing_completed_at >= processing_started_at
      and processing_completed_at <= processing_started_at + interval '6 hours'
      and duration_basis is not null and workflow_execution_id is not null
    )
  ),
  add constraint metric_observations_classification_boundary_check check (
    observation_classification not in ('representative','controlled_internal')
    or (processing_started_at is not null and processing_completed_at is not null)
  );

create index metric_observations_classification_idx
  on public.metric_observations (organization_id,metric_id,observation_classification,measured_at desc);

-- These records remain intact as connectivity evidence; only their explicit
-- classification changes. Generated IDs are deliberately not embedded here.
update public.metric_observations observation
set observation_classification='synthetic_connectivity'
from public.measurement_metrics metric, public.organizations organization
where observation.organization_id=organization.id
  and observation.metric_id=metric.id
  and metric.organization_id=organization.id
  and organization.name='Atlantic Operations Group'
  and metric.name='Email processing duration'
  and observation.aggregation_method='synthetic connectivity check'
  and observation.source_reference='Test Email Agent Stage 4A connectivity check';

update public.measurement_source_mappings mapping
set name='Email processing duration'
from public.measurement_sources source, public.measurement_metrics metric, public.organizations organization
where mapping.organization_id=organization.id
  and mapping.source_id=source.id and source.organization_id=organization.id
  and mapping.metric_id=metric.id and metric.organization_id=organization.id
  and organization.name='Atlantic Operations Group'
  and source.name='Test Email Agent'
  and metric.name='Email processing duration'
  and mapping.status='active';

create function public.ingest_metric_observation_v2(
  target_credential_id uuid,
  supplied_secret_hash text,
  external_event_key text,
  reported_value numeric,
  reported_unit text,
  reported_measured_at timestamptz,
  reported_period_start date,
  reported_period_end date,
  reported_sample_size integer,
  reported_aggregation_method text,
  reported_source_reference text,
  reported_source text,
  reported_payload_digest text,
  reported_observation_classification text,
  reported_processing_started_at timestamptz,
  reported_processing_completed_at timestamptz,
  reported_duration_basis text,
  reported_workflow_version text,
  reported_workflow_execution_id text
) returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  credential public.metric_ingestion_credentials%rowtype;
  metric public.measurement_metrics%rowtype;
  inserted_event uuid;
  observation uuid;
  current_window timestamptz := date_trunc('minute',clock_timestamp());
  window_count integer;
  boundary_seconds numeric;
begin
  select * into credential from public.metric_ingestion_credentials stored
    where stored.id=target_credential_id and stored.secret_hash=supplied_secret_hash and stored.status='active'
      and (stored.expires_at is null or stored.expires_at > clock_timestamp());
  if not found then raise insufficient_privilege using message='Invalid integration credential'; end if;

  select * into metric from public.measurement_metrics stored
    where stored.organization_id=credential.organization_id and stored.id=credential.metric_id and stored.status='active';
  if not found then raise insufficient_privilege using message='Metric is not active'; end if;

  if length(external_event_key) not between 1 and 180 or reported_value is null
    or reported_unit is distinct from metric.unit
    or reported_measured_at > clock_timestamp()+interval '5 minutes'
    or reported_measured_at < clock_timestamp()-interval '365 days'
    or (reported_period_end is not null and reported_period_start is not null and reported_period_end < reported_period_start)
    or (reported_sample_size is not null and reported_sample_size <= 0)
    or length(coalesce(reported_aggregation_method,'')) > 160
    or length(coalesce(reported_source_reference,'')) > 500
    or length(coalesce(reported_duration_basis,'')) > 180
    or length(coalesce(reported_workflow_version,'')) > 120
    or length(coalesce(reported_workflow_execution_id,'')) > 180
    or reported_source not in ('n8n_metric_reporter','api_metric_reporter')
    or reported_observation_classification not in ('unclassified','representative','controlled_internal','synthetic_connectivity')
    or reported_payload_digest !~ '^[0-9a-f]{64}$' then
    raise data_exception using message='Invalid metric observation';
  end if;

  if reported_observation_classification in ('representative','controlled_internal') then
    if reported_source <> 'n8n_metric_reporter'
      or reported_unit <> 'seconds'
      or reported_aggregation_method <> 'individual completed processing duration'
      or reported_sample_size is distinct from 1
      or reported_processing_started_at is null or reported_processing_completed_at is null
      or reported_processing_completed_at < reported_processing_started_at
      or reported_processing_completed_at > reported_processing_started_at + interval '6 hours'
      or reported_duration_basis is null or reported_workflow_execution_id is null
      or external_event_key <> reported_workflow_execution_id || '-email-processing-duration' then
      raise data_exception using message='Invalid business-duration provenance';
    end if;
    boundary_seconds := extract(epoch from (reported_processing_completed_at-reported_processing_started_at));
    if reported_value <= 0 or abs(reported_value-boundary_seconds) > greatest(0.25,boundary_seconds*0.001)
      or abs(extract(epoch from (reported_measured_at-reported_processing_completed_at))) > 5 then
      raise data_exception using message='Reported duration does not match its boundaries';
    end if;
  elsif reported_processing_started_at is not null or reported_processing_completed_at is not null
    or reported_duration_basis is not null or reported_workflow_version is not null
    or reported_workflow_execution_id is not null then
    raise data_exception using message='Non-business observations cannot claim business-duration provenance';
  end if;

  if reported_observation_classification='synthetic_connectivity'
    and (reported_aggregation_method <> 'synthetic connectivity check'
      or reported_source_reference <> 'Test Email Agent Stage 4A connectivity check') then
    raise data_exception using message='Synthetic classification requires explicit connectivity provenance';
  end if;

  update public.metric_ingestion_credentials set last_used_at=clock_timestamp() where id=credential.id;
  insert into public.metric_ingestion_rate_windows(credential_id,organization_id,window_started_at,request_count)
    values(credential.id,credential.organization_id,current_window,1)
    on conflict(credential_id,window_started_at) do update set request_count=public.metric_ingestion_rate_windows.request_count+1
      where public.metric_ingestion_rate_windows.request_count < credential.rate_limit_per_minute
    returning request_count into window_count;
  if window_count is null then raise program_limit_exceeded using message='Metric event rate limit exceeded'; end if;

  insert into public.metric_ingestion_events(organization_id,metric_id,workflow_id,credential_id,external_event_id,source,payload_digest)
    values(credential.organization_id,credential.metric_id,credential.workflow_id,credential.id,external_event_key,reported_source,reported_payload_digest)
    on conflict(organization_id,metric_id,external_event_id) do nothing returning id into inserted_event;
  if inserted_event is null then
    select id into observation from public.metric_observations
      where organization_id=credential.organization_id and metric_id=credential.metric_id and external_event_id=external_event_key;
    return jsonb_build_object('accepted',true,'duplicate',true,'observation_id',observation);
  end if;

  insert into public.metric_observations(
    organization_id,metric_id,measured_value,measured_at,period_start,period_end,
    source_description,source_reference,sample_size,aggregation_method,ingestion_method,measurement_status,external_event_id,
    client_visible,verification_status,observation_classification,processing_started_at,processing_completed_at,
    duration_basis,workflow_version,workflow_execution_id
  ) values (
    credential.organization_id,credential.metric_id,reported_value,reported_measured_at,reported_period_start,reported_period_end,
    'Authenticated workflow observation',nullif(trim(reported_source_reference),''),reported_sample_size,
    nullif(trim(reported_aggregation_method),''),case when reported_source='n8n_metric_reporter' then 'n8n' else 'api' end,
    'observed',external_event_key,
    metric.auto_publish_observations and reported_observation_classification='representative','submitted',
    reported_observation_classification,reported_processing_started_at,reported_processing_completed_at,
    nullif(trim(reported_duration_basis),''),nullif(trim(reported_workflow_version),''),
    nullif(trim(reported_workflow_execution_id),'')
  ) returning id into observation;
  update public.metric_ingestion_events set observation_id=observation where id=inserted_event;
  return jsonb_build_object('accepted',true,'duplicate',false,'observation_id',observation);
end $$;

revoke all on function public.ingest_metric_observation_v2(uuid,text,text,numeric,text,timestamptz,date,date,integer,text,text,text,text,text,timestamptz,timestamptz,text,text,text)
  from public,anon,authenticated;
grant execute on function public.ingest_metric_observation_v2(uuid,text,text,numeric,text,timestamptz,date,date,integer,text,text,text,text,text,timestamptz,timestamptz,text,text,text)
  to service_role;

create or replace function private.pilot_guard_measurement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare source_ok boolean;
begin
  if tg_op in ('UPDATE','DELETE') and old.verification_status = 'verified' then
    raise exception 'Verified measurement is immutable';
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if tg_op = 'INSERT' and new.verification_status = 'verified' then
    raise exception 'Submit measurement before review';
  end if;
  if tg_op = 'UPDATE' and (new.organization_id,new.metric_id) is distinct from
    (old.organization_id,old.metric_id) then
    raise exception 'Measurement ownership is immutable';
  end if;
  if tg_table_name='metric_observations' and tg_op='UPDATE' then
    if (new.observation_classification,new.processing_started_at,new.processing_completed_at,new.duration_basis,new.workflow_version,new.workflow_execution_id)
      is distinct from
      (old.observation_classification,old.processing_started_at,old.processing_completed_at,old.duration_basis,old.workflow_version,old.workflow_execution_id) then
      raise exception 'Observation provenance is immutable';
    end if;
  end if;
  if new.verification_status = 'verified' then
    if tg_table_name='metric_observations'
      and new.observation_classification in ('synthetic_connectivity','controlled_internal') then
      raise exception 'Synthetic or controlled observations cannot be verified';
    end if;
    select exists(select 1 from public.measurement_evidence e
      where e.organization_id = new.organization_id and e.metric_id = new.metric_id
        and e.id = new.evidence_id and e.verification_status = 'verified'
        and e.client_visible) into source_ok;
    if not source_ok then raise exception 'Verified measurement requires verified published evidence'; end if;
    if new.period_end > current_date then raise exception 'Future measurement period cannot be verified'; end if;
    if tg_table_name='metric_observations' and new.measured_at > now() then
      raise exception 'Future observation cannot be verified';
    end if;
    new.verified_by_membership_id := private.pilot_internal_reviewer(new.organization_id);
    new.verified_at := now();
  else
    new.verified_by_membership_id := null;
    new.verified_at := null;
  end if;
  return new;
end $$;

create or replace function private.stage4c_note_observation_health()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.measurement_source_id is not null
    and new.measurement_status in ('observed','verified')
    and new.observation_classification in ('unclassified','representative') then
    update public.measurement_sources source set
      status='healthy',last_successful_at=clock_timestamp(),
      last_record_at=greatest(coalesce(source.last_record_at,new.measured_at),new.measured_at),
      consecutive_failures=0,health_summary='Latest representative measurement received',health_checked_at=clock_timestamp()
    where source.organization_id=new.organization_id and source.id=new.measurement_source_id
      and source.status <> 'disabled';
  end if;
  return new;
end $$;

comment on column public.metric_observations.observation_classification is
  'Separates representative business activity from controlled tests and synthetic transport checks.';
comment on column public.metric_observations.duration_basis is
  'Stable description of the explicit start and completion boundaries used to calculate a duration.';
