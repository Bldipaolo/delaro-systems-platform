-- Stage 6A checkpoint 6: reviewed post-incident learning and non-executable
-- runbook guidance. These records never invoke client systems.

create table public.incident_post_incident_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  status text not null default 'draft' check (status in ('draft','in_review','complete')),
  summary text check (summary is null or length(summary)<=5000),
  impact text check (impact is null or length(impact)<=5000),
  timeline_summary text check (timeline_summary is null or length(timeline_summary)<=10000),
  what_happened text check (what_happened is null or length(what_happened)<=10000),
  contributing_factors text check (contributing_factors is null or length(contributing_factors)<=10000),
  what_worked text check (what_worked is null or length(what_worked)<=10000),
  what_failed text check (what_failed is null or length(what_failed)<=10000),
  prevention_opportunities text check (prevention_opportunities is null or length(prevention_opportunities)<=10000),
  constraint_id uuid,
  investigation_id uuid,
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  completed_by_membership_id uuid,
  completed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,incident_id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,constraint_id) references public.process_constraints(organization_id,id) on delete restrict,
  foreign key (organization_id,investigation_id) references public.constraint_investigations(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,completed_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status='complete')=(completed_at is not null and completed_by_membership_id is not null)),
  check (status<>'complete' or (
    length(trim(coalesce(summary,'')))>=10 and length(trim(coalesce(impact,'')))>=10
    and length(trim(coalesce(what_happened,'')))>=10
    and length(trim(coalesce(prevention_opportunities,'')))>=10
  ))
);

create table public.incident_follow_up_actions (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  review_id uuid,
  action_type text not null check (action_type in ('monitoring','threshold','investigation','constraint','runbook','improvement','other')),
  title text not null check (length(trim(title)) between 3 and 240),
  description text check (description is null or length(description)<=5000),
  status text not null default 'proposed' check (status in ('proposed','accepted','in_progress','completed','cancelled')),
  owner_membership_id uuid,
  due_date date,
  completed_at timestamptz,
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,review_id) references public.incident_post_incident_reviews(organization_id,id) on delete cascade,
  foreign key (organization_id,owner_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((status='completed')=(completed_at is not null))
);

create table public.incident_runbooks (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  name text not null check (length(trim(name)) between 3 and 180),
  description text check (description is null or length(description)<=3000),
  category text check (category is null or category in ('workflow_failure','source_outage','authentication','integration_failure','data_freshness','performance_degradation','processing_backlog','external_provider_outage','business_process_disruption','other')),
  workflow_id uuid,
  document_url text check (document_url is null or document_url ~ '^https://'),
  status text not null default 'draft' check (status in ('draft','active','retired')),
  owner_membership_id uuid,
  created_by_membership_id uuid not null,
  updated_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (organization_id,id),
  foreign key (organization_id,workflow_id) references public.implementation_workflows(organization_id,id) on delete cascade,
  foreign key (organization_id,owner_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  foreign key (organization_id,updated_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create table public.incident_runbook_steps (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  runbook_id uuid not null,
  sequence integer not null check (sequence between 1 and 1000),
  step_type text not null check (step_type in ('informational','manual_action','approval_required','future_automatable')),
  instruction text not null check (length(trim(instruction)) between 3 and 5000),
  expected_result text check (expected_result is null or length(expected_result)<=3000),
  approval_requirement text check (approval_requirement is null or length(approval_requirement)<=1000),
  created_by_membership_id uuid not null,
  created_at timestamptz not null default now(),
  unique (organization_id,id),
  unique (organization_id,runbook_id,sequence),
  foreign key (organization_id,runbook_id) references public.incident_runbooks(organization_id,id) on delete cascade,
  foreign key (organization_id,created_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict,
  check ((step_type='approval_required')=(approval_requirement is not null)),
  check (instruction !~* '(password[[:space:]]*[:=]|bearer[[:space:]]+[a-z0-9._~-]{8,}|api[_-]?key[[:space:]]*[:=]|secret[[:space:]]*[:=])')
);

create table public.incident_runbook_links (
  organization_id uuid not null references public.organizations(id) on delete cascade,
  incident_id uuid not null,
  runbook_id uuid not null,
  linked_by_membership_id uuid not null,
  linked_at timestamptz not null default now(),
  primary key (organization_id,incident_id,runbook_id),
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete cascade,
  foreign key (organization_id,runbook_id) references public.incident_runbooks(organization_id,id) on delete cascade,
  foreign key (organization_id,linked_by_membership_id) references public.organization_memberships(organization_id,id) on delete restrict
);

create index incident_reviews_constraint_idx on public.incident_post_incident_reviews (organization_id,constraint_id) where constraint_id is not null;
create index incident_reviews_investigation_idx on public.incident_post_incident_reviews (organization_id,investigation_id) where investigation_id is not null;
create index incident_follow_up_incident_idx on public.incident_follow_up_actions (organization_id,incident_id,status,due_date,id);
create index incident_follow_up_review_idx on public.incident_follow_up_actions (organization_id,review_id) where review_id is not null;
create index incident_follow_up_owner_idx on public.incident_follow_up_actions (organization_id,owner_membership_id) where owner_membership_id is not null;
create index incident_runbooks_match_idx on public.incident_runbooks (organization_id,status,category,workflow_id,name);
create index incident_runbooks_owner_idx on public.incident_runbooks (organization_id,owner_membership_id) where owner_membership_id is not null;
create index incident_runbook_steps_idx on public.incident_runbook_steps (organization_id,runbook_id,sequence);
create index incident_runbook_links_runbook_idx on public.incident_runbook_links (organization_id,runbook_id,incident_id);

create function private.stage6a_guard_learning_record() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if (select auth.role())='service_role' then raise insufficient_privilege using message='Post-incident learning requires human review'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  if tg_op='INSERT' then
    new.created_by_membership_id:=actor;
  elsif new.organization_id is distinct from old.organization_id or new.id is distinct from old.id
    or new.created_by_membership_id is distinct from old.created_by_membership_id then
    raise check_violation using message='Learning record identity is immutable';
  end if;
  new.updated_by_membership_id:=actor;
  if tg_table_name='incident_post_incident_reviews' then
    if new.status='complete' and (tg_op='INSERT' or old.status<>'complete') then
      new.completed_by_membership_id:=actor; new.completed_at:=clock_timestamp();
    elsif new.status<>'complete' then
      new.completed_by_membership_id:=null; new.completed_at:=null;
    end if;
  elsif tg_table_name='incident_follow_up_actions' then
    if new.status='completed' and (tg_op='INSERT' or old.status<>'completed') then new.completed_at:=clock_timestamp();
    elsif new.status<>'completed' then new.completed_at:=null; end if;
  end if;
  return new;
end $$;
revoke all on function private.stage6a_guard_learning_record() from public,anon,authenticated,service_role;
create trigger incident_reviews_guard before insert or update on public.incident_post_incident_reviews for each row execute function private.stage6a_guard_learning_record();
create trigger incident_follow_up_guard before insert or update on public.incident_follow_up_actions for each row execute function private.stage6a_guard_learning_record();
create trigger incident_runbooks_guard before insert or update on public.incident_runbooks for each row execute function private.stage6a_guard_learning_record();

create function private.stage6a_guard_runbook_child() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid;
begin
  if (select auth.role())='service_role' then raise insufficient_privilege using message='Runbooks require human review'; end if;
  actor:=private.stage6a_incident_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal incident access required'; end if;
  if tg_op='INSERT' then
    if tg_table_name='incident_runbook_steps' then new.created_by_membership_id:=actor;
    else new.linked_by_membership_id:=actor; end if;
  else
    raise insufficient_privilege using message='Runbook history is append-only';
  end if;
  return new;
end $$;
revoke all on function private.stage6a_guard_runbook_child() from public,anon,authenticated,service_role;
create trigger incident_runbook_steps_guard before insert or update or delete on public.incident_runbook_steps for each row execute function private.stage6a_guard_runbook_child();
create trigger incident_runbook_links_guard before insert or update or delete on public.incident_runbook_links for each row execute function private.stage6a_guard_runbook_child();

create function private.stage6a_require_significant_review() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status='closed' and old.status<>'closed' and new.significant and not exists(
    select 1 from public.incident_post_incident_reviews review
    where review.organization_id=new.organization_id and review.incident_id=new.id and review.status='complete'
  ) then raise check_violation using message='Significant incidents require a completed post-incident review before closure'; end if;
  return new;
end $$;
revoke all on function private.stage6a_require_significant_review() from public,anon,authenticated,service_role;
create trigger incidents_require_significant_review before update on public.incidents
  for each row execute function private.stage6a_require_significant_review();

alter table public.incident_post_incident_reviews enable row level security;
alter table public.incident_follow_up_actions enable row level security;
alter table public.incident_runbooks enable row level security;
alter table public.incident_runbook_steps enable row level security;
alter table public.incident_runbook_links enable row level security;
revoke all on public.incident_post_incident_reviews,public.incident_follow_up_actions,public.incident_runbooks,public.incident_runbook_steps,public.incident_runbook_links from anon,authenticated;
grant select,insert,update on public.incident_post_incident_reviews,public.incident_follow_up_actions,public.incident_runbooks to authenticated;
grant select,insert on public.incident_runbook_steps,public.incident_runbook_links to authenticated;

create policy "Internal users manage incident reviews" on public.incident_post_incident_reviews for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident follow ups" on public.incident_follow_up_actions for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident runbooks" on public.incident_runbooks for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident runbook steps" on public.incident_runbook_steps for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));
create policy "Internal users manage incident runbook links" on public.incident_runbook_links for all to authenticated
  using (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]))
  with check (private.has_org_role(organization_id,array['delaro_admin','delaro_consultant']::public.organization_member_role[]));

comment on table public.incident_runbook_steps is 'Internal guidance only. Step types disclose manual, approval-required, or future automation boundaries; no execution is implemented.';
