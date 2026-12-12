-- Run with an administrative connection. Synthetic fixtures are rolled back.
begin;

insert into auth.users(id,email) values
  ('f7000000-0000-4000-8000-000000000001','stage5c-internal@example.invalid'),
  ('f7000000-0000-4000-8000-000000000002','stage5c-client@example.invalid'),
  ('f7000000-0000-4000-8000-000000000003','stage5c-foreign@example.invalid'),
  ('f7000000-0000-4000-8000-000000000004','stage5c-suspended@example.invalid');
insert into public.organizations(id,name) values
  ('f7010000-0000-4000-8000-000000000001','Stage 5C synthetic tenant'),
  ('f7010000-0000-4000-8000-000000000002','Stage 5C foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('f7020000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','f7000000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('f7020000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001','f7000000-0000-4000-8000-000000000002','client_admin','active'),
  ('f7020000-0000-4000-8000-000000000003','f7010000-0000-4000-8000-000000000002','f7000000-0000-4000-8000-000000000003','delaro_admin','active'),
  ('f7020000-0000-4000-8000-000000000004','f7010000-0000-4000-8000-000000000001','f7000000-0000-4000-8000-000000000004','delaro_consultant','suspended');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000001',true);
do $$ begin begin perform public.consultant_action_center('f7010000-0000-4000-8000-000000000002'); raise exception 'Unauthorized portfolio access'; exception when insufficient_privilege then null; end; end $$;
insert into public.operational_areas(id,organization_id,name)
values('f7030000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','Customer operations');
insert into public.processes(id,organization_id,operational_area_id,name,status)
values('f7040000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','f7030000-0000-4000-8000-000000000001','Customer Intake','active');
insert into public.measurement_sources(id,organization_id,name,provider_type,connection_mode,status) values
  ('f7050000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','Synthetic volume source','api','push','healthy'),
  ('f7050000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001','Synthetic queue source','api','push','healthy');
insert into public.operational_signal_rules(id,organization_id,name,signal_type,entity_type,measurement_source_id,detection_method,current_window_minutes,reference_window_minutes,minimum_current_samples,minimum_reference_samples,minimum_consecutive_periods) values
  ('f7060000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','Volume deterioration','source_degraded','measurement_source','f7050000-0000-4000-8000-000000000001','source_health',60,1440,1,1,1),
  ('f7060000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001','Queue deterioration','source_degraded','measurement_source','f7050000-0000-4000-8000-000000000002','source_health',60,1440,1,1,1);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
insert into public.operational_signals(id,organization_id,rule_id,identity_key,signal_type,entity_type,measurement_source_id,process_id,operational_area_id,title,business_summary,detection_method,severity,confidence,current_window_start,current_window_end,current_sample_size,reference_sample_size,consecutive_periods,first_detected_at,last_observed_at) values
  ('f7070000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001','f7060000-0000-4000-8000-000000000001',repeat('1',64),'source_degraded','measurement_source','f7050000-0000-4000-8000-000000000001','f7040000-0000-4000-8000-000000000001','f7030000-0000-4000-8000-000000000001','Request volume increased','Synthetic request volume increased 25%.','source_health','high','high',clock_timestamp()-interval '2 days',clock_timestamp(),4,8,3,clock_timestamp()-interval '2 days',clock_timestamp()),
  ('f7070000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001','f7060000-0000-4000-8000-000000000002',repeat('2',64),'source_degraded','measurement_source','f7050000-0000-4000-8000-000000000002','f7040000-0000-4000-8000-000000000001','f7030000-0000-4000-8000-000000000001','Review queue increased','Synthetic review queue increased 40%.','source_health','high','high',clock_timestamp()-interval '2 days',clock_timestamp(),4,8,3,clock_timestamp()-interval '2 days',clock_timestamp());
insert into public.constraint_hypotheses(id,organization_id,cluster_key,pattern_key,identity_version,pattern_dimensions,title,summary,status,confidence,confidence_score,operational_area_id,process_id,current_window_start,current_window_end,supporting_signal_count)
values('f7080000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',repeat('3',64),repeat('4',64),2,'{"version":2,"signalFamily":"capacity"}'::jsonb,'Scheduling Review Capacity','Synthetic evidence suggests a capacity pattern; this does not establish cause.','candidate','moderate',64,'f7030000-0000-4000-8000-000000000001','f7040000-0000-4000-8000-000000000001',clock_timestamp()-interval '2 days',clock_timestamp(),2);
insert into public.constraint_hypothesis_signal_links(organization_id,hypothesis_id,signal_id,evidence_role,rationale,relevance_score) values
  ('f7010000-0000-4000-8000-000000000001','f7080000-0000-4000-8000-000000000001','f7070000-0000-4000-8000-000000000001','supporting','Synthetic demand evidence.',80),
  ('f7010000-0000-4000-8000-000000000001','f7080000-0000-4000-8000-000000000001','f7070000-0000-4000-8000-000000000002','supporting','Synthetic queue evidence.',80);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000001',true);
update public.constraint_hypotheses set status='investigating' where id='f7080000-0000-4000-8000-000000000001';
update public.constraint_hypotheses set status='supported' where id='f7080000-0000-4000-8000-000000000001';
select public.confirm_constraint_hypothesis('f7010000-0000-4000-8000-000000000001','f7080000-0000-4000-8000-000000000001',null,'Scheduling review capacity is constrained in the synthetic test window.','high','frequent');
select public.open_constraint_investigation('f7010000-0000-4000-8000-000000000001',(select linked_constraint_id from public.constraint_hypotheses where id='f7080000-0000-4000-8000-000000000001'),'Determine whether review capacity is insufficient for current synthetic demand.');

do $$ declare first_id uuid; retry_id uuid;
begin
  select id into first_id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001';
  select public.open_constraint_investigation('f7010000-0000-4000-8000-000000000001',(select linked_constraint_id from public.constraint_hypotheses where id='f7080000-0000-4000-8000-000000000001'),'Retry must preserve the existing investigation.') into retry_id;
  if first_id is distinct from retry_id then raise exception 'Investigation retry created a duplicate'; end if;
  if not exists(select 1 from public.constraint_investigations where id=first_id and source_hypothesis_id='f7080000-0000-4000-8000-000000000001' and process_id='f7040000-0000-4000-8000-000000000001' and created_by_membership_id='f7020000-0000-4000-8000-000000000001') then
    raise exception 'Investigation context or actor was not database-derived';
  end if;
end $$;

insert into public.investigation_questions(id,organization_id,investigation_id,question,rationale,evidence_needed)
values('f7090000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'Has reviewer utilization changed during peak intake?','Distinguishes capacity from policy complexity.','Reviewer hours and arrivals by hour.');
insert into public.investigation_evidence_requests(id,organization_id,investigation_id,title,description,data_category)
values('f70a0000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'Peak-period reviewer hours','Synthetic request for staffing hours by demand window.','staffing_hours');
insert into public.investigation_evidence(id,organization_id,investigation_id,statement_type,evidence_role,source_type,statement,verification_state,observed_at) values
  ('f70b0000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'observed_fact','supporting','analyst_observation','Synthetic request volume increased 25%.','verified',clock_timestamp()-interval '2 hours'),
  ('f70b0000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'observed_fact','supporting','analyst_observation','Synthetic review queue increased 40%.','verified',clock_timestamp()-interval '1 hour'),
  ('f70b0000-0000-4000-8000-000000000003','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'observed_fact','counterevidence','analyst_observation','Synthetic workflow reliability remained normal.','verified',clock_timestamp()-interval '90 minutes'),
  ('f70b0000-0000-4000-8000-000000000004','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'inference','context','analyst_observation','Available review capacity may not be keeping pace with demand.','observed',clock_timestamp());
do $$ begin
  update public.investigation_evidence set statement='Mutated fact' where id='f70b0000-0000-4000-8000-000000000001';
  if found then raise exception 'Append-only evidence changed'; end if;
end $$;

insert into public.causal_mechanisms(id,organization_id,investigation_id,title,description)
values('f70c0000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'Capacity mismatch','Available review capacity may be insufficient relative to current synthetic workload.');
insert into public.causal_mechanism_evidence(organization_id,mechanism_id,investigation_evidence_id,evidence_role,rationale) values
  ('f7010000-0000-4000-8000-000000000001','f70c0000-0000-4000-8000-000000000001','f70b0000-0000-4000-8000-000000000001','supporting','Demand increased.'),
  ('f7010000-0000-4000-8000-000000000001','f70c0000-0000-4000-8000-000000000001','f70b0000-0000-4000-8000-000000000003','counterevidence','Normal workflow reliability argues against technical failure.');
update public.causal_mechanisms set status='investigating',confidence='moderate' where id='f70c0000-0000-4000-8000-000000000001';
update public.causal_mechanisms set status='supported',confidence='moderate' where id='f70c0000-0000-4000-8000-000000000001';

insert into public.intervention_options(id,organization_id,investigation_id,category,title,description,expected_operational_outcome,expected_impact_label,expected_impact_basis,simplest_reliable_rationale) values
  ('f70d0000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'policy_change','Reduce approval scope','Remove approvals from deterministic low-risk cases.','Reduce avoidable review demand.','medium','Synthetic policy review only.','Simplest but addresses only part of demand.'),
  ('f70d0000-0000-4000-8000-000000000002','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'staffing_capacity','Add review capacity','Add reviewer coverage during peak windows.','Increase peak review throughput.','high','Synthetic staffing comparison only.','Direct but introduces recurring cost.'),
  ('f70d0000-0000-4000-8000-000000000003','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'deterministic_software','Automate low-risk reviews','Use explicit rules for cases requiring no discretionary judgment.','Reduce manual volume while preserving human exception review.','high','Synthetic acceptance evidence only.','More auditable and less complex than AI for deterministic cases.'),
  ('f70d0000-0000-4000-8000-000000000004','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'ai_assisted','AI-assisted exception review','Assist ambiguous reviews while retaining human judgment.','Potentially reduce ambiguous review time.','unknown','No validated evidence.','Not preferred while simpler deterministic work remains.'),
  ('f70d0000-0000-4000-8000-000000000005','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'no_intervention','Maintain current operation','Accept current performance and continue observation.','No operating change.','low','No improvement expected.','Valid when intervention complexity outweighs consequence.');
update public.intervention_options set status='under_review' where id='f70d0000-0000-4000-8000-000000000003';
update public.intervention_options set status='viable' where id='f70d0000-0000-4000-8000-000000000003';
insert into public.intervention_option_evaluations(organization_id,option_id,dimension,rating,rationale) values
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','implementation_difficulty','medium','Requires rules, testing, and rollback.'),
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','auditability','high','Every rule outcome can be traced.'),
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','risk','medium','Ambiguous cases remain human-reviewed.');

insert into public.investigation_recommendations(id,organization_id,investigation_id,selected_option_id,rationale,simplest_reliable_rationale,expected_operational_outcome,economic_context)
values('f70e0000-0000-4000-8000-000000000001','f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'f70d0000-0000-4000-8000-000000000003','Synthetic evidence supports deterministic handling of low-risk cases.','Rules are simpler, more auditable, and better supported than AI assistance.','Reduce median review time without increasing error or escalation rates.','Economic comparison unavailable.');
do $$ begin if not exists(select 1 from public.consultant_action_center('f7010000-0000-4000-8000-000000000001') where kind='investigation') then raise exception 'Missing active investigation'; end if; end $$;
update public.investigation_recommendations set status='under_review' where id='f70e0000-0000-4000-8000-000000000001';
do $$ begin if not exists(select 1 from public.consultant_action_center('f7010000-0000-4000-8000-000000000001') where kind='recommendation') then raise exception 'Missing recommendation review'; end if; end $$;
do $$ begin
  begin update public.investigation_recommendations set status='recommended' where id='f70e0000-0000-4000-8000-000000000001'; raise exception 'Incomplete tradeoff review became recommended';
  exception when check_violation then null; end;
end $$;
insert into public.intervention_option_evaluations(organization_id,option_id,dimension,rating,rationale) values
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','organizational_complexity','medium','Requires updated exception ownership.'),
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','time_to_value','medium','A bounded pilot fits one measurement window.'),
  ('f7010000-0000-4000-8000-000000000001','f70d0000-0000-4000-8000-000000000003','maintainability','unknown','Maintainability has not been reviewed.');
do $$ begin
  begin update public.investigation_recommendations set status='recommended' where id='f70e0000-0000-4000-8000-000000000001'; raise exception 'Unknown tradeoff became recommended';
  exception when check_violation then null; end;
end $$;
update public.intervention_option_evaluations set rating='high',rationale='Rules remain explicit and reviewable.'
where organization_id='f7010000-0000-4000-8000-000000000001' and option_id='f70d0000-0000-4000-8000-000000000003' and dimension='maintainability';
do $$ begin
  begin update public.investigation_recommendations set status='recommended' where id='f70e0000-0000-4000-8000-000000000001'; raise exception 'Recommendation issued without measurement plan';
  exception when check_violation then null; end;
end $$;
insert into public.recommendation_measurement_plans(organization_id,recommendation_id,metric_name,unit,measurement_window,data_source,verification_method)
values('f7010000-0000-4000-8000-000000000001','f70e0000-0000-4000-8000-000000000001','Median scheduling review time','minutes','Four weeks before and after synthetic pilot','Synthetic scheduling event history','Delaro reviewer verifies period boundaries and source completeness.');
update public.investigation_recommendations set status='recommended' where id='f70e0000-0000-4000-8000-000000000001';

reset role;
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$ begin
  begin update public.investigation_recommendations set status='approved_for_architecture' where id='f70e0000-0000-4000-8000-000000000001'; raise exception 'Automated writer approved a recommendation';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000001',true);
update public.investigation_recommendations set status='approved_for_architecture' where id='f70e0000-0000-4000-8000-000000000001';
update public.constraint_investigations set status='analyzing' where organization_id='f7010000-0000-4000-8000-000000000001';
update public.constraint_investigations set status='ready_for_recommendation' where organization_id='f7010000-0000-4000-8000-000000000001';
update public.constraint_investigations set status='closed',closure_reason='Synthetic recommendation issued.' where organization_id='f7010000-0000-4000-8000-000000000001';
update public.constraint_investigations set status='open' where organization_id='f7010000-0000-4000-8000-000000000001';
do $$ begin
  if not exists(select 1 from public.investigation_recommendations where id='f70e0000-0000-4000-8000-000000000001' and status='approved_for_architecture' and reviewed_by_membership_id='f7020000-0000-4000-8000-000000000001') then raise exception 'Human recommendation attribution or architecture eligibility failed'; end if;
  if not exists(select 1 from public.intervention_options where id='f70d0000-0000-4000-8000-000000000005' and category='no_intervention') then raise exception 'No-intervention option is unavailable'; end if;
  if (select count(*) from public.investigation_events where organization_id='f7010000-0000-4000-8000-000000000001' and event_type in ('opened','evidence_added','mechanism_added','recommendation_drafted','recommendation_approved','closed','reopened'))<7 then raise exception 'Investigation audit lineage is incomplete'; end if;
end $$;

select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.constraint_investigations) or exists(select 1 from public.investigation_evidence) or exists(select 1 from public.causal_mechanisms) or exists(select 1 from public.intervention_options) or exists(select 1 from public.investigation_recommendations) then raise exception 'Internal Stage 5C records leaked to a client'; end if;
  update public.investigation_recommendations set status='approved_for_architecture'; if found then raise exception 'Client approved an internal recommendation'; end if;
end $$;

select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001') then raise exception 'Cross-tenant investigation read succeeded'; end if;
  begin insert into public.investigation_evidence(organization_id,investigation_id,statement_type,evidence_role,source_type,statement)
    values('f7010000-0000-4000-8000-000000000001',(select id from public.constraint_investigations where organization_id='f7010000-0000-4000-8000-000000000001'),'observed_fact','supporting','analyst_observation','Cross-tenant evidence');
    raise exception 'Cross-tenant evidence link succeeded';
  exception when insufficient_privilege or not_null_violation then null; end;
end $$;

select set_config('request.jwt.claim.sub','f7000000-0000-4000-8000-000000000004',true);
do $$ begin if exists(select 1 from public.constraint_investigations) then raise exception 'Suspended user read an investigation'; end if; end $$;
reset role;

rollback;
select 'Stage 5C synthetic investigation, causal context, intervention, recommendation, RLS, audit, and human-review assertions passed (fixtures rolled back)' as result;
