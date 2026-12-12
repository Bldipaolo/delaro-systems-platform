-- Run with an administrative connection. Synthetic fixtures are rolled back.
begin;

insert into auth.users(id,email) values
  ('f8100000-0000-4000-8000-000000000001','stage6a-signal-admin@example.invalid'),
  ('f8100000-0000-4000-8000-000000000002','stage6a-signal-client@example.invalid'),
  ('f8100000-0000-4000-8000-000000000003','stage6a-signal-foreign@example.invalid');
insert into public.organizations(id,name) values
  ('f8110000-0000-4000-8000-000000000001','Stage 6A signal tenant'),
  ('f8110000-0000-4000-8000-000000000002','Stage 6A signal foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('f8120000-0000-4000-8000-000000000001','f8110000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('f8120000-0000-4000-8000-000000000002','f8110000-0000-4000-8000-000000000001','f8100000-0000-4000-8000-000000000002','client_admin','active'),
  ('f8120000-0000-4000-8000-000000000003','f8110000-0000-4000-8000-000000000002','f8100000-0000-4000-8000-000000000003','delaro_admin','active');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
insert into public.measurement_sources(id,organization_id,name,provider_type,connection_mode,status)
values('f8130000-0000-4000-8000-000000000001','f8110000-0000-4000-8000-000000000001','Synthetic CRM source','api','pull','healthy');
insert into public.operational_signal_rules(
  id,organization_id,name,signal_type,entity_type,measurement_source_id,detection_method,
  current_window_minutes,reference_window_minutes,minimum_current_samples,minimum_reference_samples
) values(
  'f8140000-0000-4000-8000-000000000001','f8110000-0000-4000-8000-000000000001','Synthetic source health',
  'source_degraded','measurement_source','f8130000-0000-4000-8000-000000000001','source_health',60,1440,1,1
);
insert into public.incident_response_policies(
  id,organization_id,name,category,signal_type,measurement_source_id,recurrence_window_minutes,
  move_to_monitoring_on_recovery,auto_resolution_enabled,recovery_evidence_count
) values(
  'f8150000-0000-4000-8000-000000000001','f8110000-0000-4000-8000-000000000001','Synthetic source recovery',
  'source_outage','source_degraded','f8130000-0000-4000-8000-000000000001',60,true,true,2
);
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
insert into public.operational_signals(
  id,organization_id,rule_id,identity_key,signal_type,entity_type,measurement_source_id,title,business_summary,
  detection_method,severity,confidence,current_window_start,current_window_end,current_sample_size,
  reference_sample_size,consecutive_periods,first_detected_at,last_observed_at
) values(
  'f8160000-0000-4000-8000-000000000001','f8110000-0000-4000-8000-000000000001','f8140000-0000-4000-8000-000000000001',
  repeat('6',64),'source_degraded','measurement_source','f8130000-0000-4000-8000-000000000001',
  'CRM source unavailable','CRM measurements are delayed.','source_health','high','high',clock_timestamp()-interval '20 minutes',
  clock_timestamp(),3,6,3,clock_timestamp()-interval '20 minutes',clock_timestamp()
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000001',true);
do $$ begin if not exists(select 1 from public.consultant_action_center('f8110000-0000-4000-8000-000000000001') where kind='signal') then raise exception 'Missing material signal'; end if; end $$;
do $$ declare first_id uuid; retry_id uuid;
begin
  select public.open_incident_from_signal(
    'f8110000-0000-4000-8000-000000000001','f8160000-0000-4000-8000-000000000001','source_outage','high',
    'CRM synchronization unavailable','CRM synchronization is delayed while Delaro investigates.',
    'f8120000-0000-4000-8000-000000000001'
  ) into first_id;
  select public.open_incident_from_signal(
    'f8110000-0000-4000-8000-000000000001','f8160000-0000-4000-8000-000000000001','source_outage','high',
    'CRM synchronization unavailable','CRM synchronization is delayed while Delaro investigates.',
    'f8120000-0000-4000-8000-000000000001'
  ) into retry_id;
  if first_id is distinct from retry_id then raise exception 'Active-condition deduplication created another incident'; end if;
  if (select count(*) from public.incidents where organization_id='f8110000-0000-4000-8000-000000000001')<>1 then
    raise exception 'Signal retry created a duplicate incident';
  end if;
  if (select count(*) from public.incident_signal_links where incident_id=first_id)<>1 then
    raise exception 'Signal retry created duplicate evidence links';
  end if;
end $$;

do $$ begin if exists(select 1 from public.consultant_action_center('f8110000-0000-4000-8000-000000000001') where kind='signal') then raise exception 'Duplicate incident signal'; end if; end $$;
do $$ begin if not exists(select 1 from public.consultant_action_center('f8110000-0000-4000-8000-000000000001') where kind='incident' and priority=1) then raise exception 'Missing high priority incident'; end if; end $$;
update public.incidents set status='acknowledged' where organization_id='f8110000-0000-4000-8000-000000000001';
update public.incidents set status='investigating' where organization_id='f8110000-0000-4000-8000-000000000001';
update public.incidents set status='resolved' where organization_id='f8110000-0000-4000-8000-000000000001';
do $$ declare original_id uuid; reopened_id uuid;
begin
  select id into original_id from public.incidents where organization_id='f8110000-0000-4000-8000-000000000001';
  select public.open_incident_from_signal(
    'f8110000-0000-4000-8000-000000000001','f8160000-0000-4000-8000-000000000001','source_outage','high',
    'CRM synchronization unavailable','CRM synchronization is delayed while Delaro investigates.',
    'f8120000-0000-4000-8000-000000000001'
  ) into reopened_id;
  if original_id is distinct from reopened_id then raise exception 'Configured recurrence failed to reopen the incident'; end if;
  if not exists(select 1 from public.incidents where id=reopened_id and status='open' and recurrence_count=1) then
    raise exception 'Incident recurrence history was not preserved';
  end if;
end $$;
update public.incidents set status='acknowledged' where organization_id='f8110000-0000-4000-8000-000000000001';
update public.incidents set status='investigating' where organization_id='f8110000-0000-4000-8000-000000000001';
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$ declare target_id uuid; result text;
begin
  select id into target_id from public.incidents where organization_id='f8110000-0000-4000-8000-000000000001';
  select public.record_incident_recovery(
    'f8110000-0000-4000-8000-000000000001',target_id,'source_healthy','sync-run-001',
    'First synthetic source synchronization succeeded.',clock_timestamp(),null
  ) into result;
  if result<>'monitoring' then raise exception 'First recovery evidence did not begin monitoring: %',result; end if;
  select public.record_incident_recovery(
    'f8110000-0000-4000-8000-000000000001',target_id,'source_healthy','sync-run-001',
    'Duplicate delivery.',clock_timestamp(),null
  ) into result;
  if result<>'monitoring' then raise exception 'Duplicate recovery delivery changed state: %',result; end if;
  select public.record_incident_recovery(
    'f8110000-0000-4000-8000-000000000001',target_id,'source_healthy','sync-run-002',
    'Second synthetic source synchronization succeeded.',clock_timestamp(),null
  ) into result;
  if result<>'resolved' then raise exception 'Configured recovery evidence did not resolve incident: %',result; end if;
  if (select count(*) from public.incident_recovery_observations where incident_id=target_id)<>2 then
    raise exception 'Recovery evidence deduplication failed';
  end if;
  if exists(select 1 from public.incidents where id=target_id and status='closed') then
    raise exception 'Recovery automation closed an incident';
  end if;
  begin update public.incidents set status='closed' where id=target_id;
    raise exception 'Direct service-role close bypassed the recovery boundary';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000002',true);
do $$ begin
  begin perform public.open_incident_from_signal(
    'f8110000-0000-4000-8000-000000000001','f8160000-0000-4000-8000-000000000001','source_outage','high',
    'Client attempt','Client attempt','f8120000-0000-4000-8000-000000000001');
    raise exception 'Client opened an incident';
  exception when insufficient_privilege then null; end;
  if exists(select 1 from public.incident_recovery_observations) then raise exception 'Client read recovery evidence'; end if;
end $$;

select set_config('request.jwt.claim.sub','f8100000-0000-4000-8000-000000000003',true);
do $$ begin
  begin perform public.open_incident_from_signal(
    'f8110000-0000-4000-8000-000000000001','f8160000-0000-4000-8000-000000000001','source_outage','high',
    'Cross tenant attempt','Cross tenant attempt','f8120000-0000-4000-8000-000000000003');
    raise exception 'Foreign tenant opened an incident';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

rollback;
select 'Stage 6A signal deduplication, recurrence, recovery evidence, conservative auto-resolution, and authorization assertions passed (fixtures rolled back)' as result;
