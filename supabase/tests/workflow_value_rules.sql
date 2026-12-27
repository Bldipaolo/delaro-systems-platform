-- Run with an administrative connection. All fixtures are rolled back.
begin;

insert into auth.users (id,email) values
  ('c6500000-0000-4000-8000-000000000001','valuefixture-internal-a@example.invalid'),
  ('c6500000-0000-4000-8000-000000000002','valuefixture-client-a@example.invalid'),
  ('c6500000-0000-4000-8000-000000000003','valuefixture-internal-b@example.invalid'),
  ('c6500000-0000-4000-8000-000000000004','valuefixture-client-b@example.invalid');
insert into public.organizations (id,name) values
  ('c6510000-0000-4000-8000-000000000001','Rate test tenant A'),
  ('c6510000-0000-4000-8000-000000000002','Rate test tenant B');
insert into public.organization_memberships (id,organization_id,user_id,role,status) values
  ('c6520000-0000-4000-8000-000000000001','c6510000-0000-4000-8000-000000000001','c6500000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('c6520000-0000-4000-8000-000000000002','c6510000-0000-4000-8000-000000000001','c6500000-0000-4000-8000-000000000002','client_admin','active'),
  ('c6520000-0000-4000-8000-000000000003','c6510000-0000-4000-8000-000000000002','c6500000-0000-4000-8000-000000000003','delaro_admin','active'),
  ('c6520000-0000-4000-8000-000000000004','c6510000-0000-4000-8000-000000000002','c6500000-0000-4000-8000-000000000004','client_admin','active');

create temporary table valuefixture_ids (workflow_id uuid primary key);
grant select,insert on valuefixture_ids to authenticated;

set local role authenticated;
select set_config('request.jwt.claim.sub','c6500000-0000-4000-8000-000000000001',true);
insert into valuefixture_ids
select public.register_monitored_workflow(
  'c6510000-0000-4000-8000-000000000001','n8n_cloud','valuefixture.app.n8n.cloud',
  'standalone-valuefixture','Standalone Rate test workflow',
  'https://valuefixture.app.n8n.cloud/workflow/standalone-valuefixture',null,
  null,null,null,null,true,
  'c6570000-0000-4000-8000-000000000001',repeat('a',64),'testhint',
  'Rate test reporter',120
);

reset role;
insert into public.workflow_executions(organization_id,workflow_id,external_execution_id,status,monitoring_source,first_event_at,last_event_at)
select 'c6510000-0000-4000-8000-000000000001',workflow_id,'synthetic-'||i,
 case when i=1 then 'failed' else 'successful' end,'n8n_workflow_reporter',now()-i*interval '1 day',now()-i*interval '1 day'
from valuefixture_ids cross join generate_series(1,3) i;
create temporary table value_test_context on commit drop as
select w.id flow,w.organization_id org,
  (select count(distinct e.external_execution_id) from public.workflow_executions e where e.organization_id=w.organization_id and e.workflow_id=w.id) expected,
  (select count(*) from public.workflow_executions e where e.organization_id=w.organization_id and e.workflow_id=w.id and e.status='failed') failures,
  (select user_id from public.organization_memberships where organization_id=w.organization_id and role='delaro_admin' and status='active' limit 1) staff,
  (select user_id from public.organization_memberships where organization_id=w.organization_id and role='client_admin' and status='active' limit 1) customer,
  (select user_id from public.organization_memberships m where status='active' and not exists(select from public.organization_memberships n where n.user_id=m.user_id and n.organization_id=w.organization_id) limit 1) outsider
from public.implementation_workflows w
where w.id=(select workflow_id from valuefixture_ids) and w.client_visible and w.environment='production' and w.operational_status<>'retired'
and exists(select from public.organization_memberships where organization_id=w.organization_id and role='client_admin' and status='active')
and not exists(select from public.workflow_value_rules r where r.workflow_id=w.id)
and exists(select from public.workflow_executions e where e.workflow_id=w.id and e.status='failed')
limit 1;
grant select on value_test_context to authenticated;
set local role authenticated;
do $$
declare t record; result jsonb; units int;
begin
  select * into strict t from value_test_context;
  assert t.expected=3 and t.failures=1;
  assert t.staff is not null and t.customer is not null and t.outsider is not null;
  perform set_config('request.jwt.claim.sub',t.staff::text,true);
  assert (public.workflow_value_summary(t.org,t.flow)->>'runs')::int=t.expected;
  insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high)
    values(t.org,t.flow,'draft','unit','minutes',5,10);
  result:=public.workflow_value_summary(t.org,t.flow);
  units:=(result#>>'{rules,0,count}')::int;
  assert t.failures>0 and units=t.expected and (result->>'listed')::boolean;
  perform set_config('request.jwt.claim.sub',t.customer::text,true);
  assert not exists(select from public.workflow_value_rules where workflow_id=t.flow);
  assert public.workflow_value_summary(t.org,t.flow)->'rules'='[]'::jsonb;
  assert not exists(select from jsonb_array_elements(public.workflow_value_summary(t.org)->'rules') v where v->>'workflow'=t.flow::text);
  begin
    insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high) values(t.org,t.flow,'published','unit','usd',1,2);
    raise exception 'Client published without authorization';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',t.staff::text,true);
  insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high,manual_count)
    values(t.org,t.flow,'published','unit','minutes',5,10,9999999);
  update public.workflow_value_rules set high=20 where workflow_id=t.flow and stage='draft';
  perform set_config('request.jwt.claim.sub',t.customer::text,true);
  select v into strict result from jsonb_array_elements(public.live_workspace_analytics(t.org,false)->'rates') v where v->>'workflow'=t.flow::text;
  assert (result->>'count')::int=units and result->>'high'='10' and not (result ? 'metric');
  assert (select sum((d->>'failed')::int) from jsonb_array_elements(result->'days') d)=t.failures;
  assert (select sum((d->>'units')::int) from jsonb_array_elements(result->'days') d)=units;
  assert not exists(select from jsonb_array_elements(result->'days') d where
    (d - 'day' - 'units' - 'failed') <> '{}'::jsonb or (d->>'units')::int<1);
  assert jsonb_array_length(result->'days')=(select count(distinct d->>'day') from jsonb_array_elements(result->'days') d);
  delete from public.workflow_value_rules where workflow_id=t.flow;
  assert not found;
  perform set_config('request.jwt.claim.sub',t.outsider::text,true);
  assert public.workflow_value_summary(t.org)->'rules'='[]'::jsonb;
  assert not exists(select from public.workflow_value_rules where workflow_id=t.flow);
  perform set_config('request.jwt.claim.sub',t.staff::text,true);
  delete from public.workflow_value_rules where workflow_id=t.flow and stage='published';
  assert not exists(select from jsonb_array_elements(public.workflow_value_summary(t.org)->'rules') v where v->>'workflow'=t.flow::text);
end $$;
select 'distinct runs including failures, ignored manual count, draft, activation, client write denial, withdrawal and tenant checks passed' as result;
rollback;
