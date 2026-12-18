begin;
-- Run in a disposable transaction with a production workflow, an internal admin, a client admin and a non-member.
create temporary table value_test_context on commit drop as
select w.id flow,w.organization_id org,s.metric_id metric,s.definition_version version,
  (select user_id from public.organization_memberships where organization_id=w.organization_id and role='delaro_admin' and status='active' limit 1) staff,
  (select user_id from public.organization_memberships where organization_id=w.organization_id and role='client_admin' and status='active' limit 1) customer,
  (select user_id from public.organization_memberships m where status='active' and not exists(select from public.organization_memberships n where n.user_id=m.user_id and n.organization_id=w.organization_id) limit 1) outsider
from public.implementation_workflows w join public.measurement_specifications s on s.workflow_id=w.id and s.organization_id=w.organization_id
where w.client_visible and w.environment='production' and s.status='active' and s.provenance_policy='strict_production'
and exists(select from public.organization_memberships where organization_id=w.organization_id and role='client_admin' and status='active')
and exists(select from public.metric_observations o where o.measurement_specification_id=s.id and o.observation_classification='representative')
limit 1;
grant select on value_test_context to authenticated;
set local role authenticated;
do $$
declare t record; result jsonb; units int;
begin
  select * into strict t from value_test_context;
  assert t.staff is not null and t.customer is not null and t.outsider is not null;
  perform set_config('request.jwt.claim.sub',t.staff::text,true);
  delete from public.workflow_value_rules where workflow_id=t.flow;
  insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high,metric_id,definition_version)
    values(t.org,t.flow,'draft','unit','minutes',5,10,t.metric,t.version);
  result:=public.workflow_value_summary(t.org,t.flow);
  units:=(result#>>'{rules,0,count}')::int;
  assert units>0 and (result->>'listed')::boolean;
  perform set_config('request.jwt.claim.sub',t.customer::text,true);
  assert not exists(select from public.workflow_value_rules where workflow_id=t.flow);
  assert public.workflow_value_summary(t.org,t.flow)->'rules'='[]'::jsonb;
  assert not exists(select from jsonb_array_elements(public.workflow_value_summary(t.org)->'rules') v where v->>'workflow'=t.flow::text);
  begin
    insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high) values(t.org,t.flow,'published','unit','usd',1,2);
    raise exception 'Client published without authorization';
  exception when insufficient_privilege then null; end;
  perform set_config('request.jwt.claim.sub',t.staff::text,true);
  insert into public.workflow_value_rules(organization_id,workflow_id,stage,unit_name,kind,low,high,metric_id,definition_version)
    values(t.org,t.flow,'published','unit','minutes',5,10,t.metric,t.version);
  update public.workflow_value_rules set high=20 where workflow_id=t.flow and stage='draft';
  perform set_config('request.jwt.claim.sub',t.customer::text,true);
  select v into strict result from jsonb_array_elements(public.workflow_value_summary(t.org)->'rules') v where v->>'workflow'=t.flow::text;
  assert (result->>'count')::int=units and result->>'high'='10' and not (result ? 'metric');
  assert (select sum((d->>'units')::int) from jsonb_array_elements(result->'days') d)=units;
  assert not exists(select from jsonb_array_elements(result->'days') d where
    (d - 'day' - 'units') <> '{}'::jsonb or (d->>'units')::int<1);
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
select 'draft, publication, client write denial, withdrawal and tenant checks passed' as result;
rollback;
