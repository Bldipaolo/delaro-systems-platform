-- Run with an administrative connection. No external messages are sent.
begin;

insert into auth.users(id,email) values
  ('f8200000-0000-4000-8000-000000000001','stage6a-alert-owner@example.invalid'),
  ('f8200000-0000-4000-8000-000000000002','stage6a-alert-backup@example.invalid'),
  ('f8200000-0000-4000-8000-000000000003','stage6a-alert-client@example.invalid'),
  ('f8200000-0000-4000-8000-000000000004','stage6a-alert-foreign@example.invalid');
insert into public.organizations(id,name) values
  ('f8210000-0000-4000-8000-000000000001','Stage 6A alert tenant'),
  ('f8210000-0000-4000-8000-000000000002','Stage 6A alert foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('f8220000-0000-4000-8000-000000000001','f8210000-0000-4000-8000-000000000001','f8200000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('f8220000-0000-4000-8000-000000000002','f8210000-0000-4000-8000-000000000001','f8200000-0000-4000-8000-000000000002','delaro_consultant','active'),
  ('f8220000-0000-4000-8000-000000000003','f8210000-0000-4000-8000-000000000001','f8200000-0000-4000-8000-000000000003','client_admin','active'),
  ('f8220000-0000-4000-8000-000000000004','f8210000-0000-4000-8000-000000000002','f8200000-0000-4000-8000-000000000004','delaro_admin','active');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8200000-0000-4000-8000-000000000001',true);
insert into public.incident_alert_rules(
  id,organization_id,name,channel,audience,trigger_event,minimum_severity,recipient_type,recipient_membership_id,unacknowledged_minutes
) values
  ('f8230000-0000-4000-8000-000000000001','f8210000-0000-4000-8000-000000000001','Owner incident inbox','in_app','internal','opened','high','membership','f8220000-0000-4000-8000-000000000001',null),
  ('f8230000-0000-4000-8000-000000000002','f8210000-0000-4000-8000-000000000001','Backup escalation email','email','internal','unacknowledged','high','membership','f8220000-0000-4000-8000-000000000002',5),
  ('f8230000-0000-4000-8000-000000000003','f8210000-0000-4000-8000-000000000001','Client opened notice','in_app','client','opened','high','membership','f8220000-0000-4000-8000-000000000003',null),
  ('f8230000-0000-4000-8000-000000000004','f8210000-0000-4000-8000-000000000001','Client recurrence notice','in_app','client','reopened','high','membership','f8220000-0000-4000-8000-000000000003',null),
  ('f8230000-0000-4000-8000-000000000005','f8210000-0000-4000-8000-000000000001','Client recovery notice','in_app','client','recovery_observed','high','membership','f8220000-0000-4000-8000-000000000003',null),
  ('f8230000-0000-4000-8000-000000000006','f8210000-0000-4000-8000-000000000001','Client resolution notice','in_app','client','resolved','high','membership','f8220000-0000-4000-8000-000000000003',null),
  ('f8230000-0000-4000-8000-000000000007','f8210000-0000-4000-8000-000000000001','Client severity notice','in_app','client','severity_changed','high','membership','f8220000-0000-4000-8000-000000000003',null);

insert into public.incidents(
  id,organization_id,title,client_summary,severity,category,source_type,owner_membership_id,
  client_visibility,first_detected_at,detected_at
) values(
  'f8240000-0000-4000-8000-000000000001','f8210000-0000-4000-8000-000000000001','Synthetic queue interruption',
  'Processing is delayed while Delaro investigates.','high','processing_backlog','manual',
  'f8220000-0000-4000-8000-000000000001','client_visible',
  clock_timestamp()-interval '10 minutes',clock_timestamp()-interval '10 minutes'
);
insert into public.incident_internal_details(organization_id,incident_id,internal_description,root_cause_status,root_cause_summary)
values(
  'f8210000-0000-4000-8000-000000000001','f8240000-0000-4000-8000-000000000001',
  'Private diagnostic: database password rotation may be involved.','under_investigation',
  'Unconfirmed internal database diagnostic.'
);
do $$ begin
  if (select count(*) from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001' and alert_type='opened' and audience='internal')<>1 then
    raise exception 'Opened incident did not create exactly one inbox alert';
  end if;
  if not exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='opened' and audience='client' and message='Processing is delayed while Delaro investigates.') then
    raise exception 'Opened client alert did not use the reviewed client-safe incident summary';
  end if;
end $$;
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
insert into public.incident_events(organization_id,incident_id,event_type,summary,to_status,to_severity)
values('f8210000-0000-4000-8000-000000000001','f8240000-0000-4000-8000-000000000001','opened','Duplicate synthetic opened event.','open','high');
do $$ declare first_count integer; second_count integer;
begin
  if (select count(*) from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001' and alert_type='opened' and audience='internal')<>1
    or (select count(*) from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001' and alert_type='opened' and audience='client')<>1 then
    raise exception 'Duplicate incident event bypassed alert deduplication';
  end if;
  select public.queue_due_incident_escalations(clock_timestamp()) into first_count;
  select public.queue_due_incident_escalations(clock_timestamp()) into second_count;
  if first_count<>1 or second_count<>0 then raise exception 'Escalation deduplication failed: %, %',first_count,second_count; end if;
  if (select count(*) from public.incident_alerts where alert_type='unacknowledged' and channel='email')<>1 then
    raise exception 'Unacknowledged escalation was not queued exactly once';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8200000-0000-4000-8000-000000000001',true);
update public.incidents set severity='critical' where id='f8240000-0000-4000-8000-000000000001';
update public.incidents set status='acknowledged' where id='f8240000-0000-4000-8000-000000000001';
update public.incidents set status='investigating' where id='f8240000-0000-4000-8000-000000000001';
update public.incidents set status='monitoring' where id='f8240000-0000-4000-8000-000000000001';
insert into public.incident_client_updates(
  id,organization_id,incident_id,update_type,title,summary,created_by_membership_id
) values(
  'f8250000-0000-4000-8000-000000000001','f8210000-0000-4000-8000-000000000001',
  'f8240000-0000-4000-8000-000000000001','monitoring','Recovery observed',
  'The queue is processing normally again. Delaro is monitoring stability.',
  'f8220000-0000-4000-8000-000000000001'
);
update public.incident_client_updates set publication_status='published'
where id='f8250000-0000-4000-8000-000000000001';
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
insert into public.incident_events(organization_id,incident_id,event_type,summary,to_status,occurred_at)
values(
  'f8210000-0000-4000-8000-000000000001','f8240000-0000-4000-8000-000000000001',
  'recovery_observed','Synthetic recovery evidence observed.','monitoring',clock_timestamp()
);
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8200000-0000-4000-8000-000000000001',true);
update public.incidents set status='resolved' where id='f8240000-0000-4000-8000-000000000001';
update public.incidents set status='open' where id='f8240000-0000-4000-8000-000000000001';
do $$ begin
  if not exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='severity_changed' and audience='client'
    and message='The client-visible severity for this incident is now Critical. Delaro is continuing to monitor the response.') then
    raise exception 'Client-safe severity-change alert was not generated';
  end if;
  if not exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='recovery_observed' and audience='client'
    and message='The queue is processing normally again. Delaro is monitoring stability.') then
    raise exception 'Published monitoring update did not take precedence for recovery alert';
  end if;
  if not exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='resolved' and audience='client'
    and message='This incident has been resolved and normal operation has been restored.') then
    raise exception 'Lifecycle-aware resolved alert was not generated';
  end if;
  if exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='resolved' and message ilike '%investigat%') then
    raise exception 'Resolved alert reused stale investigating language';
  end if;
  if not exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and alert_type='reopened' and audience='client'
    and message='This issue has recurred. Processing is delayed while Delaro investigates.') then
    raise exception 'Lifecycle-aware recurrence alert was not generated';
  end if;
  if exists(select 1 from public.incident_alerts where incident_id='f8240000-0000-4000-8000-000000000001'
    and audience='client' and message ilike '%database%') then
    raise exception 'Internal diagnostics leaked into client alert copy';
  end if;
end $$;
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$ declare claimed record;
begin
  select * into claimed from public.claim_due_incident_email_alerts(5);
  if claimed.alert_id is null or claimed.recipient_email<>'stage6a-alert-backup@example.invalid'
    or claimed.attempt<>1 then
    raise exception 'Email delivery worker did not atomically claim the expected alert';
  end if;
  if not exists(select 1 from public.incident_alerts where id=claimed.alert_id and status='delivering' and delivery_attempt_count=1) then
    raise exception 'Claimed email alert did not enter delivering state';
  end if;
end $$;
select public.record_incident_alert_delivery(
  (select id from public.incident_alerts where alert_type='unacknowledged' and channel='email'),
  'delivered','synthetic-email-adapter','synthetic-provider-reference',null,null
);
do $$ begin
  if not exists(select 1 from public.incident_alerts where alert_type='unacknowledged' and status='delivered' and delivered_at is not null) then
    raise exception 'Alert delivery status was not recorded';
  end if;
  if (select count(*) from public.incident_alert_deliveries where provider='synthetic-email-adapter')<>1 then
    raise exception 'Alert delivery audit is incomplete';
  end if;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8200000-0000-4000-8000-000000000003',true);
do $$ declare client_alert uuid;
begin
  if (select count(*) from public.incident_alerts)<>5 then raise exception 'Client alert visibility count was unexpected'; end if;
  select id into client_alert from public.incident_alerts;
  update public.incident_alerts set read_at=clock_timestamp() where id=client_alert;
  begin update public.incident_alerts set message='Mutated message' where id=client_alert;
    raise exception 'Client changed alert content';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','f8200000-0000-4000-8000-000000000004',true);
do $$ begin
  if exists(select 1 from public.incident_alerts where organization_id='f8210000-0000-4000-8000-000000000001') then
    raise exception 'Foreign tenant read incident alerts';
  end if;
end $$;
reset role;

rollback;
select 'Stage 6A in-app/email alert generation, atomic delivery claim, escalation, deduplication, client-safe content, delivery audit, and tenant isolation passed (fixtures rolled back; no external message sent)' as result;
