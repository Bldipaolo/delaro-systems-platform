-- Existing objects remain in private storage. No unscanned object is downloadable.
alter table public.client_documents
 add column scan_status text not null default 'pending' check(scan_status in ('pending','clean','blocked')),
 add column scanned_at timestamptz,
 add column held boolean not null default false,
 add column review_on date,
 add column removed_at timestamptz,
 add column purging boolean not null default false,
 add column purged_at timestamptz,
 add constraint document_scan_consistency check((scan_status='pending')=(scanned_at is null)),
 add constraint document_purge_consistency check(not purging or (removed_at is not null and not held));
create index documents_scan_idx on public.client_documents(scan_status,created_at) where removed_at is null;
revoke insert,update,delete on public.client_documents from authenticated;
grant insert(organization_id,storage_path,file_name,mime_type,size_bytes,description,visibility,uploaded_by_membership_id),update(visibility)
 on public.client_documents to authenticated;
-- Storage and metadata must be immutable as a pair after a scan. No user can
-- remove and reuse a previously clean path. The service worker does physical deletion.
drop policy "Delaro may clean up tenant document objects" on storage.objects;
-- Only the authenticated uploader may register an object. Resolve it without granting download.
create function private.owns_upload(path text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from storage.objects o where o.bucket_id='client-documents' and o.name=path and o.owner_id=(select auth.uid())::text)
$$;
revoke all on function private.owns_upload(text) from public,anon;
grant execute on function private.owns_upload(text) to authenticated;
create policy register_own_upload on public.client_documents as restrictive for insert to authenticated
 with check (private.owns_upload(storage_path));
create policy document_no_overwrite on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'client-documents') with check(bucket_id<>'client-documents');
create policy document_no_delete on storage.objects as restrictive for delete to authenticated using(bucket_id<>'client-documents');
create policy document_upload_clearance on storage.objects as restrictive for insert to authenticated
 with check (bucket_id<>'client-documents' or (
   private.workspace_ready(((storage.foldername(name))[1])::uuid)
   and not exists(select 1 from public.client_documents d where d.storage_path=name)));
create policy document_download_clearance on storage.objects as restrictive for select to authenticated
 using (bucket_id<>'client-documents' or exists(select 1 from public.client_documents d
   where d.storage_path=name and d.scan_status='clean' and d.removed_at is null and d.purged_at is null));
create policy document_retirement on public.client_documents as restrictive for select to authenticated
 using (removed_at is null or private.legal_admin(organization_id));
create table public.document_lifecycle (
 id uuid primary key default gen_random_uuid(),
 organization_id uuid not null, document_id uuid not null, membership_id uuid not null,
 action text not null check(action in ('remove','restore','hold','release','review','purge')),
 reason text not null check(length(trim(reason)) between 5 and 400),
 created_at timestamptz not null default clock_timestamp(),
 foreign key (organization_id,document_id) references public.client_documents(organization_id,id),
 foreign key (organization_id,membership_id) references public.organization_memberships(organization_id,id)
);
create index document_lifecycle_doc_idx on public.document_lifecycle(organization_id,document_id,created_at desc);
create index document_lifecycle_actor_idx on public.document_lifecycle(organization_id,membership_id);
alter table public.document_lifecycle enable row level security;
revoke all on public.document_lifecycle from public,anon,authenticated;
grant select on public.document_lifecycle to authenticated;
create policy lifecycle_admin on public.document_lifecycle for select to authenticated using(private.legal_admin(organization_id));
create function private.manage_document(org uuid, doc uuid, operation text, rationale text, review_date date, confirmation text)
returns void language plpgsql security definer set search_path='' as $$
declare d public.client_documents%rowtype; actor uuid;
begin
 actor:=private.legal_actor(org);
 if auth.uid() is null or actor is null or not private.legal_admin(org) then raise exception 'Administrator required'; end if;
 select * into d from public.client_documents where organization_id=org and id=doc and not purging and purged_at is null for update;
 if not found then raise exception 'File unavailable'; end if;
 if operation='remove' and not d.held and d.removed_at is null then
  update public.client_documents set removed_at=clock_timestamp() where id=doc;
 elsif operation='restore' and d.removed_at is not null then
  update public.client_documents set removed_at=null where id=doc;
 elsif operation in ('hold','release') and d.held<>(operation='hold') then
  update public.client_documents set held=(operation='hold') where id=doc;
 elsif operation='review' and review_date is not null then
  update public.client_documents set review_on=review_date where id=doc;
 elsif operation='purge' and confirmation='PURGE' and d.removed_at is not null and not d.held then
  update public.client_documents set purging=true where id=doc;
 else raise exception 'Invalid transition or document on hold'; end if;
 insert into public.document_lifecycle(organization_id,document_id,membership_id,action,reason)
 values(org,doc,actor,operation,trim(rationale));
end $$;
create function public.manage_document(org uuid,doc uuid,operation text,rationale text,review_date date default null,confirmation text default null)
returns void language sql security invoker set search_path='' as $$
 select private.manage_document(org,doc,operation,rationale,review_date,confirmation)
$$;
revoke all on function private.manage_document(uuid,uuid,text,text,date,text),public.manage_document(uuid,uuid,text,text,date,text) from public,anon;
grant execute on function private.manage_document(uuid,uuid,text,text,date,text),public.manage_document(uuid,uuid,text,text,date,text) to authenticated;
grant select,update(scan_status,scanned_at,purged_at,file_name,description) on public.client_documents to service_role;
