-- One bounded read per workspace. Caller policies apply to every source.
create function public.consultant_action_center(client_id uuid)
returns table(section text, kind text, record_id uuid, title text, subject text, reason text,
  href text, severity text, changed_at timestamptz, priority integer, total bigint)
language plpgsql stable security invoker set search_path='' as $$
begin
  if not exists(select 1 from public.organization_memberships m join public.organizations o on o.id=m.organization_id
    where m.user_id=(select auth.uid()) and m.organization_id=client_id and m.status='active'
      and m.role in ('delaro_admin','delaro_consultant') and o.status<>'archived') then
    raise insufficient_privilege using message='Internal membership required';
  end if;
  return query
  with workflows as (
    select w.* from public.implementation_workflows w where w.organization_id=client_id and w.operational_status<>'retired'
  ), incidents as (
    select i.* from public.incidents i where i.organization_id=client_id and i.status not in ('resolved','closed','dismissed')
  ), specs as (
    select s.*,m.workflow_name,m.name metric_name,m.unit,m.n,m.median_value,m.last_measured_at,m.source_status,
      b.id baseline_id,b.value baseline,b.period_end,b.workflow_versions,b.statistic_used,c.id candidate,
      mm.improvement_direction,imp.actual_deployment_date deployed
    from public.measurement_specifications s join public.command_measurements m on m.organization_id=client_id and m.id=s.id
    join workflows w on w.id=s.workflow_id
    join public.measurement_metrics mm on mm.organization_id=client_id and mm.id=s.metric_id
    left join public.implementations imp on imp.organization_id=client_id and imp.id=w.implementation_id
    left join lateral (select b.* from public.metric_baselines b where b.organization_id=client_id
      and b.measurement_specification_id=s.id and b.measurement_definition_version=s.definition_version
      and b.verification_status='verified' order by b.verified_at desc,b.id limit 1) b on true
    left join public.metric_baseline_candidates c on c.id=m.candidate_id and s.definition_version=any(c.measurement_definition_versions)
    where s.organization_id=client_id
  ), comparisons as (
    select s.*,x.samples,x.compatible,x.current_value,x.first_at,x.last_at,
      (x.samples>=2 and x.compatible and cardinality(s.workflow_versions)=1 and s.statistic_used='median') supported
    from specs s cross join lateral (
      select count(*) samples, percentile_cont(.5) within group(order by p.measured_value) current_value,
        bool_and(p.workflow_version=s.workflow_versions[1] and p.workflow_version is not null) compatible,
        min(p.measured_at) first_at,max(p.measured_at) last_at
      from (select o.measured_value,o.workflow_version,o.measured_at from public.metric_observations o
        where o.organization_id=client_id and o.measurement_specification_id=s.id
          and o.measurement_definition_version=s.definition_version and o.provenance_validated
          and o.measurement_status in ('observed','verified') and o.verification_status<>'rejected'
          and o.observation_classification='representative'
          and o.measured_at >= ((greatest(s.period_end,s.deployed)+1)::timestamp at time zone 'UTC')
          and not exists(select 1 from public.metric_observation_exclusions e where e.organization_id=client_id and e.observation_id=o.id)
        order by o.measured_at desc,o.id limit 10) p
    ) x where s.baseline_id is not null and s.deployed is not null and s.period_end is not null
  ), records(area,category,id,label,entity,detail,destination,level,touched,rank) as (
    select 'action','incident',i.id,case when i.acknowledged_at is null then 'Acknowledge incident' else 'Review active incident' end,
      concat_ws(' · ',i.reference,coalesce(w.workflow_name,proc.name),i.title),concat_ws(' · ',i.client_summary,initcap(i.status),
        case when i.owner_membership_id is null then 'Owner unassigned' else coalesce(owner.full_name,'Owner assigned') end),
      '/internal/incidents/'||i.id,i.severity,i.updated_at,case when i.severity in ('high','critical') then 1 else 3 end
    from incidents i left join workflows w on w.id=i.workflow_id
    left join public.processes proc on proc.organization_id=client_id and proc.id=i.process_id
    left join public.organization_memberships om on om.organization_id=client_id and om.id=i.owner_membership_id
    left join public.profiles owner on owner.id=om.user_id
    union all
    select 'action','source',s.id,'Restore measurement source',concat_ws(' · ',w.workflow_name,s.name),
      concat_ws(' · ',replace(s.status,'_',' '),nullif(s.health_summary,''),'Last successful sync '||s.last_successful_at),
      '/internal/data-sources',null,s.updated_at,2 from public.measurement_sources s left join workflows w on w.id=s.workflow_id
    where s.organization_id=client_id and s.status in ('failed','degraded','authentication_required','stale')
      and not exists(select 1 from incidents i where i.measurement_source_id=s.id)
    union all
    select 'action','signal',s.id,case when s.status='active' then 'Review operational signal' else 'Follow up on reviewed signal' end,
      concat_ws(' · ',w.workflow_name,s.title),s.business_summary,'/internal/intelligence?id='||s.id,s.severity,s.last_observed_at,3
    from public.operational_signals s left join workflows w on w.id=s.workflow_id
    where s.organization_id=client_id and s.status in ('active','acknowledged') and s.signal_type<>'metric_improvement'
      and s.severity in ('medium','high','critical') and not exists(select 1 from incidents i where i.primary_signal_id=s.id
        or exists(select 1 from public.incident_signal_links l where l.organization_id=client_id and l.incident_id=i.id and l.signal_id=s.id and l.relationship in ('primary','supporting')))
    union all
    select 'action','constraint',h.id,case h.status when 'confirmed' then 'Open constraint investigation' else 'Review constraint evidence' end,
      h.title,concat_ws(' · ',h.summary,h.supporting_signal_count||' supporting signals'),'/internal/intelligence/constraints?id='||h.id,null,h.updated_at,5
    from public.constraint_hypotheses h where h.organization_id=client_id and h.status in ('candidate','supported','confirmed')
      and not exists(select 1 from public.constraint_investigations i where i.organization_id=client_id and i.constraint_id=h.linked_constraint_id)
    union all
    select 'action','investigation',i.id,'Continue investigation',i.objective,concat_ws(' · ',replace(i.status,'_',' '),q.question),
      '/internal/intelligence/investigations?id='||i.id,null,i.updated_at,4 from public.constraint_investigations i
    left join lateral (select iq.question from public.investigation_questions iq where iq.organization_id=client_id
      and iq.investigation_id=i.id and iq.status='open' order by iq.id limit 1) q on true
    where i.organization_id=client_id and i.status in ('open','gathering_evidence','analyzing','ready_for_recommendation')
      and not exists(select 1 from public.investigation_recommendations r where r.organization_id=client_id and r.investigation_id=i.id and r.status in ('under_review','recommended','approved_for_architecture'))
    union all
    select case when r.status='approved_for_architecture' then 'work' else 'action' end,'recommendation',r.id,
      case r.status when 'recommended' then 'Review architecture decision' when 'under_review' then 'Review recommendation' else 'Approved for architecture' end,
      i.objective,concat_ws(' · ',r.expected_operational_outcome,case when r.reviewed_at is null then 'Review pending' else 'Reviewed' end),
      '/internal/intelligence/investigations?id='||r.investigation_id,null,r.updated_at,6 from public.investigation_recommendations r
    join public.constraint_investigations i on i.organization_id=client_id and i.id=r.investigation_id
    where r.organization_id=client_id and r.status in ('under_review','recommended','approved_for_architecture') and r.implementation_id is null
    union all
    select 'action','baseline',s.id,'Review baseline evidence',s.workflow_name,
      format('%s · %s representative measurements · median %s %s · review minimum %s · source %s · %s',
        s.metric_name,s.n,round(s.median_value::numeric,2),s.unit,s.minimum_baseline_sample_count,coalesce(s.source_status,'unavailable'),
        case when s.candidate is null then 'Evidence ready for candidate review' else 'Candidate awaiting decision' end),
      '/measurement?metric='||s.metric_id||coalesce('#candidate-'||s.candidate,'#metric-'||s.metric_id),null,s.last_measured_at,5
    from specs s where s.baseline_id is null and (s.candidate is not null or s.n>=s.minimum_baseline_sample_count)
    union all
    select case when i.status in ('paused','client_acceptance','ready_for_deployment') then 'action' else 'work' end,'implementation',i.id,
      initcap(replace(i.status,'_',' ')),i.name,i.desired_outcome,'/internal/implementations?id='||i.id,null,i.updated_at,7
    from public.implementations i where i.organization_id=client_id and i.status<>'retired'
    union all
    select case when c.supported then 'action' else 'work' end,'comparison',c.id,
      case when c.supported then 'Review post-change performance' when c.samples>0 and not c.compatible then 'Review version compatibility' else 'Measuring result' end,
      c.workflow_name,format('%s · baseline %s %s · %s post-change measurements%s',c.metric_name,c.baseline,c.unit,c.samples,
        case when c.supported then format(' · compatible median %s %s · %s to %s%s',round(c.current_value::numeric,2),c.unit,c.first_at::date,c.last_at::date,
          case when c.baseline<>0 and c.improvement_direction<>'target' then format(' · %s%% change (%s is better)',round((100*(c.current_value-c.baseline)/abs(c.baseline))::numeric,1),c.improvement_direction) else '' end) else '' end),
      '/internal/workflows/'||c.workflow_id,null,c.last_at,8 from comparisons c
    union all
    select 'outcome','observed',c.id,'Observed operational improvement',c.workflow_name,
      format('%s · baseline %s %s · current median %s %s across %s compatible measurements',c.metric_name,c.baseline,c.unit,round(c.current_value::numeric,2),c.unit,c.samples),
      '/internal/workflows/'||c.workflow_id,null,c.last_at,8 from comparisons c where c.supported and
        ((c.improvement_direction='decrease' and c.current_value<c.baseline) or (c.improvement_direction='increase' and c.current_value>c.baseline))
    union all
    select 'action','verification',o.id,'Verify submitted observation',m.name,format('%s %s · supporting evidence verified',o.measured_value,m.unit),
      '/measurement?metric='||m.id||'#metric-'||m.id,null,o.measured_at,9 from public.metric_observations o
    join public.measurement_metrics m on m.organization_id=client_id and m.id=o.metric_id
    join public.measurement_evidence e on e.organization_id=client_id and e.metric_id=m.id and e.id=o.evidence_id and e.verification_status='verified'
    where o.organization_id=client_id and o.verification_status='submitted'
      and not exists(select 1 from public.metric_observation_exclusions ex where ex.organization_id=client_id and ex.observation_id=o.id)
      and (o.measurement_specification_id is null or (o.provenance_validated and o.observation_classification='representative'))
    union all
    select 'work','workflow',w.id,'Monitor workflow',w.workflow_name,concat_ws(' · ',case when w.monitoring_status in ('connected','degraded') and greatest(w.last_failure_at,w.last_successful_execution_at)<now()-interval '24 hours' then 'Reporting stale' else initcap(replace(w.monitoring_status,'_',' ')) end,
      case when nullif(trim(w.purpose),'') is null then 'Business purpose not documented' end,
      case (select count(*) from specs s where s.workflow_id=w.id) when 0 then 'No strict measurement configured' when 1 then null else 'Multiple measures configured' end),
      '/internal/workflows/'||w.id,null,greatest(w.last_failure_at,w.last_successful_execution_at),10 from workflows w
    union all
    select 'action','workflow_failure',w.id,'Review latest failed execution',w.workflow_name,'The latest reported failure has no subsequent successful execution.',
      '/internal/workflows/'||w.id,null,w.last_failure_at,3 from workflows w where w.last_failure_at>coalesce(w.last_successful_execution_at,'-infinity')
      and not exists(select 1 from incidents i where i.workflow_id=w.id)
    union all
    select case when v.verification_status='submitted' then 'action' else 'outcome' end,'realization',v.id,
      case when v.verification_status='submitted' then 'Review economic realization' when v.verification_status='verified' then 'Verified realized value' else 'Recorded realized value' end,
      model.name,format('%s %s · %s · %s to %s',model.currency_code,v.realized_value,replace(model.category,'_',' '),v.period_start,v.period_end),
      '/internal/value-realization',null,v.measured_at,9 from public.value_realization_snapshots v
    join public.value_models model on model.organization_id=client_id and model.id=v.model_id and model.status='active'
    join public.value_evidence e on e.organization_id=client_id and e.model_id=model.id and e.id=v.evidence_id
    where v.organization_id=client_id and v.realization_state='realized' and v.verification_status in ('pending','submitted','verified')
      and (v.verification_status<>'verified' or e.verification_status='verified') and e.verification_status<>'rejected'
      and v.period_end>=v.period_start and round(v.realized_units*v.unit_value,2)=v.realized_value
  ), ranked as (
    select r.*,count(*) over(partition by area,category) matches,
      row_number() over(partition by area,category order by rank,array_position(array['critical','high','medium','low'],level),touched desc nulls last,id) pos
    from records r
  )
  select area,category,id,label,entity,detail,destination,level,touched,rank,matches from ranked where pos<=30;
end $$;
revoke all on function public.consultant_action_center(uuid) from public,anon;
grant execute on function public.consultant_action_center(uuid) to authenticated;
