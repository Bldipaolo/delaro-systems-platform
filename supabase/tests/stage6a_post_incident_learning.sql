-- Run with an administrative connection. Synthetic fixtures are rolled back.
begin;

insert into auth.users(id,email) values
  ('f8400000-0000-4000-8000-000000000001','stage6a-learning-admin@example.invalid'),
  ('f8400000-0000-4000-8000-000000000002','stage6a-learning-client@example.invalid'),
  ('f8400000-0000-4000-8000-000000000003','stage6a-learning-foreign@example.invalid');
insert into public.organizations(id,name) values
  ('f8410000-0000-4000-8000-000000000001','Stage 6A learning tenant'),
  ('f8410000-0000-4000-8000-000000000002','Stage 6A learning foreign tenant');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
  ('f8420000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','f8400000-0000-4000-8000-000000000001','delaro_admin','active'),
  ('f8420000-0000-4000-8000-000000000002','f8410000-0000-4000-8000-000000000001','f8400000-0000-4000-8000-000000000002','client_admin','active'),
  ('f8420000-0000-4000-8000-000000000003','f8410000-0000-4000-8000-000000000002','f8400000-0000-4000-8000-000000000003','delaro_admin','active');

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8400000-0000-4000-8000-000000000001',true);
insert into public.incidents(id,organization_id,title,client_summary,severity,category,source_type,owner_membership_id,significant)
values('f8430000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','Synthetic significant disruption','A synthetic service interruption is under review.','high','integration_failure','manual','f8420000-0000-4000-8000-000000000001',true);
update public.incidents set status='acknowledged' where id='f8430000-0000-4000-8000-000000000001';
update public.incidents set status='investigating' where id='f8430000-0000-4000-8000-000000000001';
update public.incidents set status='resolved' where id='f8430000-0000-4000-8000-000000000001';
do $$ begin
  begin
    update public.incidents set status='closed' where id='f8430000-0000-4000-8000-000000000001';
    raise exception 'Significant incident closed without completed review';
  exception when check_violation then null; end;
end $$;

insert into public.incident_post_incident_reviews(id,organization_id,incident_id,status,summary,impact,what_happened,prevention_opportunities,created_by_membership_id,updated_by_membership_id)
values('f8440000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','f8430000-0000-4000-8000-000000000001','complete','Synthetic reviewed incident summary.','Synthetic processing was delayed during acceptance.','A synthetic dependency became unavailable during the controlled test.','Review monitoring and document the manual response boundary.','f8420000-0000-4000-8000-000000000001','f8420000-0000-4000-8000-000000000001');
insert into public.incident_follow_up_actions(id,organization_id,incident_id,review_id,action_type,title,status,created_by_membership_id,updated_by_membership_id)
values('f8450000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','f8430000-0000-4000-8000-000000000001','f8440000-0000-4000-8000-000000000001','monitoring','Review the synthetic threshold','accepted','f8420000-0000-4000-8000-000000000001','f8420000-0000-4000-8000-000000000001');
insert into public.incident_runbooks(id,organization_id,name,description,status,created_by_membership_id,updated_by_membership_id)
values('f8460000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','Synthetic response guidance','Non-executable acceptance guidance.','active','f8420000-0000-4000-8000-000000000001','f8420000-0000-4000-8000-000000000001');
insert into public.incident_runbook_steps(id,organization_id,runbook_id,sequence,step_type,instruction,approval_requirement,created_by_membership_id) values
  ('f8470000-0000-4000-8000-000000000001','f8410000-0000-4000-8000-000000000001','f8460000-0000-4000-8000-000000000001',1,'informational','Confirm the client-safe incident state.',null,'f8420000-0000-4000-8000-000000000001'),
  ('f8470000-0000-4000-8000-000000000002','f8410000-0000-4000-8000-000000000001','f8460000-0000-4000-8000-000000000001',2,'approval_required','Request approval before any client-system action.','Client system owner approval','f8420000-0000-4000-8000-000000000001');
insert into public.incident_runbook_links(organization_id,incident_id,runbook_id,linked_by_membership_id)
values('f8410000-0000-4000-8000-000000000001','f8430000-0000-4000-8000-000000000001','f8460000-0000-4000-8000-000000000001','f8420000-0000-4000-8000-000000000001');
update public.incidents set status='closed' where id='f8430000-0000-4000-8000-000000000001';

do $$ begin
  if not exists(select 1 from public.incident_post_incident_reviews where id='f8440000-0000-4000-8000-000000000001' and completed_at is not null and completed_by_membership_id='f8420000-0000-4000-8000-000000000001') then raise exception 'Completed review lacks human attribution'; end if;
  if (select count(*) from public.incident_runbook_steps where runbook_id='f8460000-0000-4000-8000-000000000001')<>2 then raise exception 'Runbook guidance was not retained'; end if;
end $$;
reset role;

set local role service_role;
select set_config('request.jwt.claim.role','service_role',true);
do $$ begin
  begin
    update public.incident_post_incident_reviews set summary='Service mutation' where id='f8440000-0000-4000-8000-000000000001';
    raise exception 'Service role changed a human-reviewed learning record';
  exception when insufficient_privilege then null; end;
end $$;
reset role;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
select set_config('request.jwt.claim.sub','f8400000-0000-4000-8000-000000000002',true);
do $$ begin
  if exists(select 1 from public.incident_post_incident_reviews) or exists(select 1 from public.incident_follow_up_actions) or exists(select 1 from public.incident_runbooks) or exists(select 1 from public.incident_runbook_steps) then raise exception 'Client accessed internal post-incident learning'; end if;
end $$;
select set_config('request.jwt.claim.sub','f8400000-0000-4000-8000-000000000003',true);
do $$ begin
  if exists(select 1 from public.incident_post_incident_reviews where organization_id='f8410000-0000-4000-8000-000000000001') then raise exception 'Foreign tenant accessed post-incident learning'; end if;
end $$;
reset role;

rollback;
select 'Stage 6A significant review gate, follow-up actions, non-executable runbooks, attribution, service boundary, and tenant isolation passed (fixtures rolled back)' as result;
