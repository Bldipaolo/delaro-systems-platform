-- Rates are configuration only. One workflow_executions row represents one run
-- (unique by organization, workflow and external execution ID). Repeated reports
-- update that row. Use the same UTC bucket and status coverage as workspace_analytics.
-- Retain the old rule columns for compatibility, but never read a supplied quantity.
create or replace function private.workflow_value_summary(org uuid, editing uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
with permitted as (
  select m.role in ('delaro_admin','delaro_consultant') as staff
  from public.organization_memberships m join public.organizations g on g.id=m.organization_id
  where m.organization_id=org and m.user_id=(select auth.uid()) and m.status='active' and g.status<>'archived'
), visible as materialized (
  select w.id, w.id in (select workflow_id from public.get_client_workflow_monitoring(org)) as listed
  from public.implementation_workflows w cross join permitted p
  where w.organization_id=org and w.operational_status<>'retired'
    and (editing is null or (p.staff and w.id=editing))
), rates as (
  select r.workflow_id,r.stage,r.unit_name,r.kind,r.low,r.high
  from public.workflow_value_rules r join visible w on w.id=r.workflow_id
  where r.organization_id=org and (editing is not null or (w.listed and r.stage='published'))
), daily as (
  select e.workflow_id, (e.last_event_at at time zone 'UTC')::date as day, count(*) as units,
    count(*) filter (where e.status='failed') as failed
  from public.workflow_executions e join visible w on w.id=e.workflow_id
  where e.organization_id=org and (editing is not null or exists(select from rates r where r.workflow_id=e.workflow_id))
  group by 1,2
), totals as (
  select workflow_id, sum(units) as runs,
    jsonb_agg(jsonb_build_object('day',day,'units',units,'failed',failed) order by day) as days
  from daily group by workflow_id
)
select jsonb_build_object(
  'rules',coalesce((select jsonb_agg(jsonb_build_object(
    'workflow',r.workflow_id,'unit',r.unit_name,'kind',r.kind,'low',r.low,'high',r.high,
    'count',coalesce(t.runs,0),'days',coalesce(t.days,'[]'::jsonb),'automatic',true
  ) || case when editing is null then '{}'::jsonb else jsonb_build_object('stage',r.stage) end)
  from rates r left join totals t on t.workflow_id=r.workflow_id),'[]'::jsonb),
  'runs',case when editing is not null then (select coalesce(t.runs,0) from visible w left join totals t on t.workflow_id=w.id) end,
  'sources','[]'::jsonb,
  'listed',case when editing is not null then (select listed from visible limit 1) end);
$$;
revoke all on function private.workflow_value_summary(uuid,uuid) from public,anon;
grant execute on function private.workflow_value_summary(uuid,uuid) to authenticated;

-- Use a single statement snapshot for the cards and charts, even if a run arrives mid-refresh.
create function public.live_workspace_analytics(org uuid, internal_view boolean default false)
returns jsonb language sql stable security invoker set search_path='' as $$
  select public.workspace_analytics(org,internal_view)
    || jsonb_build_object('rates',public.workflow_value_summary(org)->'rules');
$$;
revoke all on function public.live_workspace_analytics(uuid,boolean) from public,anon;
grant execute on function public.live_workspace_analytics(uuid,boolean) to authenticated;
