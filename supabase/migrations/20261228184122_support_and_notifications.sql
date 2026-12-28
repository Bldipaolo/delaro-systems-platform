-- One private conversation per request. Only a guarded transaction may change it.
create table public.support_requests (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  requester_id uuid not null,
  request_key uuid not null,
  category text not null check (category in ('problem','change','question')),
  subject text not null check (char_length(subject) between 1 and 120),
  workflow_id uuid,
  status text not null check (status in ('open','answered','resolved')),
  revision integer not null check (revision>0),
  created_at timestamptz not null default clock_timestamp(),
  updated_at timestamptz not null default clock_timestamp(),
  unique(organization_id,id),
  unique(organization_id,requester_id,request_key),
  foreign key (organization_id,requester_id) references public.organization_memberships(organization_id,id),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete set null (workflow_id)
);
create index support_queue on public.support_requests(organization_id,status,updated_at desc);
create index support_workflow on public.support_requests(organization_id,workflow_id);

create table public.support_messages (
  organization_id uuid not null,
  request_id uuid not null,
  revision integer not null,
  author_id uuid not null,
  action text not null check (action in ('create','followup','reply','resolve')),
  body text not null check (char_length(body) between 1 and 3000),
  created_at timestamptz not null default clock_timestamp(),
  primary key(organization_id,request_id,revision),
  foreign key (organization_id,request_id) references public.support_requests(organization_id,id) on delete cascade,
  foreign key (organization_id,author_id) references public.organization_memberships(organization_id,id)
);
create index support_author on public.support_messages(organization_id,author_id);
alter table public.support_requests enable row level security;
alter table public.support_messages enable row level security;
revoke all on public.support_requests,public.support_messages from public,anon,authenticated;
grant select on public.support_requests,public.support_messages to authenticated;
create policy support_request_select on public.support_requests for select to authenticated using (
  private.workspace_ready(organization_id) and (requester_id=private.legal_actor(organization_id)
    or private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
);
create policy support_message_select on public.support_messages for select to authenticated using (
  exists(select 1 from public.support_requests r where r.organization_id=support_messages.organization_id and r.id=support_messages.request_id)
);

create function private.post_support_message(org uuid, ticket uuid, expected integer, operation text, message text,
  topic text, category_name text, workflow uuid, nonce uuid)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.legal_actor(org);
  r public.support_requests%rowtype;
  staff boolean := private.has_org_role(org,array['delaro_admin','delaro_consultant']::public.organization_member_role[]);
begin
  if actor is null or not private.workspace_ready(org) or
     not private.has_org_role(org,array['client_admin','client_user','delaro_admin','delaro_consultant']::public.organization_member_role[]) then
    raise exception 'Support access required' using errcode='42501';
  end if;
  message := btrim(message,E' \t\n\r');
  topic := btrim(topic,E' \t\n\r');
  if message is null or message !~ '[^[:space:]]' or char_length(message)>3000 then raise exception 'Invalid message'; end if;
  if operation='create' then
    if ticket is not null or nonce is null or topic is null or topic !~ '[^[:space:]]' or char_length(topic)>120 then
      raise exception 'Invalid request';
    end if;
    if workflow is not null and not exists (
      select 1 from public.get_client_workflow_monitoring(org) w where w.workflow_id=workflow
    ) then raise exception 'Workflow unavailable' using errcode='42501'; end if;
    insert into public.support_requests(organization_id,requester_id,request_key,subject,category,workflow_id,status,revision)
      values(org,actor,nonce,topic,category_name,workflow,'open',1)
      on conflict(organization_id,requester_id,request_key) do nothing returning * into r;
    if not found then
      return (select id from public.support_requests where organization_id=org and requester_id=actor and request_key=nonce);
    end if;
  else
    if operation is null or operation not in ('reply','resolve','followup') then raise exception 'Invalid action'; end if;
    select * into r from public.support_requests where organization_id=org and id=ticket
      and (case when operation='followup' then requester_id=actor else staff end) for update;
    if not found then raise exception 'Request unavailable' using errcode='42501'; end if;
    if r.revision is distinct from expected or (r.status='resolved' and operation<>'followup') then
      raise exception 'Request changed' using errcode='PT409';
    end if;
    update public.support_requests set revision=revision+1,updated_at=clock_timestamp(),
      status=case operation when 'reply' then 'answered' when 'resolve' then 'resolved' else 'open' end
      where id=ticket and organization_id=org returning * into r;
  end if;
  insert into public.support_messages(organization_id,request_id,revision,author_id,action,body)
    values(org,r.id,r.revision,actor,operation,message);
  return r.id;
end $$;
create function public.post_support_message(org uuid, ticket uuid, expected integer, operation text, message text,
  topic text, category_name text, workflow uuid, nonce uuid)
returns uuid language sql security invoker set search_path='' as $$
  select private.post_support_message(org,ticket,expected,operation,message,topic,category_name,workflow,nonce)
$$;
revoke all on function private.post_support_message(uuid,uuid,integer,text,text,text,text,uuid,uuid),
  public.post_support_message(uuid,uuid,integer,text,text,text,text,uuid,uuid) from public,anon,authenticated;
grant execute on function private.post_support_message(uuid,uuid,integer,text,text,text,text,uuid,uuid),
  public.post_support_message(uuid,uuid,integer,text,text,text,text,uuid,uuid) to authenticated;

-- One current notice per item. Retracted incidents vanish immediately. Private notes
-- and timestamp-only edits never produce a new unread indicator.
create index client_updates_latest on public.client_incident_updates(organization_id,incident_id,published_at desc,update_id desc);
create view public.notification_sources with (security_invoker=true) as
  select r.organization_id,r.requester_id membership_id,'support'::text kind,r.id item_id,
    r.revision::text version,r.subject title,r.status,r.updated_at occurred_at
  from public.support_requests r where r.requester_id=private.legal_actor(r.organization_id) and r.status in ('answered','resolved')
  union all
  select i.organization_id,private.legal_actor(i.organization_id),'incident',i.incident_id,
    i.status||':'||coalesce(u.update_id::text,'-'),i.title,i.status,
    greatest(i.started_at,i.resolved_at,u.published_at)
  from public.client_incidents i
  left join lateral (
    select update_id,published_at from public.client_incident_updates
    where organization_id=i.organization_id and incident_id=i.incident_id
    order by published_at desc,update_id desc limit 1
  ) u on true
  where i.status<>'dismissed' and private.workspace_ready(i.organization_id);
create table public.notification_reads (
  organization_id uuid not null,
  membership_id uuid not null,
  kind text not null,
  item_id uuid not null,
  version text not null check (char_length(version) between 1 and 64),
  read_at timestamptz not null default clock_timestamp(),
  primary key(organization_id,membership_id,kind,item_id,version),
  foreign key(organization_id,membership_id) references public.organization_memberships(organization_id,id) on delete cascade
);
alter table public.notification_reads enable row level security;
create policy own_receipts on public.notification_reads for select to authenticated using (
  membership_id=private.legal_actor(organization_id) and private.workspace_ready(organization_id)
);
create policy read_visible_update on public.notification_reads for insert to authenticated with check (
  membership_id=private.legal_actor(organization_id) and private.workspace_ready(organization_id)
  and exists (select 1 from public.notification_sources n where n.organization_id=notification_reads.organization_id
    and n.membership_id=notification_reads.membership_id and n.kind=notification_reads.kind
    and n.item_id=notification_reads.item_id and n.version=notification_reads.version)
);
create view public.workspace_notifications with (security_invoker=true) as
  select s.*, r.read_at from public.notification_sources s left join public.notification_reads r
    using(organization_id,membership_id,kind,item_id,version);
revoke all on public.notification_sources,public.notification_reads,public.workspace_notifications from public,anon,authenticated;
grant select on public.notification_sources,public.notification_reads,public.workspace_notifications to authenticated;
grant insert(organization_id,membership_id,kind,item_id,version) on public.notification_reads to authenticated;
