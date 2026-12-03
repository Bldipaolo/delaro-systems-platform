-- Run with an administrative connection. Every fixture is rolled back.
begin;

insert into auth.users(id,email) values
  ('e6000000-0000-4000-8000-000000000001','stage5b-internal@example.invalid'),
  ('e6000000-0000-4000-8000-000000000002','stage5b-client@example.invalid'),
  ('e6000000-0000-4000-8000-000000000003','stage5b-foreign@example.invalid'),
  ('e6000000-0000-4000-8000-000000000004','stage5b-suspended@example.invalid');
insert into public.organizations(id,name) values
  ('e6010000-0000-4000-8000-000000000001','Stage 5B tenant'),
  ('e6010000-0000-4000-8000-000000000002','Stage 5B foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('e6020000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','e6000000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('e6020000-0000-4000-8000-000000000002','e6010000-0000-4000-8000-000000000001','e6000000-0000-4000-8000-000000000002','client_admin','active'),
  ('e6020000-0000-4000-8000-000000000003','e6010000-0000-4000-8000-000000000002','e6000000-0000-4000-8000-000000000003','client_admin','active'),
  ('e6020000-0000-4000-8000-000000000004','e6010000-0000-4000-8000-000000000001','e6000000-0000-4000-8000-000000000004','client_admin','suspended');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000001',true);
insert into public.operational_areas(id,organization_id,name)
values('e6030000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','Order operations');
insert into public.processes(id,organization_id,operational_area_id,name,status)
values('e6040000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','e6030000-0000-4000-8000-000000000001','Order intake','active');
insert into public.measurement_sources(id,organization_id,name,provider_type,connection_mode,status) values
  ('e6050000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','Order source A','api','push','healthy'),
  ('e6050000-0000-4000-8000-000000000002','e6010000-0000-4000-8000-000000000001','Order source B','api','push','healthy');
insert into public.operational_signal_rules(
  id,organization_id,name,signal_type,entity_type,measurement_source_id,detection_method,
  current_window_minutes,reference_window_minutes,minimum_current_samples,minimum_reference_samples,minimum_consecutive_periods
) values
  ('e6060000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','Source A health','source_degraded','measurement_source','e6050000-0000-4000-8000-000000000001','source_health',60,1440,1,1,1),
  ('e6060000-0000-4000-8000-000000000002','e6010000-0000-4000-8000-000000000001','Source B health','source_degraded','measurement_source','e6050000-0000-4000-8000-000000000002','source_health',60,1440,1,1,1);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
insert into public.operational_signals(
  id,organization_id,rule_id,identity_key,signal_type,entity_type,measurement_source_id,process_id,operational_area_id,
  title,business_summary,detection_method,severity,confidence,current_window_start,current_window_end,
  current_sample_size,reference_sample_size,consecutive_periods,first_detected_at,last_observed_at
) values
  ('e6070000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','e6060000-0000-4000-8000-000000000001',repeat('c',64),'source_degraded','measurement_source','e6050000-0000-4000-8000-000000000001','e6040000-0000-4000-8000-000000000001','e6030000-0000-4000-8000-000000000001','Order source A degraded','Source A remained degraded during the evidence window.','source_health','high','high',clock_timestamp()-interval '2 days',clock_timestamp(),4,8,3,clock_timestamp()-interval '2 days',clock_timestamp()),
  ('e6070000-0000-4000-8000-000000000002','e6010000-0000-4000-8000-000000000001','e6060000-0000-4000-8000-000000000002',repeat('d',64),'source_degraded','measurement_source','e6050000-0000-4000-8000-000000000002','e6040000-0000-4000-8000-000000000001','e6030000-0000-4000-8000-000000000001','Order source B degraded','Source B remained degraded during the same evidence window.','source_health','medium','high',clock_timestamp()-interval '2 days',clock_timestamp(),4,8,3,clock_timestamp()-interval '2 days',clock_timestamp());
insert into public.constraint_hypotheses(
  id,organization_id,cluster_key,title,summary,status,confidence,confidence_score,score_components,
  operational_area_id,process_id,current_window_start,current_window_end,supporting_signal_count,unknowns,investigation_suggestions
) values
  ('e6080000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001',repeat('e',64),'Order intake constraint candidate','Related operating signals are concentrated in order intake; this association does not establish cause.','candidate','moderate',66,'{"evidenceStrength":17,"economicRelevance":0}'::jsonb,'e6030000-0000-4000-8000-000000000001','e6040000-0000-4000-8000-000000000001',clock_timestamp()-interval '2 days',clock_timestamp(),2,array['Workload has not been compared'],array['Compare timing and workload']),
  ('e6080000-0000-4000-8000-000000000002','e6010000-0000-4000-8000-000000000001',repeat('f',64),'Rejected test candidate','This second candidate exists to test rejected and reopened lifecycle history.','candidate','low',35,'{"evidenceStrength":9,"economicRelevance":0}'::jsonb,'e6030000-0000-4000-8000-000000000001','e6040000-0000-4000-8000-000000000001',clock_timestamp()-interval '2 days',clock_timestamp(),1,array['Independent support is missing'],array['Collect another source']);
insert into public.constraint_hypothesis_signal_links(organization_id,hypothesis_id,signal_id,evidence_role,rationale,relevance_score) values
  ('e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001','e6070000-0000-4000-8000-000000000001','supporting','Source A overlaps the mapped process and evidence window.',80),
  ('e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001','e6070000-0000-4000-8000-000000000002','supporting','Source B independently overlaps the mapped process and evidence window.',75),
  ('e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000002','e6070000-0000-4000-8000-000000000001','supporting','Single-source support for lifecycle testing only.',50);
do $$ begin
  begin
    update public.constraint_hypotheses set status='confirmed'
      where id='e6080000-0000-4000-8000-000000000001';
    raise exception 'Automated writer confirmed a hypothesis';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.constraint_hypotheses(organization_id,cluster_key,title,summary,status)
    values('e6010000-0000-4000-8000-000000000001',repeat('0',64),'Invalid automatic diagnosis','Automated writers must never create a confirmed diagnosis.','confirmed');
    raise exception 'Automated writer inserted a confirmed hypothesis';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.constraint_hypotheses) then raise exception 'Internal hypothesis leaked to client'; end if;
  if exists(select 1 from public.constraint_hypothesis_signal_links) then raise exception 'Hypothesis signal links leaked to client'; end if;
  if exists(select 1 from public.constraint_hypothesis_evidence) then raise exception 'Hypothesis evidence leaked to client'; end if;
  if exists(select 1 from public.constraint_hypothesis_events) then raise exception 'Hypothesis audit history leaked to client'; end if;
  update public.constraint_hypotheses set status='rejected' where id='e6080000-0000-4000-8000-000000000001';
  if found then raise exception 'Client changed a constraint hypothesis'; end if;
end $$;

select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.constraint_hypotheses) then raise exception 'Cross-tenant hypothesis read succeeded'; end if;
  if exists(select 1 from public.constraint_hypothesis_events) then raise exception 'Cross-tenant hypothesis history read succeeded'; end if;
end $$;

select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000004',true);
do $$ begin
  if exists(select 1 from public.constraint_hypotheses) then raise exception 'Suspended member read a constraint hypothesis'; end if;
end $$;

select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000001',true);
do $$ begin
  if (select count(*) from public.constraint_hypotheses)<>2 then raise exception 'Internal reviewer cannot read the review queue'; end if;
  begin
    insert into public.constraint_hypotheses(organization_id,cluster_key,title,summary,status)
    values('e6010000-0000-4000-8000-000000000001',repeat('e',64),'Duplicate candidate','Duplicate cluster identity must be rejected.','candidate');
    raise exception 'Duplicate cluster candidate was accepted';
  exception when unique_violation then null;
  end;
  begin
    update public.constraint_hypotheses set status='supported' where id='e6080000-0000-4000-8000-000000000001';
    raise exception 'Candidate skipped investigation and moved directly to supported';
  exception when check_violation or insufficient_privilege then null;
  end;
end $$;

insert into public.constraint_hypothesis_evidence(
  id,organization_id,hypothesis_id,evidence_kind,source_type,note,verification_state
) values (
  'e6090000-0000-4000-8000-000000000001','e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001',
  'counterevidence','analyst_note','Comparable orders did not show the same delay in a separate review sample.','observed'
);
do $$ begin
  if not exists(select 1 from public.constraint_hypothesis_evidence where id='e6090000-0000-4000-8000-000000000001' and created_by_membership_id='e6020000-0000-4000-8000-000000000001') then
    raise exception 'Analyst evidence attribution was not database-derived';
  end if;
  begin
    update public.constraint_hypothesis_evidence set note='Changed evidence' where id='e6090000-0000-4000-8000-000000000001';
    raise exception 'Append-only evidence was changed';
  exception when check_violation or insufficient_privilege then null;
  end;
end $$;

update public.constraint_hypotheses set status='investigating' where id='e6080000-0000-4000-8000-000000000001';
update public.constraint_hypotheses set status='supported' where id='e6080000-0000-4000-8000-000000000001';
do $$ begin
  begin
    update public.constraint_hypotheses set status='confirmed' where id='e6080000-0000-4000-8000-000000000001';
    raise exception 'Supported hypothesis confirmed without an attributed formal constraint';
  exception when check_violation then null;
  end;
end $$;

select public.confirm_constraint_hypothesis(
  'e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001',null,
  'Order intake is constrained during the reviewed operating window.','high','frequent'
);
do $$ begin
  if not exists(
    select 1 from public.constraint_hypotheses hypothesis
    join public.process_constraints formal_constraint on formal_constraint.id=hypothesis.linked_constraint_id and formal_constraint.organization_id=hypothesis.organization_id
    where hypothesis.id='e6080000-0000-4000-8000-000000000001' and hypothesis.status='confirmed'
      and hypothesis.confirmed_by_membership_id='e6020000-0000-4000-8000-000000000001'
      and formal_constraint.source_hypothesis_id=hypothesis.id
      and formal_constraint.confirmed_by_membership_id='e6020000-0000-4000-8000-000000000001'
      and formal_constraint.client_visible=false
  ) then raise exception 'Confirmed constraint did not preserve human attribution or private visibility'; end if;
  if (select count(*) from public.constraint_signal_links where constraint_id=(select linked_constraint_id from public.constraint_hypotheses where id='e6080000-0000-4000-8000-000000000001'))<>2 then
    raise exception 'Supporting signal lineage was not copied to the formal constraint';
  end if;
end $$;

do $$ begin
  begin
    perform public.promote_constraint_hypothesis_to_opportunity(
      'e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001','Order intake improvement','Order intake',
      'The reviewed operating window shows persistent intake friction.','', '',3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,'Medium'::public.evidence_quality
    );
    raise exception 'Opportunity was created without a business consequence';
  exception when check_violation then null;
  end;
end $$;

select public.promote_constraint_hypothesis_to_opportunity(
  'e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001','Order intake improvement','Order intake',
  'The reviewed operating window shows persistent intake friction.','The confirmed cause requires further validation.',
  'Order processing is delayed and requires manual review before downstream work can begin.',4::smallint,4::smallint,4::smallint,3::smallint,3::smallint,2::smallint,2::smallint,2::smallint,'Medium'::public.evidence_quality
);
do $$ begin
  if not exists(
    select 1 from public.opportunities opportunity
    join public.constraint_hypotheses hypothesis on hypothesis.opportunity_id=opportunity.id and hypothesis.organization_id=opportunity.organization_id
    where hypothesis.id='e6080000-0000-4000-8000-000000000001'
      and opportunity.source_hypothesis_id=hypothesis.id
      and opportunity.promoted_by_membership_id='e6020000-0000-4000-8000-000000000001'
      and opportunity.estimated_annual_value is null
      and opportunity.status='Investigate'
  ) then raise exception 'Opportunity promotion lost provenance, introduced value, or skipped investigation'; end if;
  begin
    perform public.promote_constraint_hypothesis_to_opportunity(
      'e6010000-0000-4000-8000-000000000001','e6080000-0000-4000-8000-000000000001','Duplicate opportunity','Order intake',
      'This duplicate must not be created in the opportunity model.','', 'Duplicate consequence must remain blocked.',3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,3::smallint,'Low'::public.evidence_quality
    );
    raise exception 'Duplicate opportunity promotion was accepted';
  exception when unique_violation then null;
  end;
end $$;

update public.constraint_hypotheses set status='rejected' where id='e6080000-0000-4000-8000-000000000002';
update public.constraint_hypotheses set status='investigating' where id='e6080000-0000-4000-8000-000000000002';
do $$ begin
  if (select count(*) from public.constraint_hypothesis_events where hypothesis_id='e6080000-0000-4000-8000-000000000002' and event_type in ('rejected','reopened'))<>2 then
    raise exception 'Rejected and reopened lifecycle events were not retained';
  end if;
end $$;

select set_config('request.jwt.claim.sub','e6000000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.constraint_hypotheses) then raise exception 'Confirmed hypothesis became client-readable'; end if;
  if exists(select 1 from public.process_constraints) then raise exception 'Unpublished confirmed constraint became client-readable'; end if;
  if exists(select 1 from public.opportunities) then raise exception 'Private opportunity became client-readable'; end if;
end $$;
reset role;

rollback;
select 'Stage 5B tenant isolation, review lifecycle, immutable evidence, confirmation, provenance, and conservative opportunity assertions passed (fixtures rolled back)' as result;
