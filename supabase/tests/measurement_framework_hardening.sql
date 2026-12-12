-- Reusable specifications, strict eligibility, multi-metric identity, baseline
-- review, immutable evidence, and client/internal separation. Fixtures roll back.
begin;

insert into auth.users(id,email) values
  ('d4100000-0000-4000-8000-000000000001','measurement-admin@example.invalid'),
  ('d4100000-0000-4000-8000-000000000002','measurement-client@example.invalid'),
  ('d4100000-0000-4000-8000-000000000003','measurement-suspended@example.invalid');
insert into public.organizations(id,name) values
  ('d4110000-0000-4000-8000-000000000001','Measurement framework tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('d4120000-0000-4000-8000-000000000001','d4110000-0000-4000-8000-000000000001','d4100000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('d4120000-0000-4000-8000-000000000002','d4110000-0000-4000-8000-000000000001','d4100000-0000-4000-8000-000000000002','client_admin','active'),
  ('d4120000-0000-4000-8000-000000000003','d4110000-0000-4000-8000-000000000001','d4100000-0000-4000-8000-000000000003','delaro_consultant','suspended');

set local role authenticated;
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000001',true);
select public.register_monitored_workflow(
  'd4110000-0000-4000-8000-000000000001','n8n_cloud','measurement.app.n8n.cloud','measurement-workflow','Measurement workflow',
  'https://measurement.app.n8n.cloud/workflow/measurement-workflow',null,null,null,null,null,true,
  'd4130000-0000-4000-8000-000000000001',repeat('a',64),'execsink','Execution reporter',120
);
insert into public.measurement_metrics(id,organization_id,name,unit,improvement_direction,metric_type,client_visible,auto_publish_observations)
values
  ('d4140000-0000-4000-8000-000000000001','d4110000-0000-4000-8000-000000000001','Processing duration','seconds','decrease','duration',false,false),
  ('d4140000-0000-4000-8000-000000000002','d4110000-0000-4000-8000-000000000001','Manual touches','count','decrease','count',false,false);
insert into public.workflow_metrics(organization_id,workflow_id,metric_id,relationship)
select 'd4110000-0000-4000-8000-000000000001',workflow.id,metric.id,'Acceptance metric'
from public.implementation_workflows workflow
cross join public.measurement_metrics metric
where workflow.external_workflow_id='measurement-workflow' and metric.organization_id='d4110000-0000-4000-8000-000000000001';

insert into public.measurement_specifications(
  id,organization_id,metric_id,workflow_id,spec_key,name,measurement_kind,canonical_unit,metric_role,measurement_basis,
  start_boundary_description,completion_boundary_description,expected_sample_size,expected_aggregation,provenance_mode,
  provenance_policy,minimum_baseline_sample_count,baseline_statistic,workflow_version_policy,definition_version,status
) values
  ('d4160000-0000-4000-8000-000000000001','d4110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000001',
    (select id from public.implementation_workflows where external_workflow_id='measurement-workflow'),
    'processing-duration','Processing duration','duration','seconds','process_performance','accepted_to_completed',
    'Execution accepted','Business processing completed',1,'individual completed execution','explicit_boundaries','strict_production',2,'median','require_consistent',1,'active'),
  ('d4160000-0000-4000-8000-000000000002','d4110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000002',
    (select id from public.implementation_workflows where external_workflow_id='measurement-workflow'),
    'manual-touch-count','Manual touches','count','count','workflow_performance','manual_touch_count',null,null,1,
    'individual completed execution','reported_value','strict_production',2,'median','warn_on_change',1,'active');

select public.rotate_metric_ingestion_credential_v2(
  'd4140000-0000-4000-8000-000000000001',(select id from public.implementation_workflows where external_workflow_id='measurement-workflow'),
  'd4160000-0000-4000-8000-000000000001','d4150000-0000-4000-8000-000000000001',repeat('b',64),'metrdur1','Duration reporter',60
);
select public.rotate_metric_ingestion_credential_v2(
  'd4140000-0000-4000-8000-000000000002',(select id from public.implementation_workflows where external_workflow_id='measurement-workflow'),
  'd4160000-0000-4000-8000-000000000002','d4150000-0000-4000-8000-000000000002',repeat('c',64),'metrtch1','Count reporter',60
);
reset role;

do $$
declare completed timestamptz:=clock_timestamp()-interval '5 minutes'; started timestamptz:=completed-interval '10 seconds'; result jsonb;
begin
  result:=public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
    'run-1-processing-duration','duration',10,'seconds',completed,null,null,1,'individual completed execution','n8n run-1',
    'n8n_metric_reporter',repeat('d',64),'representative',started,completed,'accepted_to_completed','workflow-v1','run-1',1);
  if result->>'duplicate'<>'false' then raise exception 'First strict duration was not accepted'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000001',true);
do $$ begin if exists(select 1 from public.consultant_action_center('d4110000-0000-4000-8000-000000000001') where kind='baseline') then raise exception 'Premature baseline action'; end if; end $$;
do $$ begin
  begin
    perform public.generate_metric_baseline_candidate('d4160000-0000-4000-8000-000000000001');
    raise exception 'One sample created a baseline candidate';
  exception when check_violation then null;
  end;
end $$;
reset role;

do $$
declare completed timestamptz:=clock_timestamp()-interval '3 minutes'; started timestamptz:=completed-interval '14 seconds'; first_result jsonb; duplicate_result jsonb; count_result jsonb;
begin
  first_result:=public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
    'run-2-processing-duration','duration',14,'seconds',completed,null,null,1,'individual completed execution','n8n run-2',
    'n8n_metric_reporter',repeat('e',64),'representative',started,completed,'accepted_to_completed','workflow-v1','run-2',1);
  duplicate_result:=public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
    'run-2-processing-duration','duration',14,'seconds',completed,null,null,1,'individual completed execution','n8n run-2',
    'n8n_metric_reporter',repeat('f',64),'representative',started,completed,'accepted_to_completed','workflow-v1','run-2',1);
  count_result:=public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000002',repeat('c',64),'manual-touch-count',
    'run-2-manual-touch-count','count',2,'count',completed,null,null,1,'individual completed execution','n8n run-2',
    'n8n_metric_reporter',repeat('1',64),'representative',null,null,null,'workflow-v1','run-2',1);
  if first_result->>'duplicate'<>'false' or duplicate_result->>'duplicate'<>'true' or count_result->>'duplicate'<>'false' then
    raise exception 'Generic event identity or multi-metric idempotency failed';
  end if;
  if (select count(*) from public.metric_observations where workflow_execution_id='run-2')<>2 then
    raise exception 'One execution did not retain two distinct metrics';
  end if;
end $$;

do $$
declare completed timestamptz:=clock_timestamp()-interval '2 minutes'; started timestamptz:=completed-interval '9 seconds'; candidate_id uuid;
begin
  perform public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
    'run-unclassified-processing-duration','duration',9,'seconds',completed,null,null,1,'individual completed execution','n8n unclassified',
    'n8n_metric_reporter',repeat('2',64),'unclassified',started,completed,'accepted_to_completed','workflow-v1','run-unclassified',1);
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000001',true);
do $$ begin if not exists(select 1 from public.consultant_action_center('d4110000-0000-4000-8000-000000000001') where kind='baseline' and subject='Measurement workflow') then raise exception 'Missing ready baseline'; end if; end $$;
do $$ begin if exists(select 1 from public.consultant_action_center('d4110000-0000-4000-8000-000000000001') where kind='comparison') then raise exception 'Unsupported comparison'; end if; end $$;
do $$ begin if not exists(select 1 from public.consultant_action_center('d4110000-0000-4000-8000-000000000001') where kind='workflow' and reason like '%Business purpose not documented%') then raise exception 'Missing setup context'; end if; end $$;
do $$
declare candidate_id uuid;
begin
  candidate_id:=public.generate_metric_baseline_candidate('d4160000-0000-4000-8000-000000000001');
  if (select sample_count from public.metric_baseline_candidates where id=candidate_id)<>2 then
    raise exception 'Strict candidate included an unclassified observation';
  end if;
  if exists(select 1 from public.metric_baselines where organization_id='d4110000-0000-4000-8000-000000000001') then
    raise exception 'Candidate automatically created a baseline';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000001',true);
insert into public.measurement_evidence(id,organization_id,metric_id,source_type,source_reference,description,verification_status,client_visible)
values('d4170000-0000-4000-8000-000000000001','d4110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000001',
  'audit','Authenticated n8n execution history','Reconciled workflow execution boundaries','submitted',true);
update public.measurement_evidence set verification_status='verified' where id='d4170000-0000-4000-8000-000000000001';

do $$
declare candidate_id uuid; baseline_id uuid;
begin
  select id into candidate_id from public.metric_baseline_candidates where measurement_specification_id='d4160000-0000-4000-8000-000000000001' and status='pending';
  baseline_id:=public.review_metric_baseline_candidate(candidate_id,'verified','d4170000-0000-4000-8000-000000000001','Two reconciled representative executions; stable workflow and definition versions.');
  if not exists(select 1 from public.metric_baselines where id=baseline_id and verification_status='verified' and sample_size=2 and value=12) then
    raise exception 'Human-reviewed median baseline was not verified';
  end if;
  begin
    update public.metric_baselines set value=99 where id=baseline_id;
    raise exception 'Verified baseline was mutable';
  exception when raise_exception then
    if sqlerrm not like '%Verified measurement is immutable%' then raise; end if;
  end;
end $$;

do $$
begin
  begin
    update public.metric_observations set verification_status='verified',evidence_id='d4170000-0000-4000-8000-000000000001'
    where external_event_id='run-unclassified-processing-duration';
    raise exception 'Unclassified strict observation was verified';
  exception when raise_exception then
    if sqlerrm not like '%Strict measurements require validated representative provenance%' then raise; end if;
  end;
end $$;

select set_config('test.story_workflow',(select id::text from public.implementation_workflows where external_workflow_id='measurement-workflow'),true);
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000002',true);
do $$ begin begin perform public.consultant_action_center('d4110000-0000-4000-8000-000000000001'); raise exception 'Unauthorized portfolio access'; exception when insufficient_privilege then null; end; end $$;
do $story$ begin
  if public.published_workflow_performance('d4110000-0000-4000-8000-000000000001',current_setting('test.story_workflow')::uuid,'d4140000-0000-4000-8000-000000000001') is not null then
    raise exception 'Internal metric was visible to client role';
  end if;
end $story$;
do $$ begin
  if exists(select 1 from public.command_measurements) then raise exception 'Client accessed internal command measurements'; end if;
  if (select count(*) from public.measurement_specifications)<>0 or (select count(*) from public.metric_baseline_candidates)<>0 then
    raise exception 'Client role accessed internal measurement governance records';
  end if;
end $$;
select set_config('request.jwt.claim.sub','d4100000-0000-4000-8000-000000000003',true);
do $$ begin begin perform public.consultant_action_center('d4110000-0000-4000-8000-000000000001'); raise exception 'Unauthorized portfolio access'; exception when insufficient_privilege then null; end; end $$;
do $$ begin
  if exists(select 1 from public.command_measurements) then raise exception 'Suspended user accessed internal command measurements'; end if;
  if (select count(*) from public.measurement_specifications)<>0 then raise exception 'Suspended user accessed specifications'; end if;
end $$;

rollback;
select 'Reusable measurement specification, strict eligibility, multi-metric identity, candidate review, immutable baseline, and RLS assertions passed (fixtures rolled back)' as result;
