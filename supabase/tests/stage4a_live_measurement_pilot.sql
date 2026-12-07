-- Live measurement provenance, trust separation, idempotency, and source health.
-- Run with an administrative connection. All fixtures are rolled back.
begin;

insert into auth.users(id,email) values
  ('c4100000-0000-4000-8000-000000000001','live-measurement-admin@example.invalid');
insert into public.organizations(id,name) values
  ('c4110000-0000-4000-8000-000000000001','Live measurement test tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('c4120000-0000-4000-8000-000000000001','c4110000-0000-4000-8000-000000000001','c4100000-0000-4000-8000-000000000001','delaro_admin','active');

set local role authenticated;
select set_config('request.jwt.claim.sub','c4100000-0000-4000-8000-000000000001',true);
select public.register_monitored_workflow(
  'c4110000-0000-4000-8000-000000000001','n8n_cloud','live-measurement.app.n8n.cloud','live-measurement-workflow','Live measurement workflow',
  'https://live-measurement.app.n8n.cloud/workflow/live-measurement-workflow',null,null,null,null,null,true,
  'c4130000-0000-4000-8000-000000000001',repeat('a',64),'execsink','Execution reporter',120
);
insert into public.measurement_metrics(id,organization_id,name,unit,improvement_direction,metric_type,client_visible,auto_publish_observations)
values('c4140000-0000-4000-8000-000000000001','c4110000-0000-4000-8000-000000000001','Email processing duration','seconds','decrease','duration',false,false);
insert into public.workflow_metrics(organization_id,workflow_id,metric_id,relationship)
select 'c4110000-0000-4000-8000-000000000001',id,'c4140000-0000-4000-8000-000000000001','Email processing duration'
from public.implementation_workflows where external_workflow_id='live-measurement-workflow';
select public.rotate_metric_ingestion_credential(
  'c4140000-0000-4000-8000-000000000001',
  (select id from public.implementation_workflows where external_workflow_id='live-measurement-workflow'),
  'c4150000-0000-4000-8000-000000000001',repeat('b',64),'metrics1','Metric reporter',60
);
reset role;

update public.measurement_sources set status='stale',last_successful_at=null,last_record_at=null
where organization_id='c4110000-0000-4000-8000-000000000001';

do $$
declare result jsonb;
begin
  result := public.ingest_metric_observation_v2(
    'c4150000-0000-4000-8000-000000000001',repeat('b',64),'synthetic-1',1,'seconds',clock_timestamp(),
    null,null,1,'synthetic connectivity check','Test Email Agent Stage 4A connectivity check',
    'n8n_metric_reporter',repeat('c',64),'synthetic_connectivity',null,null,null,null,null
  );
  if result->>'duplicate'<>'false' then raise exception 'Synthetic observation was not accepted'; end if;
  if exists(select 1 from public.measurement_sources where organization_id='c4110000-0000-4000-8000-000000000001' and status<>'stale') then
    raise exception 'Synthetic observation incorrectly refreshed the source';
  end if;
end $$;

do $$
declare completed timestamptz := clock_timestamp()-interval '1 minute';
declare started timestamptz := completed-interval '12.5 seconds';
declare first_result jsonb;
declare duplicate_result jsonb;
begin
  first_result := public.ingest_metric_observation_v2(
    'c4150000-0000-4000-8000-000000000001',repeat('b',64),'exec-real-1-email-processing-duration',12.5,'seconds',completed,
    null,null,1,'individual completed processing duration','n8n execution exec-real-1',
    'n8n_metric_reporter',repeat('d',64),'representative',started,completed,
    'n8n_trigger_to_gmail_draft_audit_complete','test-version-1','exec-real-1'
  );
  duplicate_result := public.ingest_metric_observation_v2(
    'c4150000-0000-4000-8000-000000000001',repeat('b',64),'exec-real-1-email-processing-duration',12.5,'seconds',completed,
    null,null,1,'individual completed processing duration','n8n execution exec-real-1',
    'n8n_metric_reporter',repeat('e',64),'representative',started,completed,
    'n8n_trigger_to_gmail_draft_audit_complete','test-version-1','exec-real-1'
  );
  if first_result->>'duplicate'<>'false' or duplicate_result->>'duplicate'<>'true' then
    raise exception 'Business-duration idempotency failed';
  end if;
  if (select count(*) from public.metric_observations where external_event_id='exec-real-1-email-processing-duration')<>1 then
    raise exception 'Duplicate representative observation was stored';
  end if;
  if not exists(select 1 from public.metric_observations
    where external_event_id='exec-real-1-email-processing-duration'
      and observation_classification='representative'
      and workflow_execution_id='exec-real-1'
      and processing_completed_at-processing_started_at=interval '12.5 seconds') then
    raise exception 'Representative provenance was not stored';
  end if;
  if not exists(select 1 from public.measurement_sources
    where organization_id='c4110000-0000-4000-8000-000000000001' and status='healthy') then
    raise exception 'Representative observation did not refresh the source';
  end if;
end $$;

do $$
declare completed timestamptz := clock_timestamp()-interval '1 minute';
begin
  begin
    perform public.ingest_metric_observation_v2(
      'c4150000-0000-4000-8000-000000000001',repeat('b',64),'invalid-time-email-processing-duration',5,'seconds',completed,
      null,null,1,'individual completed processing duration','n8n execution invalid-time',
      'n8n_metric_reporter',repeat('f',64),'representative',completed+interval '1 second',completed,
      'n8n_trigger_to_gmail_draft_audit_complete','test-version-1','invalid-time'
    );
    raise exception 'Invalid timestamps were accepted';
  exception when data_exception or check_violation then null;
  end;
end $$;

do $$
begin
  begin
    update public.metric_observations set verification_status='verified'
    where external_event_id='synthetic-1';
    raise exception 'Synthetic observation was verified';
  exception when raise_exception then
    if sqlerrm not like '%Synthetic or controlled observations%' then raise; end if;
  end;
end $$;

rollback;
select 'Live measurement provenance, synthetic exclusion, idempotency, timestamp validation, source freshness, and verification guard assertions passed (fixtures rolled back)' as result;
