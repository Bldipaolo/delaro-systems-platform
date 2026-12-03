-- Stage 5B: only reviewed hypotheses may become formal constraints, and only
-- confirmed constraints may be promoted into opportunities. Both operations
-- are atomic and retain database-derived analyst attribution.

alter table public.process_constraints
  add column source_hypothesis_id uuid,
  add column confirmed_by_membership_id uuid,
  add column confirmed_at timestamptz,
  add constraint process_constraints_source_hypothesis_fk
    foreign key (organization_id,source_hypothesis_id)
    references public.constraint_hypotheses(organization_id,id) on delete restrict,
  add constraint process_constraints_confirmed_by_fk
    foreign key (organization_id,confirmed_by_membership_id)
    references public.organization_memberships(organization_id,id) on delete restrict,
  add constraint process_constraints_hypothesis_confirmation_check check (
    source_hypothesis_id is null or (confirmed_by_membership_id is not null and confirmed_at is not null)
  );

create index process_constraints_source_hypothesis_idx
  on public.process_constraints (organization_id,source_hypothesis_id)
  where source_hypothesis_id is not null;

alter table public.opportunities
  add column source_hypothesis_id uuid,
  add column promoted_by_membership_id uuid,
  add column promoted_at timestamptz,
  add constraint opportunities_source_hypothesis_fk
    foreign key (organization_id,source_hypothesis_id)
    references public.constraint_hypotheses(organization_id,id) on delete restrict,
  add constraint opportunities_promoted_by_fk
    foreign key (organization_id,promoted_by_membership_id)
    references public.organization_memberships(organization_id,id) on delete restrict,
  add constraint opportunities_hypothesis_promotion_check check (
    source_hypothesis_id is null or (promoted_by_membership_id is not null and promoted_at is not null)
  );

create unique index opportunities_source_hypothesis_idx
  on public.opportunities (organization_id,source_hypothesis_id)
  where source_hypothesis_id is not null;

create function private.stage5b_stamp_constraint_confirmation() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; hypothesis_status text;
begin
  if new.source_hypothesis_id is null then return new; end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint review is required'; end if;
  select status into hypothesis_status from public.constraint_hypotheses
    where organization_id=new.organization_id and id=new.source_hypothesis_id for share;
  if hypothesis_status is distinct from 'supported' and not (
    tg_op='UPDATE' and old.source_hypothesis_id=new.source_hypothesis_id and hypothesis_status='confirmed'
  ) then raise check_violation using message='Only a supported hypothesis may be confirmed as a constraint'; end if;
  if tg_op='INSERT' or old.source_hypothesis_id is distinct from new.source_hypothesis_id then
    new.confirmed_by_membership_id:=actor;
    new.confirmed_at:=clock_timestamp();
  elsif new.confirmed_by_membership_id is distinct from old.confirmed_by_membership_id
    or new.confirmed_at is distinct from old.confirmed_at then
    raise check_violation using message='Constraint confirmation attribution is immutable';
  end if;
  return new;
end $$;

create trigger process_constraints_hypothesis_confirmation
  before insert or update on public.process_constraints
  for each row execute function private.stage5b_stamp_constraint_confirmation();

create function private.stage5b_stamp_opportunity_promotion() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; hypothesis_status text;
begin
  if new.source_hypothesis_id is null then return new; end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal opportunity review is required'; end if;
  select status into hypothesis_status from public.constraint_hypotheses
    where organization_id=new.organization_id and id=new.source_hypothesis_id for share;
  if hypothesis_status is distinct from 'confirmed' then
    raise check_violation using message='Only a confirmed hypothesis may be promoted to an opportunity';
  end if;
  if tg_op='INSERT' or old.source_hypothesis_id is distinct from new.source_hypothesis_id then
    new.promoted_by_membership_id:=actor;
    new.promoted_at:=clock_timestamp();
  elsif new.promoted_by_membership_id is distinct from old.promoted_by_membership_id
    or new.promoted_at is distinct from old.promoted_at
    or new.source_hypothesis_id is distinct from old.source_hypothesis_id then
    raise check_violation using message='Opportunity promotion attribution is immutable';
  end if;
  return new;
end $$;

create trigger opportunities_hypothesis_promotion
  before insert or update on public.opportunities
  for each row execute function private.stage5b_stamp_opportunity_promotion();

create or replace function private.stage5b_guard_hypothesis() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; service_writer boolean := (select auth.role())='service_role'; support_count integer; constraint_source uuid;
begin
  if tg_op='UPDATE' and (new.organization_id is distinct from old.organization_id or new.id is distinct from old.id or new.cluster_key is distinct from old.cluster_key) then
    raise check_violation using message='Constraint hypothesis identity is immutable';
  end if;
  if service_writer then
    if tg_op='INSERT' and new.status<>'candidate' then
      raise insufficient_privilege using message='Automated synthesis may create candidate hypotheses only';
    end if;
    if tg_op='UPDATE' and (
      new.status is distinct from old.status
      or new.analyst_notes is distinct from old.analyst_notes
      or new.linked_constraint_id is distinct from old.linked_constraint_id
      or new.opportunity_id is distinct from old.opportunity_id
      or new.confirmed_by_membership_id is distinct from old.confirmed_by_membership_id
      or new.rejected_by_membership_id is distinct from old.rejected_by_membership_id
    ) then raise insufficient_privilege using message='Automated synthesis cannot perform human review actions'; end if;
    return new;
  end if;
  actor:=private.stage5b_internal_actor(new.organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint intelligence access required'; end if;
  if tg_op='INSERT' then new.created_by_membership_id:=actor; end if;
  new.updated_by_membership_id:=actor;
  if tg_op='UPDATE' and new.status is distinct from old.status and not (
    (old.status='candidate' and new.status in ('investigating','rejected'))
    or (old.status='investigating' and new.status in ('supported','rejected'))
    or (old.status='supported' and new.status in ('investigating','confirmed','rejected'))
    or (old.status='rejected' and new.status='investigating')
  ) then raise check_violation using message='Invalid constraint hypothesis review transition'; end if;
  if new.status='confirmed' and (tg_op='INSERT' or old.status is distinct from 'confirmed') then
    if new.process_id is null or new.linked_constraint_id is null then
      raise check_violation using message='A mapped process and formal constraint are required for confirmation';
    end if;
    select count(*) into support_count from public.constraint_hypothesis_signal_links
      where organization_id=new.organization_id and hypothesis_id=new.id and evidence_role='supporting';
    if support_count<2 then raise check_violation using message='At least two supporting signals are required for confirmation'; end if;
    select source_hypothesis_id into constraint_source from public.process_constraints
      where organization_id=new.organization_id and id=new.linked_constraint_id;
    if constraint_source is distinct from new.id then
      raise check_violation using message='The formal constraint must retain this hypothesis as its source';
    end if;
    new.confirmed_by_membership_id:=actor; new.confirmed_at:=clock_timestamp();
    new.rejected_by_membership_id:=null; new.rejected_at:=null;
  elsif new.status='rejected' and (tg_op='INSERT' or old.status is distinct from 'rejected') then
    new.rejected_by_membership_id:=actor; new.rejected_at:=clock_timestamp();
    new.confirmed_by_membership_id:=null; new.confirmed_at:=null;
  elsif new.status not in ('confirmed','rejected') then
    new.confirmed_by_membership_id:=null; new.confirmed_at:=null;
    new.rejected_by_membership_id:=null; new.rejected_at:=null;
  end if;
  return new;
end $$;

create or replace function private.stage5b_record_hypothesis_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare actor uuid; event_name text; event_summary text;
begin
  actor:=case when (select auth.role())='service_role' then null else private.stage5b_internal_actor(new.organization_id) end;
  if tg_op='INSERT' then event_name:='created'; event_summary:=new.title || ' surfaced as a candidate constraint.';
  elsif new.status is distinct from old.status then
    event_name:=case new.status when 'investigating' then case when old.status='rejected' then 'reopened' else 'investigation_started' end
      when 'supported' then 'supported' when 'confirmed' then 'confirmed' when 'rejected' then 'rejected' else 'reevaluated' end;
    event_summary:=new.title || ' moved from ' || replace(old.status,'_',' ') || ' to ' || replace(new.status,'_',' ') || '.';
  elsif new.linked_constraint_id is distinct from old.linked_constraint_id then event_name:='constraint_linked'; event_summary:=new.title || ' was linked to a formal constraint.';
  elsif new.opportunity_id is distinct from old.opportunity_id then event_name:='opportunity_linked'; event_summary:=new.title || ' was linked to an opportunity.';
  elsif new.analyst_notes is distinct from old.analyst_notes then event_name:='note_added'; event_summary:='Internal analyst notes were updated for ' || new.title || '.';
  elsif new.confidence_score is distinct from old.confidence_score or new.last_evaluated_at is distinct from old.last_evaluated_at then event_name:='reevaluated'; event_summary:=new.title || ' was reevaluated against current evidence.';
  else return new; end if;
  insert into public.constraint_hypothesis_events(organization_id,hypothesis_id,event_type,summary,from_status,to_status,actor_membership_id)
  values(new.organization_id,new.id,event_name,event_summary,case when tg_op='UPDATE' then old.status end,new.status,actor);
  return new;
end $$;

create function public.confirm_constraint_hypothesis(
  target_organization_id uuid,
  target_hypothesis_id uuid,
  target_existing_constraint_id uuid,
  target_issue_description text,
  target_severity text,
  target_frequency text
) returns uuid language plpgsql security invoker set search_path='' as $$
declare hypothesis public.constraint_hypotheses%rowtype; actor uuid; confirmed_constraint_id uuid; support_count integer; existing_source uuid;
begin
  actor:=private.stage5b_internal_actor(target_organization_id);
  if actor is null then raise insufficient_privilege using message='Internal constraint review is required'; end if;
  select * into hypothesis from public.constraint_hypotheses
    where organization_id=target_organization_id and id=target_hypothesis_id for update;
  if not found then raise no_data_found using message='Constraint hypothesis not found'; end if;
  if hypothesis.status<>'supported' then raise check_violation using message='The hypothesis must be supported before confirmation'; end if;
  if hypothesis.process_id is null then raise check_violation using message='A mapped process is required before confirmation'; end if;
  select count(*) into support_count from public.constraint_hypothesis_signal_links
    where organization_id=target_organization_id and hypothesis_id=target_hypothesis_id and evidence_role='supporting';
  if support_count<2 then raise check_violation using message='At least two supporting signals are required before confirmation'; end if;
  if target_severity not in ('low','medium','high','critical') then raise check_violation using message='Invalid constraint severity'; end if;
  if target_frequency not in ('rare','occasional','frequent','continuous') then raise check_violation using message='Invalid constraint frequency'; end if;
  if target_existing_constraint_id is not null then
    select id,source_hypothesis_id into confirmed_constraint_id,existing_source from public.process_constraints
      where organization_id=target_organization_id and id=target_existing_constraint_id for update;
    if confirmed_constraint_id is null then raise no_data_found using message='Existing constraint not found'; end if;
    if existing_source is not null and existing_source<>target_hypothesis_id then
      raise check_violation using message='Existing constraint already has another hypothesis source';
    end if;
    update public.process_constraints set source_hypothesis_id=target_hypothesis_id
      where organization_id=target_organization_id and id=confirmed_constraint_id;
  else
    insert into public.process_constraints(
      organization_id,process_id,step_id,system_id,issue_description,severity,frequency,status,client_visible,source_hypothesis_id
    ) values (
      target_organization_id,hypothesis.process_id,hypothesis.step_id,hypothesis.system_id,
      coalesce(nullif(trim(target_issue_description),''),hypothesis.summary),target_severity,target_frequency,'investigating',false,target_hypothesis_id
    ) returning id into confirmed_constraint_id;
  end if;
  insert into public.constraint_signal_links(organization_id,constraint_id,signal_id,evidence_role,rationale,linked_by_membership_id)
    select link.organization_id,confirmed_constraint_id,link.signal_id,link.evidence_role,link.rationale,actor
    from public.constraint_hypothesis_signal_links link
    where link.organization_id=target_organization_id and link.hypothesis_id=target_hypothesis_id
    on conflict do nothing;
  update public.constraint_hypotheses set linked_constraint_id=confirmed_constraint_id,status='confirmed'
    where organization_id=target_organization_id and id=target_hypothesis_id;
  return confirmed_constraint_id;
end $$;

create function public.promote_constraint_hypothesis_to_opportunity(
  target_organization_id uuid,
  target_hypothesis_id uuid,
  target_title text,
  target_process_label text,
  target_current_state_problem text,
  target_root_cause text,
  target_business_consequence text,
  target_financial_impact smallint,
  target_frequency smallint,
  target_addressability smallint,
  target_measurement_quality smallint,
  target_strategic_leverage smallint,
  target_implementation_difficulty smallint,
  target_organizational_complexity smallint,
  target_risk smallint,
  target_evidence_quality public.evidence_quality
) returns uuid language plpgsql security invoker set search_path='' as $$
declare hypothesis public.constraint_hypotheses%rowtype; actor uuid; created_opportunity_id uuid; existing_opportunity_id uuid; score integer; priority public.opportunity_priority;
begin
  actor:=private.stage5b_internal_actor(target_organization_id);
  if actor is null then raise insufficient_privilege using message='Internal opportunity review is required'; end if;
  select * into hypothesis from public.constraint_hypotheses
    where organization_id=target_organization_id and id=target_hypothesis_id for update;
  if not found then raise no_data_found using message='Constraint hypothesis not found'; end if;
  if hypothesis.status<>'confirmed' or hypothesis.linked_constraint_id is null then
    raise check_violation using message='Only a confirmed formal constraint may become an opportunity';
  end if;
  if hypothesis.opportunity_id is not null then raise unique_violation using message='This hypothesis already has an opportunity'; end if;
  if length(trim(target_title))<3 or length(trim(target_process_label))<2
    or length(trim(target_current_state_problem))<10 or length(trim(target_business_consequence))<10 then
    raise check_violation using message='Opportunity narrative is incomplete';
  end if;
  if least(target_financial_impact,target_frequency,target_addressability,target_measurement_quality,target_strategic_leverage,
    target_implementation_difficulty,target_organizational_complexity,target_risk)<1
    or greatest(target_financial_impact,target_frequency,target_addressability,target_measurement_quality,target_strategic_leverage,
    target_implementation_difficulty,target_organizational_complexity,target_risk)>5 then
    raise check_violation using message='Opportunity diagnostic scores must be between 1 and 5';
  end if;
  select opportunity_id into existing_opportunity_id from public.constraint_diagnostics
    where organization_id=target_organization_id and constraint_id=hypothesis.linked_constraint_id for update;
  if existing_opportunity_id is not null then raise unique_violation using message='The formal constraint already has an opportunity'; end if;
  score:=target_financial_impact+target_frequency+target_addressability+target_measurement_quality+target_strategic_leverage
    -target_implementation_difficulty-target_organizational_complexity-target_risk;
  priority:=case when score>=24 then 'Critical'::public.opportunity_priority when score>=16 then 'High'::public.opportunity_priority
    when score>=8 then 'Medium'::public.opportunity_priority else 'Low'::public.opportunity_priority end;
  insert into public.opportunities(
    organization_id,title,department_or_process,current_state_problem,root_cause,business_consequence,estimated_annual_value,
    financial_impact_score,frequency_score,addressability_score,measurement_quality_score,strategic_leverage_score,
    implementation_difficulty_score,organizational_complexity_score,risk_score,opportunity_score,evidence_quality,priority,status,source_hypothesis_id
  ) values (
    target_organization_id,trim(target_title),trim(target_process_label),trim(target_current_state_problem),nullif(trim(target_root_cause),''),
    trim(target_business_consequence),null,target_financial_impact,target_frequency,target_addressability,target_measurement_quality,
    target_strategic_leverage,target_implementation_difficulty,target_organizational_complexity,target_risk,score,target_evidence_quality,priority,'Investigate',target_hypothesis_id
  ) returning id into created_opportunity_id;
  insert into public.constraint_diagnostics(organization_id,constraint_id,root_cause,business_consequence,opportunity_id)
    values(target_organization_id,hypothesis.linked_constraint_id,nullif(trim(target_root_cause),''),trim(target_business_consequence),created_opportunity_id)
    on conflict (constraint_id) do update set
      root_cause=coalesce(public.constraint_diagnostics.root_cause,excluded.root_cause),
      business_consequence=coalesce(public.constraint_diagnostics.business_consequence,excluded.business_consequence),
      opportunity_id=excluded.opportunity_id;
  update public.constraint_hypotheses set opportunity_id=created_opportunity_id
    where organization_id=target_organization_id and id=target_hypothesis_id;
  return created_opportunity_id;
end $$;

revoke all on function public.confirm_constraint_hypothesis(uuid,uuid,uuid,text,text,text) from public,anon;
revoke all on function public.promote_constraint_hypothesis_to_opportunity(uuid,uuid,text,text,text,text,text,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,public.evidence_quality) from public,anon;
grant execute on function public.confirm_constraint_hypothesis(uuid,uuid,uuid,text,text,text) to authenticated;
grant execute on function public.promote_constraint_hypothesis_to_opportunity(uuid,uuid,text,text,text,text,text,smallint,smallint,smallint,smallint,smallint,smallint,smallint,smallint,public.evidence_quality) to authenticated;
