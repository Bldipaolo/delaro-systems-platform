-- Internal-only specifications drive this read model. All underlying RLS applies.
create view public.command_measurements with (security_invoker=true) as
select s.organization_id, s.id, w.workflow_name, m.name, m.unit, src.status as source_status,
  s.minimum_baseline_sample_count as required_count, sample.n, sample.median_value,
  sample.last_measured_at, b.value as baseline_value, c.id as candidate_id
from public.measurement_specifications s
join public.measurement_metrics m on (m.organization_id,m.id)=(s.organization_id,s.metric_id)
join public.implementation_workflows w on (w.organization_id,w.id)=(s.organization_id,s.workflow_id)
left join public.measurement_sources src on (src.organization_id,src.id)=(s.organization_id,s.measurement_source_id)
cross join lateral (
  select count(*) n, percentile_cont(.5) within group(order by measured_value) median_value,
    max(measured_at) last_measured_at
  from (
    select o.measured_value,o.measured_at from public.metric_observations o
    where o.organization_id=s.organization_id and o.measurement_specification_id=s.id
      and o.measurement_definition_version=s.definition_version and o.provenance_validated
      and o.observation_classification='representative' and o.verification_status<>'rejected'
      and o.measurement_status in ('observed','verified')
      and not exists(select 1 from public.metric_observation_exclusions x
        where x.organization_id=s.organization_id and x.observation_id=o.id)
    order by o.measured_at desc,o.id limit 100
  ) recent
) sample
left join lateral (
  select value from public.metric_baselines where organization_id=s.organization_id
    and measurement_specification_id=s.id and verification_status='verified'
  order by verified_at desc limit 1
) b on true
left join public.metric_baseline_candidates c on c.organization_id=s.organization_id
  and c.measurement_specification_id=s.id and c.status='pending'
where s.status='active' and s.provenance_policy='strict_production';
revoke all on public.command_measurements from public,anon;
grant select on public.command_measurements to authenticated;
