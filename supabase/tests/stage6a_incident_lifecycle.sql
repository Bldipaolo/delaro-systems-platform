-- Run with an administrative connection. Synthetic fixtures are rolled back.
begin;

insert into auth.users(id,email) values
  ('f8000000-0000-4000-8000-000000000001','stage6a-admin@example.invalid'),
  ('f8000000-0000-4000-8000-000000000002','stage6a-consultant@example.invalid'),
  ('f8000000-0000-4000-8000-000000000003','stage6a-client@example.invalid'),
  ('f8000000-0000-4000-8000-000000000004','stage6a-foreign@example.invalid'),
  ('f8000000-0000-4000-8000-000000000005','stage6a-suspended@example.invalid');
insert into public.organizations(id,name) values
  ('f8010000-0000-4000-8000-000000000001','Stage 6A synthetic tenant'),
  ('f8010000-0000-4000-8000-000000000002','Stage 6A foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('f8020000-0000-4000-8000-000000000001','f8010000-0000-4000-8000-000000000001','f8000000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('f8020000-0000-4000-8000-000000000002','f8010000-0000-4000-8000-000000000001','f8000000-0000-4000-8000-000000000002','delaro_consultant','active'),
  ('f8020000-0000-4000-8000-000000000003','f8010000-0000-4000-8000-000000000001','f8000000-0000-4000-8000-000000000003','client_admin','active'),
  ('f8020000-0000-4000-8000-000000000004','f8010000-0000-4000-8000-000000000002','f8000000-0000-4000-8000-000000000004','delaro_admin','active'),
  ('f8020000-0000-4000-8000-000000000005','f8010000-0000-4000-8000-000000000001','f8000000-0000-4000-8000-000000000005','delaro_admin','suspended');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000001',true);

do $$ begin
  begin
    insert into public.incidents(organization_id,title,client_summary,severity,category,source_type)
    values('f8010000-0000-4000-8000-000000000001','Unowned critical issue','Service availability is affected.','critical','integration_failure','manual');
    raise exception 'Critical incident opened without an owner';
  exception when check_violation then null; end;
end $$;

insert into public.incidents(
  id,organization_id,title,client_summary,severity,category,source_type,owner_membership_id
) values (
  'f8030000-0000-4000-8000-000000000001','f8010000-0000-4000-8000-000000000001',
  'Synthetic synchronization interruption','Synchronization is delayed while Delaro investigates.',
  'high','integration_failure','manual','f8020000-0000-4000-8000-000000000001'
);
insert into public.incident_internal_details(organization_id,incident_id,internal_description)
values('f8010000-0000-4000-8000-000000000001','f8030000-0000-4000-8000-000000000001','Synthetic internal diagnostic context.');

do $$ begin
  if not exists(select 1 from public.incidents where id='f8030000-0000-4000-8000-000000000001'
    and reference='INC-000001' and created_by_membership_id='f8020000-0000-4000-8000-000000000001'
    and owner_assigned_by_membership_id='f8020000-0000-4000-8000-000000000001') then
    raise exception 'Incident reference or actor attribution was not database-derived';
  end if;
  begin
    update public.incidents set status='resolved' where id='f8030000-0000-4000-8000-000000000001';
    raise exception 'Invalid open-to-resolved transition succeeded';
  exception when check_violation then null; end;
end $$;

update public.incidents set client_visibility='client_visible' where id='f8030000-0000-4000-8000-000000000001';
insert into public.incident_client_updates(id,organization_id,incident_id,update_type,title,summary,created_by_membership_id)
values('f8040000-0000-4000-8000-000000000001','f8010000-0000-4000-8000-000000000001',
  'f8030000-0000-4000-8000-000000000001','investigating','Investigating',
  'Delaro is investigating delayed synchronization. No data-loss evidence has been observed.',
  'f8020000-0000-4000-8000-000000000002');
update public.incident_client_updates set publication_status='published'
where id='f8040000-0000-4000-8000-000000000001';

insert into public.incident_notes(id,organization_id,incident_id,note_type,note,actor_membership_id)
values('f8050000-0000-4000-8000-000000000001','f8010000-0000-4000-8000-000000000001',
  'f8030000-0000-4000-8000-000000000001','investigation','Synthetic response note.',
  'f8020000-0000-4000-8000-000000000002');
do $$ begin
  begin update public.incident_notes set note='Mutated note' where id='f8050000-0000-4000-8000-000000000001';
    raise exception 'Append-only incident note changed';
  exception when insufficient_privilege then null; end;
end $$;

update public.incidents set owner_membership_id='f8020000-0000-4000-8000-000000000002'
where id='f8030000-0000-4000-8000-000000000001';
update public.incidents set status='acknowledged' where id='f8030000-0000-4000-8000-000000000001';
update public.incidents set status='investigating' where id='f8030000-0000-4000-8000-000000000001';
update public.incidents set status='mitigating' where id='f8030000-0000-4000-8000-000000000001';
insert into public.incident_mitigations(id,organization_id,incident_id,action_taken,reason,observed_result,actor_membership_id)
values('f8060000-0000-4000-8000-000000000001','f8010000-0000-4000-8000-000000000001',
  'f8030000-0000-4000-8000-000000000001','Recorded a synthetic manual fallback.','Contain the synthetic delay.',
  'The synthetic queue stabilized.','f8020000-0000-4000-8000-000000000001');
update public.incidents set status='monitoring' where id='f8030000-0000-4000-8000-000000000001';
update public.incidents set status='resolved' where id='f8030000-0000-4000-8000-000000000001';
update public.incidents set status='closed' where id='f8030000-0000-4000-8000-000000000001';

do $$ begin
  if (select count(*) from public.incident_events where incident_id='f8030000-0000-4000-8000-000000000001') < 11 then
    raise exception 'Incident audit timeline is incomplete';
  end if;
  if not exists(select 1 from public.incidents where id='f8030000-0000-4000-8000-000000000001'
    and status='closed' and acknowledged_at is not null and investigation_started_at is not null
    and mitigated_at is not null and resolved_at is not null and closed_at is not null) then
    raise exception 'Incident lifecycle timestamps are incomplete';
  end if;
end $$;

reset role;
set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$ begin
  begin update public.incidents set status='open' where id='f8030000-0000-4000-8000-000000000001';
    raise exception 'Service role bypassed governed incident transition';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.incidents) then raise exception 'Client read internal incident records'; end if;
  if exists(select 1 from public.incident_internal_details) then raise exception 'Client read incident diagnostics'; end if;
  if (select count(*) from public.client_incidents where incident_id='f8030000-0000-4000-8000-000000000001')<>1 then
    raise exception 'Client-safe incident publication is unavailable';
  end if;
  if (select count(*) from public.client_incident_updates where update_id='f8040000-0000-4000-8000-000000000001')<>1 then
    raise exception 'Reviewed client update is unavailable';
  end if;
  if (select count(*) from public.system_events where incident_id='f8030000-0000-4000-8000-000000000001'
    and event_type in ('incident_acknowledged','incident_resolved'))<>2 then
    raise exception 'Client-safe incident milestones are missing from operational activity';
  end if;
  if exists(select 1 from public.system_events where incident_id='f8030000-0000-4000-8000-000000000001'
    and (summary ilike '%diagnostic%' or summary ilike '%synthetic response note%')) then
    raise exception 'Internal incident notes leaked into operational activity';
  end if;
  begin
    update public.client_incidents set title='Client mutation';
    raise exception 'Client mutated incident publication';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000004',true);
do $$ begin
  if exists(select 1 from public.client_incidents where organization_id='f8010000-0000-4000-8000-000000000001') then
    raise exception 'Cross-tenant client incident read succeeded';
  end if;
end $$;

select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000005',true);
do $$ begin
  if exists(select 1 from public.incidents) or exists(select 1 from public.client_incidents) then
    raise exception 'Suspended user accessed incident data';
  end if;
end $$;
reset role;

rollback;
select 'Stage 6A incident lifecycle, ownership, client publication, append-only audit, RLS, and service-role assertions passed (fixtures rolled back)' as result;
