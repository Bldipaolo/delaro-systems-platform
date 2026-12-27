-- Run with an administrative SQL connection against a disposable/test project.
-- Every fixture, including transient auth users, is rolled back.
begin;

insert into auth.users (id,email) values
  ('b7100000-0000-4000-8000-000000000001','governance-internal@example.invalid'),
  ('b7100000-0000-4000-8000-000000000002','governance-client-a@example.invalid'),
  ('b7100000-0000-4000-8000-000000000003','governance-client-b@example.invalid'),
  ('b7100000-0000-4000-8000-000000000004','governance-readonly@example.invalid'),
  ('b7100000-0000-4000-8000-000000000005','governance-client-user@example.invalid');
insert into public.organizations (id,name) values
  ('b7110000-0000-4000-8000-000000000001','Governance test tenant A'),
  ('b7110000-0000-4000-8000-000000000002','Governance test tenant B');
insert into public.organization_memberships (id,organization_id,user_id,role) values
  ('b7120000-0000-4000-8000-000000000001','b7110000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000001','delaro_admin'),
  ('b7120000-0000-4000-8000-000000000002','b7110000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000002','client_admin'),
  ('b7120000-0000-4000-8000-000000000003','b7110000-0000-4000-8000-000000000002','b7100000-0000-4000-8000-000000000003','client_admin'),
  ('b7120000-0000-4000-8000-000000000004','b7110000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000004','read_only'),
  ('b7120000-0000-4000-8000-000000000005','b7110000-0000-4000-8000-000000000001','b7100000-0000-4000-8000-000000000005','client_user');
insert into public.operational_areas (id,organization_id,name) values
  ('b7130000-0000-4000-8000-000000000001','b7110000-0000-4000-8000-000000000001','Test A area'),
  ('b7130000-0000-4000-8000-000000000002','b7110000-0000-4000-8000-000000000002','Test B area');
insert into public.processes (id,organization_id,operational_area_id,name,client_visible) values
  ('b7140000-0000-4000-8000-000000000001','b7110000-0000-4000-8000-000000000001','b7130000-0000-4000-8000-000000000001','Published A',true),
  ('b7140000-0000-4000-8000-000000000002','b7110000-0000-4000-8000-000000000001','b7130000-0000-4000-8000-000000000001','Internal A',false),
  ('b7140000-0000-4000-8000-000000000003','b7110000-0000-4000-8000-000000000002','b7130000-0000-4000-8000-000000000002','Published B',true);
insert into storage.objects (bucket_id,name)
 values('client-documents','b7110000-0000-4000-8000-000000000001/b7170000-0000-4000-8000-000000000001.pdf');
insert into public.client_documents(id,organization_id,storage_path,file_name,mime_type,size_bytes,uploaded_by_membership_id)
 values('b7170000-0000-4000-8000-000000000001','b7110000-0000-4000-8000-000000000001','b7110000-0000-4000-8000-000000000001/b7170000-0000-4000-8000-000000000001.pdf','Test.pdf','application/pdf',10,'b7120000-0000-4000-8000-000000000001');

-- Confirm the storage predicate independently of the application route.
set local role authenticated;
select set_config('request.jwt.claim.sub','b7100000-0000-4000-8000-000000000005',true);
do $$ begin
 if exists(select from storage.objects where bucket_id='client-documents') then raise exception 'Unscanned object'; end if;
end $$;
reset role;
update public.client_documents set scan_status='clean',scanned_at=now() where id='b7170000-0000-4000-8000-000000000001';
set local role authenticated;
do $$ begin
 if (select count(*) from storage.objects where bucket_id='client-documents')<>1 then raise exception 'Scanned object inaccessible'; end if;
end $$;
reset role;
update public.client_documents set scan_status='pending',scanned_at=null where id='b7170000-0000-4000-8000-000000000001';
set local role authenticated;
do $$
declare
 org uuid:='b7110000-0000-4000-8000-000000000001';
 other uuid:='b7110000-0000-4000-8000-000000000002';
 admin text:='b7100000-0000-4000-8000-000000000001';
 signer text:='b7100000-0000-4000-8000-000000000002';
 client text:='b7100000-0000-4000-8000-000000000005';
 fileid uuid:='b7170000-0000-4000-8000-000000000001';
 publication jsonb:=jsonb_build_object('review','APPROVED','kind','terms','audience','individual','version','v1','body',repeat('Synthetic fixture. ',8));
 terms uuid; msa uuid; ticket uuid; rejected boolean;
begin
 perform set_config('request.jwt.claim.sub',client,true);
 if not public.workspace_ready(org) or public.workspace_ready(other) then raise exception 'Membership'; end if;
 rejected:=false;
 begin perform public.governance_write(org,'publish',publication); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Client published'; end if;
 perform set_config('request.jwt.claim.sub',admin,true);
 perform public.governance_write(org,'publish',publication);
 perform public.governance_write(org,'publish',publication||'{"kind":"msa","audience":"company","signer":"b7120000-0000-4000-8000-000000000002"}'::jsonb);
 select id into strict msa from public.legal_documents where kind='msa';
 select id into strict terms from public.legal_documents where kind='terms';
 if exists(select from storage.objects where bucket_id='client-documents') then raise exception 'Pending visible'; end if;
 begin
  update public.client_documents set scan_status='clean',scanned_at=now() where id=fileid;
  raise exception 'Self-scan';
 exception when insufficient_privilege then null; end;
 perform public.manage_document(org,fileid,'hold','Preserve evidence');
 rejected:=false;
 begin perform public.manage_document(org,fileid,'remove','Synthetic removal'); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Removed held document'; end if;
 perform public.manage_document(org,fileid,'release','Release hold');
 perform public.manage_document(org,fileid,'remove','Test removal');
 perform public.manage_document(org,fileid,'restore','Test restoration');
 perform set_config('request.jwt.claim.sub',client,true);
 if public.workspace_ready(org) or exists(select from public.processes) or exists(select from public.legal_documents where id=msa) then raise exception 'Pending read'; end if;
 perform public.governance_write(org,'request','{"category":"export","message":"Test export"}');
 rejected:=false;
 begin perform public.governance_write(org,'accept',jsonb_build_object('document',msa,'confirm','yes','authority','yes')); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Unauthorized signer'; end if;
 for i in 1..2 loop perform public.governance_write(org,'accept',jsonb_build_object('document',terms,'confirm','yes')); end loop;
 if public.workspace_ready(org) or (select count(*) from public.legal_acceptances)<>1 then raise exception 'Duplicate or company bypass'; end if;
 perform set_config('request.jwt.claim.sub','b7100000-0000-4000-8000-000000000003',true);
 if exists(select from public.legal_documents) or exists(select from public.governance_cases) then raise exception 'Cross tenant read'; end if;
 rejected:=false;
 begin perform public.governance_write(org,'request','{"category":"export","message":"Cross-org"}'); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Cross tenant request'; end if;
 perform set_config('request.jwt.claim.sub',signer,true);
 if exists(select from public.governance_cases) then raise exception 'Request privacy'; end if;
 rejected:=false;
 begin perform public.governance_write(org,'accept',jsonb_build_object('document',msa,'confirm','yes')); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Missing authority'; end if;
 perform public.governance_write(org,'accept',jsonb_build_object('document',msa,'confirm','yes','authority','yes'));
 if public.workspace_ready(org) then raise exception 'Individual bypass'; end if;
 perform set_config('request.jwt.claim.sub',client,true);
 if not public.workspace_ready(org) or (select count(*) from public.processes)<>1 then raise exception 'Approved tenant'; end if;
 perform set_config('request.jwt.claim.sub',admin,true);
 perform public.governance_write(org,'publish',publication||'{"version":"v2"}'::jsonb);
 perform set_config('request.jwt.claim.sub',client,true);
 if public.workspace_ready(org) then raise exception 'Version bypass'; end if;
 rejected:=false;
 begin perform public.governance_write(org,'accept',jsonb_build_object('document',terms,'confirm','yes')); exception when raise_exception then rejected:=true; end;
 if not rejected then raise exception 'Old version accepted'; end if;
 perform set_config('request.jwt.claim.sub',signer,true);
 perform public.governance_write(org,'request','{"category":"offboarding","message":"Close pilot"}');
 select id into strict ticket from public.governance_cases where category='offboarding';
 perform set_config('request.jwt.claim.sub',admin,true);
 perform public.governance_write(org,'close_access',jsonb_build_object('ticket',ticket,'response','Test closure','confirmation','CLOSE ACCESS'));
 if not public.workspace_ready(org) then raise exception 'Admin lost access'; end if;
 perform set_config('request.jwt.claim.sub',client,true);
 if exists(select from public.legal_documents) or public.workspace_ready(org) then raise exception 'Suspended access'; end if;
end $$;
reset role;
rollback;
