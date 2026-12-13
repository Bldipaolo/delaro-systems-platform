-- Strict definitions are internal. This projection exposes only published, verified
-- measurements and evidence for a visible workflow to an active member.
create function public.workflow_process_hours(org uuid, internal_view boolean)
returns table(workflow uuid, month date, hours numeric, samples bigint)
language sql stable security definer set search_path='' as $$
with permitted as (
  select m.organization_id from public.organization_memberships m join public.organizations g on g.id=m.organization_id
  where m.organization_id=org and m.user_id=(select auth.uid()) and m.status='active' and g.status<>'archived'
    and (not internal_view or m.role in ('delaro_admin','delaro_consultant'))
), definitions as (
  select s.*,count(*) over(partition by s.workflow_id) alternatives
  from permitted p join public.measurement_specifications s on s.organization_id=p.organization_id
  join public.workflow_metrics link on link.workflow_id=s.workflow_id and link.organization_id=org and link.metric_id=s.metric_id
  join public.measurement_metrics m on m.id=s.metric_id and m.organization_id=org
  join public.implementation_workflows w on w.organization_id=org and w.id=s.workflow_id
  left join public.implementations i on i.id=w.implementation_id and i.organization_id=org
  left join public.initiatives n on n.id=i.initiative_id and n.organization_id=org
  where w.operational_status<>'retired' and (internal_view or (m.client_visible and w.client_visible and
    (w.implementation_id is null or (i.client_visible and n.client_visible))))
    and s.status='active' and s.provenance_policy='strict_production' and s.metric_role='process_performance'
    and s.measurement_kind='duration' and s.provenance_mode='explicit_boundaries' and s.expected_sample_size=1
    and m.improvement_direction='decrease' and lower(s.canonical_unit) in ('seconds','minutes','hours')
), measured as (
  select d.workflow_id, o.measured_at, (b.value-o.measured_value) /
    case lower(d.canonical_unit) when 'seconds' then 3600 when 'minutes' then 60 else 1 end delta,
    count(*) over(partition by d.workflow_id,o.workflow_execution_id) copies
  from definitions d join public.metric_baselines b on b.organization_id=org and b.metric_id=d.metric_id
    and b.measurement_specification_id=d.id and b.measurement_definition_version=d.definition_version
  join public.metric_observations o on o.organization_id=org and o.measurement_specification_id=d.id and o.measurement_definition_version=d.definition_version
  join public.measurement_evidence be on be.organization_id=org and be.metric_id=d.metric_id and be.id=b.evidence_id
  join public.measurement_evidence oe on oe.organization_id=org and oe.metric_id=d.metric_id and oe.id=o.evidence_id
  where d.alternatives=1 and b.verification_status='verified' and b.statistic_used='median'
    and cardinality(b.workflow_versions)=1 and o.workflow_version=b.workflow_versions[1]
    and o.measured_at >= ((b.period_end+1)::timestamp at time zone 'UTC') and o.verification_status='verified'
    and o.provenance_validated and o.sample_size=1 and o.workflow_execution_id is not null
    and o.observation_classification='representative' and be.verification_status='verified' and oe.verification_status='verified'
    and (internal_view or (o.client_visible and be.client_visible and oe.client_visible))
    and not exists(select 1 from public.metric_observation_exclusions x where x.organization_id=org and x.observation_id=o.id)
)
select workflow_id,case when measured_at>=((date_trunc('month',now() at time zone 'UTC') - interval '11 months') at time zone 'UTC')
then date_trunc('month',measured_at at time zone 'UTC')::date end,sum(delta),count(*)
from measured where copies=1 group by 1,2;
$$;
revoke all on function public.workflow_process_hours(uuid,boolean) from public,anon;
grant execute on function public.workflow_process_hours(uuid,boolean) to authenticated;

-- Fixed-size time buckets per workflow and benefit category. No execution payloads.
create function public.workspace_analytics(org uuid, internal_view boolean default false)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
  if not exists (select 1 from public.organization_memberships m join public.organizations o on o.id=m.organization_id
    where m.organization_id=org and m.user_id=(select auth.uid()) and m.status='active' and o.status<>'archived'
    and (not internal_view or m.role in ('delaro_admin','delaro_consultant'))) then
    raise insufficient_privilege using message='Workspace membership required';
  end if;
  return (with bounds as (
    select date_trunc('month',now() at time zone 'UTC')::date month_start
  ), w as materialized (
    select workflow_id id,workflow_name name,purpose,monitoring_status state,last_reported_at reported
      from public.get_client_workflow_monitoring(org) where not internal_view
    union all select id,workflow_name,purpose,monitoring_status,greatest(last_failure_at,last_successful_execution_at)
      from public.implementation_workflows where internal_view and organization_id=org and operational_status<>'retired'
  ), days as (
    select e.workflow_id,case when (e.last_event_at at time zone 'UTC')::date >= (now() at time zone 'UTC')::date-89
      then (e.last_event_at at time zone 'UTC')::date end as day,count(*) runs,count(*) filter(where e.status='successful') ok,
      count(*) filter(where e.status='failed') failed from w join public.workflow_executions e on e.organization_id=org and e.workflow_id=w.id
    group by 1,2
  ), models as (
    select m.*,array(select distinct x.id from (
      select m.workflow_id id where m.workflow_id is not null union all select l.workflow_id from public.value_model_workflows l
        where l.organization_id=org and l.model_id=m.id and (internal_view or l.client_visible)
    ) x) links from public.value_models m where m.organization_id=org and m.status='active' and (internal_view or m.client_visible)
      and m.aggregation_approved_at is not null
  ), periods as (
    select m.id model,m.links,m.category,m.currency_code,s.period_end,s.period_start,s.id,s.realized_value,s.unit_label,s.realized_units,
      max(s.period_end) over(partition by m.benefit_stream_key order by s.period_start,s.id rows between unbounded preceding and 1 preceding) previous_end
    from models m join public.value_realization_snapshots s on s.organization_id=org and s.model_id=m.id
    join public.value_evidence e on e.organization_id=org and e.model_id=m.id and e.id=s.evidence_id
    where s.verification_status='verified' and s.realization_state='realized' and e.verification_status='verified'
      and (internal_view or (e.client_visible and s.client_visible)) and s.period_end<=current_date
  ), amounts as (
    select case when cardinality(p.links)=1 then w.id end workflow, p.category,p.currency_code currency,
      case when p.period_end>=b.month_start-interval '11 months' then date_trunc('month',p.period_end)::date end as month,
      sum(p.realized_value) amount,
      sum(case when p.category in ('labor_savings','capacity_creation') then case lower(trim(p.unit_label))
        when 'hours' then p.realized_units when 'hour' then p.realized_units when 'minutes' then p.realized_units/60 end end) hours
    from periods p cross join bounds b left join w on w.id=p.links[1]
    where not exists(select 1 from periods bad where bad.previous_end>=bad.period_start and bad.category=p.category and bad.currency_code=p.currency_code)
    group by 1,2,3,4
  ), incidents as (
    select workflow_id from public.client_incidents where not internal_view and organization_id=org and status not in ('resolved','closed','dismissed')
    union all select workflow_id from public.incidents where internal_view and organization_id=org and status not in ('resolved','closed','dismissed')
  ), issues as (
    select workflow_id from incidents union all
    select s.workflow_id from public.operational_signals s where s.organization_id=org and (internal_view or s.visibility_status='client_visible')
      and s.status in ('active','acknowledged','monitoring') and s.signal_type<>'metric_improvement' and s.severity in ('critical','high','medium')
      and not exists(select 1 from incidents i where i.workflow_id=s.workflow_id and s.signal_type in ('workflow_failure_rate','workflow_repeated_failures'))
  ), flow as (
    select w.*,coalesce((select jsonb_agg(to_jsonb(d)-'workflow_id' order by d.day) from days d where d.workflow_id=w.id),'[]'::jsonb) days,
      (select count(*) from issues i where i.workflow_id=w.id) issues from w
  )
  select jsonb_build_object('flows',coalesce((select jsonb_agg(to_jsonb(flow) order by name,id) from flow),'[]'),
    'amounts',coalesce((select jsonb_agg(to_jsonb(amounts) order by month) from amounts),'[]'),
    'time',coalesce((select jsonb_agg(to_jsonb(h)) from public.workflow_process_hours(org,internal_view) h),'[]'),
    'issues',(select count(*) from issues),'month',(select month_start from bounds)) );
end $$;
revoke all on function public.workspace_analytics(uuid,boolean) from public,anon;
grant execute on function public.workspace_analytics(uuid,boolean) to authenticated;
