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

insert into auth.users(id,email) values ('f8000000-0000-4000-8000-000000000006','support-peer@example.invalid');
insert into public.organization_memberships(id,organization_id,user_id,role,status) values
 ('f8020000-0000-4000-8000-000000000006','f8010000-0000-4000-8000-000000000001','f8000000-0000-4000-8000-000000000006','client_user','active');
set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
do $$
declare
 org uuid := 'f8010000-0000-4000-8000-000000000001';
 client uuid := 'f8000000-0000-4000-8000-000000000003';
 staff uuid := 'f8000000-0000-4000-8000-000000000002';
 k uuid:=gen_random_uuid();
 t uuid;
 i uuid;
 uid uuid;
begin
 perform set_config('request.jwt.claim.sub',client::text,true);
 t:=public.post_support_message(org,null,null,'create','Please investigate','Delay','problem',null,k);
 assert t=public.post_support_message(org,null,null,'create','Please investigate','Delay','problem',null,k);
 assert (select count(*)=1 from public.support_messages);
 begin
  perform public.post_support_message(org,null,null,'create','Details','Subject','change',gen_random_uuid(),gen_random_uuid());
  raise exception 'unshared workflow accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform public.post_support_message(org,t,1,'resolve','Forged',null,null,null,null);
  raise exception 'client resolved a request';
 exception when insufficient_privilege then null; end;
 begin
  update public.support_requests set status='resolved' where id=t;
  raise exception 'direct mutation permitted';
 exception when insufficient_privilege then null; end;
 foreach uid in array array['f8000000-0000-4000-8000-000000000004','f8000000-0000-4000-8000-000000000005','f8000000-0000-4000-8000-000000000006']::uuid[] loop
  perform set_config('request.jwt.claim.sub',uid::text,true);
  assert not exists(select 1 from public.support_requests where id=t);
  assert not exists(select 1 from public.support_messages where request_id=t);
  begin
   perform public.post_support_message(org,t,1,'followup','Forbidden',null,null,null,null);
   raise exception 'unrelated user posted';
  exception when insufficient_privilege then null; end;
 end loop;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 assert (select count(*)=1 from public.support_requests where id=t);
 perform public.post_support_message(org,t,1,'reply','Looking into it',null,null,null,null);
 begin
  perform public.post_support_message(org,t,1,'resolve','Stale response',null,null,null,null);
  raise exception 'stale resolution accepted';
 exception when sqlstate 'PT409' then null; end;
 assert not exists(select 1 from public.workspace_notifications where item_id=t);
 insert into public.incidents(organization_id,title,client_summary,severity,category,source_type,owner_membership_id)
 values(org,'Delayed sync','Investigating the delay.','high','integration_failure','manual','f8020000-0000-4000-8000-000000000002') returning id into i;
 assert not exists(select 1 from public.workspace_notifications where item_id=i);
 update public.incidents set client_visibility='client_visible' where id=i;
 perform set_config('request.jwt.claim.sub',client::text,true);
 assert (select count(*)=2 from public.workspace_notifications where read_at is null);
 begin
  insert into public.notification_reads(organization_id,membership_id,kind,item_id,version)
  select organization_id,'f8020000-0000-4000-8000-000000000006',kind,item_id,version from public.workspace_notifications;
  raise exception 'forged receipt';
 exception when insufficient_privilege then null; end;
 insert into public.notification_reads(organization_id,membership_id,kind,item_id,version)
 select organization_id,membership_id,kind,item_id,version from public.workspace_notifications on conflict do nothing;
 assert not exists(select 1 from public.workspace_notifications where read_at is null);
 perform set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000006',true);
 assert (select count(*)=1 from public.workspace_notifications where read_at is null and item_id=i);
 assert not exists(select 1 from public.workspace_notifications where item_id=t);
 perform set_config('request.jwt.claim.sub',staff::text,true);
 insert into public.incident_client_updates(organization_id,incident_id,update_type,title,summary,created_by_membership_id)
 values(org,i,'investigating','Investigating','Investigating the synchronization delay.','f8020000-0000-4000-8000-000000000002');
 perform set_config('request.jwt.claim.sub',client::text,true);
 assert not exists(select 1 from public.workspace_notifications where item_id=i and read_at is null);
 perform set_config('request.jwt.claim.sub',staff::text,true);
 update public.incident_client_updates set publication_status='published' where incident_id=i;
 perform set_config('request.jwt.claim.sub',client::text,true);
 assert exists(select 1 from public.workspace_notifications where item_id=i and read_at is null);
 perform set_config('request.jwt.claim.sub',staff::text,true);
 perform public.post_support_message(org,t,2,'resolve','Fixed',null,null,null,null);
 update public.incidents set client_visibility='internal_only' where id=i;
 perform set_config('request.jwt.claim.sub',client::text,true);
 assert (select count(*)=1 from public.workspace_notifications where read_at is null and status='resolved');
 assert not exists(select 1 from public.workspace_notifications where item_id=i);
 perform public.post_support_message(org,t,3,'followup','Still delayed',null,null,null,null);
 assert (select status='open' and revision=4 from public.support_requests where id=t);
 assert not exists(select 1 from public.workspace_notifications where item_id=t);
end $$;
reset role;
update public.organization_memberships set role='read_only' where user_id='f8000000-0000-4000-8000-000000000006';
set local role authenticated;
select set_config('request.jwt.claim.sub','f8000000-0000-4000-8000-000000000006',true);
do $$ begin
 begin
  perform public.post_support_message('f8010000-0000-4000-8000-000000000001',null,null,'create','Test','Test','question',null,gen_random_uuid());
  raise exception 'read-only member opened ticket';
 exception when insufficient_privilege then null; end;
 assert not has_table_privilege('anon','public.support_requests','SELECT');
 assert not has_table_privilege('anon','public.workspace_notifications','SELECT');
 assert not has_function_privilege('anon','public.post_support_message(uuid,uuid,integer,text,text,text,text,uuid,uuid)','EXECUTE');
end $$;
rollback;
