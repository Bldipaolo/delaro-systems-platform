-- No live terms are seeded. Only an explicit, reviewed publication can require acceptance.
create table public.legal_documents (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete restrict,
  kind text not null check (kind in ('terms','privacy','providers','ai','msa','sow','dpa','nda','sla')),
  version text not null check(length(trim(version)) between 1 and 64),
  body text not null check(length(trim(body)) between 80 and 60000),
  audience text not null check(audience in ('individual','company','reference')),
  signer_id uuid,
  publisher_id uuid not null,
  published_at timestamptz not null default clock_timestamp(),
  unique(organization_id,id), unique(organization_id,kind,version),
  foreign key (organization_id,signer_id) references public.organization_memberships(organization_id,id),
  foreign key (organization_id,publisher_id) references public.organization_memberships(organization_id,id),
  check((audience='company')=(signer_id is not null)),
  check(case when kind in ('msa','sow','dpa','nda','sla') then audience='company'
    when kind='providers' then audience='reference' else audience in ('individual','reference') end)
);
create index legal_current_idx on public.legal_documents(organization_id,kind,published_at desc,id desc);
create index legal_signer_idx on public.legal_documents(organization_id,signer_id);
create index legal_publisher_idx on public.legal_documents(organization_id,publisher_id);

create table public.legal_acceptances (
  organization_id uuid not null,
  document_id uuid not null,
  membership_id uuid not null,
  user_id uuid not null default auth.uid(),
  accepted_at timestamptz not null default clock_timestamp(),
  primary key(organization_id,document_id,membership_id),
  foreign key (organization_id,document_id) references public.legal_documents(organization_id,id),
  foreign key (organization_id,membership_id) references public.organization_memberships(organization_id,id)
);
create index legal_actor_idx on public.legal_acceptances(organization_id,membership_id);
create table public.governance_cases (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  membership_id uuid not null,
  category text not null check(category in ('access','correction','deletion','export','objection','security','offboarding')),
  message text not null check(length(trim(message)) between 3 and 1800),
  created_at timestamptz not null default clock_timestamp(),
  unique(organization_id,id),
  foreign key (organization_id,membership_id) references public.organization_memberships(organization_id,id)
);
create index governance_requester_idx on public.governance_cases(organization_id,membership_id);
create table public.governance_updates (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null,
  case_id uuid not null,
  membership_id uuid not null,
  state text not null check(state in ('review','waiting','resolved','declined','access_closed')),
  response text not null check(length(trim(response)) between 3 and 1800),
  created_at timestamptz not null default clock_timestamp(),
  foreign key (organization_id,case_id) references public.governance_cases(organization_id,id),
  foreign key (organization_id,membership_id) references public.organization_memberships(organization_id,id)
);
create index governance_case_idx on public.governance_updates(organization_id,case_id,created_at desc);
create index governance_admin_idx on public.governance_updates(organization_id,membership_id);
alter table public.legal_documents enable row level security;
alter table public.legal_acceptances enable row level security;
alter table public.governance_cases enable row level security;
alter table public.governance_updates enable row level security;
-- No API role can write a timestamp, actor, scope or status directly.
revoke all on public.legal_documents,public.legal_acceptances,public.governance_cases,public.governance_updates from public,anon,authenticated;
grant select on public.legal_documents,public.legal_acceptances,public.governance_cases,public.governance_updates to authenticated;

create function private.legal_actor(org uuid) returns uuid language sql stable security definer set search_path='' as $$
 select m.id from public.organization_memberships m join public.organizations o on o.id=m.organization_id
 where m.organization_id=org and m.user_id=(select auth.uid()) and m.status='active' and o.status<>'archived'
$$;
create function private.legal_admin(org uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select private.has_org_role(org,array['delaro_admin']::public.organization_member_role[])
$$;
create policy legal_documents_read on public.legal_documents for select to authenticated using (
 private.legal_actor(organization_id) is not null and
 (audience<>'company' or private.has_org_role(organization_id,array['delaro_admin','delaro_consultant','client_admin']::public.organization_member_role[]))
);
create policy legal_receipt_read on public.legal_acceptances for select to authenticated using (
 private.legal_actor(organization_id) is not null and
 (membership_id=private.legal_actor(organization_id) or private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[])
 or exists(select 1 from public.legal_documents d where d.id=document_id and d.audience='company'))
);
create policy governance_case_read on public.governance_cases for select to authenticated using (
 private.legal_actor(organization_id) is not null and (private.legal_admin(organization_id) or membership_id=private.legal_actor(organization_id))
);
create policy governance_update_read on public.governance_updates for select to authenticated using (
 exists(select 1 from public.governance_cases c where c.id=case_id)
);

-- A person only acknowledges their own version. A designated client administrator
-- can bind the organization after explicit confirmation. No inferred signatures.
create function private.workspace_ready(org uuid) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce((select m.role in ('delaro_admin','delaro_consultant') or not exists (
   select 1 from (
     select distinct on(kind) id,audience,signer_id from public.legal_documents d
     where d.organization_id=org order by kind,published_at desc,id desc
   ) latest
   where audience<>'reference' and not exists (
     select 1 from public.legal_acceptances a where a.organization_id=org and a.document_id=latest.id
       and a.membership_id=coalesce(latest.signer_id,m.id)
   )
 ) from public.organization_memberships m where m.id=private.legal_actor(org)), false)
$$;
create function public.workspace_ready(org uuid) returns boolean language sql stable security invoker set search_path='' as $$
 select private.workspace_ready(org)
$$;
-- Restrict business data even for direct Data API requests. Keep account selection,
-- notices and private requests available before acceptance. Never add a permissive grant.
do $$
declare t record;
begin
 for t in select c.relname from pg_class c join pg_attribute a on a.attrelid=c.oid
 where c.relnamespace='public'::regnamespace and c.relkind in ('r','p') and c.relrowsecurity
 and a.attname='organization_id' and not a.attisdropped
 and c.relname not in ('legal_documents','legal_acceptances','governance_cases','governance_updates','organization_memberships')
 loop
  execute format('create policy legal_clearance on public.%I as restrictive for all to authenticated using (private.workspace_ready(organization_id)) with check (private.workspace_ready(organization_id))',t.relname);
 end loop;
end $$;
create policy membership_pending_self on public.organization_memberships as restrictive for select to authenticated
 using (user_id=(select auth.uid()) or private.workspace_ready(organization_id));
-- Security-definer projections bypass RLS. Add the same predicate to their
-- existing authorized branches without changing return signatures or ACLs.
do $$
declare item record; original text; amended text;
begin
 for item in select * from (values
 ('public.get_client_workflow_monitoring(uuid)','private.is_org_member(target_organization_id)','target_organization_id'),
 ('public.published_workflow_performance(uuid,uuid,uuid)','private.is_org_member(org)','org'),
 ('public.workflow_process_hours(uuid,boolean)','m.organization_id=org and m.user_id','org'),
 ('private.workflow_value_summary(uuid,uuid)','m.organization_id=org and m.user_id','org')
 ) as g(signature,needle,argument)
 loop
  original:=pg_get_functiondef(item.signature::regprocedure);
  amended:=replace(original,item.needle,'private.workspace_ready('||item.argument||') and '||item.needle);
  if original=amended then raise exception 'Unexpected projection definition %',item.signature; end if;
  execute amended;
 end loop;
end $$;

create function private.governance_write(org uuid, op text, payload jsonb) returns void
language plpgsql security definer set search_path='' as $$
declare
 actor uuid; actor_role text; doc public.legal_documents%rowtype; ticket public.governance_cases%rowtype;
 signer uuid; requested uuid; item record;
begin
 if auth.uid() is null then raise exception 'Authentication required'; end if;
 perform pg_advisory_xact_lock(hashtextextended(org::text,417));
 actor:=private.legal_actor(org);
 select role::text into actor_role from public.organization_memberships where id=actor and organization_id=org and status='active' for share;
 if actor_role is null then raise exception 'Active membership required'; end if;
 if op='request' then
  if payload->>'category'='offboarding' and actor_role not in ('delaro_admin','client_admin') then raise exception 'Administrator required'; end if;
  insert into public.governance_cases(organization_id,membership_id,category,message)
  values(org,actor,payload->>'category',trim(payload->>'message'));
  return;
 elsif op='accept' then
  requested:=(payload->>'document')::uuid;
  select * into doc from public.legal_documents where organization_id=org and id=requested;
  if not found or doc.audience='reference' or actor_role in ('delaro_admin','delaro_consultant')
     or (payload->>'confirm') is distinct from 'yes'
     or (doc.audience='company' and (actor<>doc.signer_id or actor_role<>'client_admin' or (payload->>'authority') is distinct from 'yes'))
     or doc.id<>(select id from public.legal_documents where organization_id=org and kind=doc.kind order by published_at desc,id desc limit 1)
  then raise exception 'The current agreement and authorized actor are required'; end if;
  insert into public.legal_acceptances(organization_id,document_id,membership_id)
  values(org,requested,actor) on conflict do nothing;
  return;
 end if;
 if actor_role<>'delaro_admin' then raise exception 'Delaro administrator required'; end if;
 if op='publish' and payload->>'review'='APPROVED' then
  signer:=nullif(payload->>'signer','')::uuid;
  if signer is not null then
   perform 1 from public.organization_memberships where organization_id=org and id=signer and status='active' and role='client_admin' for share;
   if not found then raise exception 'Active client administrator required'; end if;
  end if;
  insert into public.legal_documents(organization_id,kind,version,body,audience,signer_id,publisher_id)
  values(org,payload->>'kind',trim(payload->>'version'),trim(payload->>'body'),payload->>'audience',signer,actor);
 elsif op in ('respond','close_access') then
  select * into ticket from public.governance_cases where organization_id=org and id=(payload->>'ticket')::uuid;
  if not found then raise exception 'Unknown case'; end if;
  if exists(select 1 from public.governance_updates where case_id=ticket.id and state in ('declined','access_closed','resolved'))
  then raise exception 'Request already closed'; end if;
  if op='close_access' then
   if ticket.category<>'offboarding' or (payload->>'confirmation') is distinct from 'CLOSE ACCESS'

   then raise exception 'Open offboarding request and confirmation required'; end if;
   update public.measurement_sources set status='disabled',disabled_at=now() where organization_id=org and status<>'disabled';
   for item in select id from public.workflow_ingestion_credentials where organization_id=org and status='active'
   loop perform public.revoke_workflow_ingestion_credential(item.id); end loop;
   update public.metric_ingestion_credentials set status='revoked',revoked_at=now(),revoked_by_membership_id=actor where organization_id=org and status='active';
   update public.organization_memberships set status='suspended' where organization_id=org and role in ('client_admin','client_user','read_only') and status in ('active','invited');
  elsif payload->>'state' is null or payload->>'state' not in ('review','waiting','resolved','declined') then
   raise exception 'Invalid response';
  end if;
  insert into public.governance_updates(organization_id,case_id,membership_id,state,response)
  values(org,ticket.id,actor,case when op='close_access' then 'access_closed' else payload->>'state' end,trim(payload->>'response'));
 else raise exception 'Unknown operation or missing approval'; end if;
end $$;
create function public.governance_write(org uuid, op text, payload jsonb) returns void
language sql security invoker set search_path='' as $$ select private.governance_write(org,op,payload) $$;
revoke all on function private.legal_actor(uuid),private.legal_admin(uuid),private.workspace_ready(uuid),public.workspace_ready(uuid),
 private.governance_write(uuid,text,jsonb),public.governance_write(uuid,text,jsonb) from public,anon;
grant execute on function private.legal_actor(uuid),private.legal_admin(uuid),private.workspace_ready(uuid),public.workspace_ready(uuid),
 private.governance_write(uuid,text,jsonb),public.governance_write(uuid,text,jsonb) to authenticated;
