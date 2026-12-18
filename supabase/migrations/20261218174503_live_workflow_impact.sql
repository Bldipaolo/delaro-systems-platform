-- Project only aggregate daily volumes for published rules. Preserve the draft and visibility boundary.
create or replace function private.workflow_value_summary(org uuid, editing uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
with permitted as (
  select m.role in ('delaro_admin','delaro_consultant') as staff
  from public.organization_memberships m join public.organizations g on g.id=m.organization_id
  where m.organization_id=org and m.user_id=(select auth.uid()) and m.status='active' and g.status<>'archived'
), visible as materialized (
  select w.id, w.environment, w.id in (select workflow_id from public.get_client_workflow_monitoring(org)) as listed
  from public.implementation_workflows w cross join permitted p
  where w.organization_id=org and w.operational_status<>'retired'
    and (editing is null or (p.staff and w.id=editing))
), rules as (
  select r.* from public.workflow_value_rules r join visible w on w.id=r.workflow_id
  where r.organization_id=org and (editing is not null or (w.listed and r.stage='published'))
), eligible as materialized (
  select s.workflow_id,s.name,s.metric_id,s.definition_version,s.id,s.measurement_source_id
  from visible w join public.measurement_specifications s on s.organization_id=org and s.workflow_id=w.id
  join public.workflow_metrics wm on wm.organization_id=org and wm.workflow_id=w.id and wm.metric_id=s.metric_id
  where w.environment='production' and s.status='active' and s.provenance_policy='strict_production'
    and s.expected_sample_size=1 and (editing is not null or exists (
      select from rules r where r.workflow_id=w.id and r.metric_id=s.metric_id and r.definition_version=s.definition_version))
), completed as (
  -- One unit per eligible execution, even when duplicate readings cross midnight.
  select s.id,e.id execution_id,min(o.measured_at at time zone 'UTC')::date as recorded_on
  from eligible s join public.metric_observations o on o.organization_id=org and o.metric_id=s.metric_id
    and o.measurement_specification_id=s.id and o.measurement_definition_version=s.definition_version
    and o.measurement_source_id=s.measurement_source_id
  join public.workflow_executions e
      on e.organization_id=org and e.workflow_id=s.workflow_id and e.external_execution_id=o.workflow_execution_id
  where e.status='successful' and o.provenance_validated and o.measured_at <= now()
    and o.sample_size=1 and o.observation_classification='representative'
    and o.measurement_status in ('observed','verified') and o.verification_status<>'rejected'
    and not exists(select from public.metric_observation_exclusions x where x.organization_id=org and x.observation_id=o.id)
  group by s.id,e.id
), daily as (
  select id,recorded_on,count(*) as units from completed group by id,recorded_on
), sources as (
  select s.*,coalesce(sum(d.units),0) units,
    coalesce(jsonb_agg(jsonb_build_object('day',d.recorded_on,'units',d.units) order by d.recorded_on)
      filter(where d.recorded_on is not null),'[]'::jsonb) as days
  from eligible s left join daily d on d.id=s.id
  group by s.id,s.workflow_id,s.metric_id,s.definition_version,s.measurement_source_id,s.name
)
select jsonb_build_object(
  'rules',coalesce((select jsonb_agg(jsonb_build_object(
    'workflow',r.workflow_id,'unit',r.unit_name,'kind',r.kind,'low',r.low,'high',r.high,
    'days',coalesce(s.days,'[]'::jsonb), 'count',coalesce(r.manual_count,nullif(s.units,0)), 'automatic',r.metric_id is not null
  ) || case when editing is null then '{}'::jsonb else jsonb_build_object(
    'stage',r.stage,'metric',r.metric_id,'version',r.definition_version) end)
  from rules r left join sources s on s.workflow_id=r.workflow_id and s.metric_id=r.metric_id
    and s.definition_version=r.definition_version),'[]'::jsonb),
  'sources',case when editing is not null then coalesce((select jsonb_agg(jsonb_build_object(
    'name',name,'metric',metric_id,'version',definition_version,'count',units)) from sources),'[]'::jsonb) end,
  'listed',case when editing is not null then (select listed from visible limit 1) end);
$$;
revoke all on function private.workflow_value_summary(uuid,uuid) from public,anon;
grant execute on function private.workflow_value_summary(uuid,uuid) to authenticated;
