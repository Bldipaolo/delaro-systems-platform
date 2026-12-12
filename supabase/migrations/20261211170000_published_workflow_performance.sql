-- Expose only independently published, verified measurements and evidence.
create function public.published_workflow_performance(org uuid, workflow uuid, metric uuid)
returns jsonb language sql stable security definer set search_path='' as $$
with spec as (
  select s.* from public.measurement_specifications s
  join public.workflow_metrics l on (l.organization_id,l.workflow_id,l.metric_id)=(s.organization_id,s.workflow_id,s.metric_id)
  join public.measurement_metrics m on (m.organization_id,m.id)=(s.organization_id,s.metric_id)
  where private.is_org_member(org) and m.client_visible and s.organization_id=org
    and s.workflow_id=workflow and s.metric_id=metric and s.status='active' and s.provenance_policy='strict_production'
    and exists(select 1 from public.get_client_workflow_monitoring(org) w where w.workflow_id=workflow)
), baseline as (
  select b.* from spec s join public.metric_baselines b on b.measurement_specification_id=s.id
  join public.measurement_evidence e on e.id=b.evidence_id and e.organization_id=org and e.metric_id=metric
  where b.measurement_definition_version=s.definition_version and b.verification_status='verified'
    and e.client_visible and e.verification_status='verified' order by b.verified_at desc limit 1
), points as (
  select o.id,o.measured_at,o.measured_value,o.workflow_version from spec s
  join public.metric_observations o on o.measurement_specification_id=s.id
  join public.measurement_evidence e on e.id=o.evidence_id and e.organization_id=org and e.metric_id=metric
  where o.measurement_definition_version=s.definition_version and o.provenance_validated
    and o.observation_classification='representative' and o.client_visible and o.verification_status='verified'
    and e.client_visible and e.verification_status='verified'
    and not exists(select 1 from public.metric_observation_exclusions x where x.organization_id=org and x.observation_id=o.id)
  order by o.measured_at desc,o.id limit 100
)
select jsonb_build_object('points',coalesce((select jsonb_agg(jsonb_build_object('id',id,'date',measured_at,'value',measured_value) order by measured_at) from points),'[]'),
  'baseline',(select jsonb_build_object('value',b.value,'verifiedAt',b.verified_at,'end',b.period_end) from baseline b
    where b.statistic_used='median' and cardinality(b.workflow_versions)=1 and not exists(
      select 1 from points p where p.measured_at::date>b.period_end and p.workflow_version is distinct from b.workflow_versions[1])))
from spec;
$$;
revoke all on function public.published_workflow_performance(uuid,uuid,uuid) from public,anon;
grant execute on function public.published_workflow_performance(uuid,uuid,uuid) to authenticated;
