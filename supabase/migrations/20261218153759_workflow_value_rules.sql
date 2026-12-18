-- A draft never changes the published calculation. Rates are per completed unit.
create table public.workflow_value_rules (
  organization_id uuid not null,
  workflow_id uuid not null,
  stage text not null check (stage in ('draft','published')),
  unit_name text not null check (length(btrim(unit_name)) between 1 and 60),
  kind text not null check (kind in ('minutes','usd')),
  low numeric not null check (low > 0 and low <= 1000000 and low=round(low,2)),
  high numeric not null check (high >= low and high <= 1000000 and high=round(high,2)),
  manual_count integer check (manual_count between 1 and 10000000),
  metric_id uuid,
  definition_version integer,
  updated_at timestamptz not null default now(),
  primary key (organization_id,workflow_id,stage),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete cascade,
  foreign key (organization_id,metric_id,workflow_id,definition_version)
    references public.measurement_specifications(organization_id,metric_id,workflow_id,definition_version),
  check ((metric_id is null) = (definition_version is null) and (metric_id is null or manual_count is null))
);
create index workflow_value_source on public.workflow_value_rules(organization_id,metric_id,workflow_id,definition_version);
alter table public.workflow_value_rules enable row level security;
revoke all on public.workflow_value_rules from public,anon,authenticated;
grant select,insert,update,delete on public.workflow_value_rules to authenticated;
create policy manage_workflow_value on public.workflow_value_rules for all to authenticated
using (private.has_org_role(organization_id,'{delaro_admin,delaro_consultant}')
  and exists(select from public.organizations g where g.id=organization_id and g.status<>'archived'))
with check (private.has_org_role(organization_id,'{delaro_admin,delaro_consultant}')
  and exists(select from public.organizations g where g.id=organization_id and g.status<>'archived'));

-- The client may see only a published rate and aggregate volume, never a source,
-- unpublished metric, execution ID, observation, draft or internal assumption.
create function private.workflow_value_summary(org uuid, editing uuid default null)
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
), sources as (
  select s.workflow_id,s.name,s.metric_id,s.definition_version,
    (select count(distinct e.id)
      from public.metric_observations o join public.workflow_executions e
        on e.organization_id=org and e.workflow_id=w.id and e.external_execution_id=o.workflow_execution_id
      where e.status='successful' and o.organization_id=org and o.metric_id=s.metric_id
        and o.measurement_specification_id=s.id and o.measurement_definition_version=s.definition_version
        and o.measurement_source_id=s.measurement_source_id and o.provenance_validated
        and o.sample_size=1 and o.observation_classification='representative'
        and o.measurement_status in ('observed','verified') and o.verification_status<>'rejected'
        and not exists(select from public.metric_observation_exclusions x where x.organization_id=org and x.observation_id=o.id)
    ) as units
  from visible w join public.measurement_specifications s on s.organization_id=org and s.workflow_id=w.id
  join public.workflow_metrics wm on wm.organization_id=org and wm.workflow_id=w.id and wm.metric_id=s.metric_id
  where w.environment='production' and s.status='active' and s.provenance_policy='strict_production'
    and s.expected_sample_size=1 and (editing is not null or exists (
      select from rules r where r.workflow_id=w.id and r.metric_id=s.metric_id and r.definition_version=s.definition_version))
)
select jsonb_build_object(
  'rules',coalesce((select jsonb_agg(jsonb_build_object(
    'workflow',r.workflow_id,'unit',r.unit_name,'kind',r.kind,'low',r.low,'high',r.high,
    'count',coalesce(r.manual_count,nullif(s.units,0)), 'automatic',r.metric_id is not null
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
create function public.workflow_value_summary(org uuid, editing uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.workflow_value_summary(org,editing);
$$;
revoke all on function public.workflow_value_summary(uuid,uuid) from public,anon;
grant execute on function public.workflow_value_summary(uuid,uuid) to authenticated;
