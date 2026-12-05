-- Stage 5C hardening: a missing or unknown tradeoff is not low burden.
-- Recommendation transitions require a complete, explicit review of the
-- minimum comparison set, including no-intervention options.

create or replace function private.stage5c_option_tradeoff_complete(
  target_organization_id uuid,
  target_option_id uuid
) returns boolean
language sql
stable
security definer
set search_path=''
as $$
  select coalesce((
    select option.expected_impact_label <> 'unknown'
      and 5 = (
        select count(*)
        from public.intervention_option_evaluations evaluation
        where evaluation.organization_id=target_organization_id
          and evaluation.option_id=target_option_id
          and evaluation.dimension in (
            'implementation_difficulty','organizational_complexity','risk','time_to_value','maintainability'
          )
          and evaluation.rating <> 'unknown'
      )
    from public.intervention_options option
    where option.organization_id=target_organization_id and option.id=target_option_id
  ),false)
$$;

revoke all on function private.stage5c_option_tradeoff_complete(uuid,uuid) from public,anon,authenticated;

create function private.stage5c_guard_recommendation_tradeoffs() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.status in ('recommended','approved_for_architecture')
    and (tg_op='INSERT' or old.status is distinct from new.status or old.selected_option_id is distinct from new.selected_option_id)
    and not private.stage5c_option_tradeoff_complete(new.organization_id,new.selected_option_id) then
    raise check_violation using message='A complete tradeoff review is required before recommendation';
  end if;
  return new;
end $$;

create function private.stage5c_protect_recommended_evaluations() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if exists(
    select 1 from public.investigation_recommendations recommendation
    where recommendation.organization_id=old.organization_id
      and recommendation.selected_option_id=old.option_id
      and recommendation.status in ('recommended','approved_for_architecture')
  ) then
    raise check_violation using message='Return the recommendation to review before changing selected-option tradeoffs';
  end if;
  return case when tg_op='DELETE' then old else new end;
end $$;

create function private.stage5c_protect_recommended_option_impact() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.expected_impact_label is distinct from old.expected_impact_label and exists(
    select 1 from public.investigation_recommendations recommendation
    where recommendation.organization_id=old.organization_id
      and recommendation.selected_option_id=old.id
      and recommendation.status in ('recommended','approved_for_architecture')
  ) then
    raise check_violation using message='Return the recommendation to review before changing selected-option impact';
  end if;
  return new;
end $$;

revoke all on function private.stage5c_guard_recommendation_tradeoffs() from public,anon,authenticated;
revoke all on function private.stage5c_protect_recommended_evaluations() from public,anon,authenticated;
revoke all on function private.stage5c_protect_recommended_option_impact() from public,anon,authenticated;

create trigger stage5c_01_recommendation_tradeoffs
  before insert or update on public.investigation_recommendations
  for each row execute function private.stage5c_guard_recommendation_tradeoffs();

create trigger stage5c_01_protect_recommended_evaluations
  before update or delete on public.intervention_option_evaluations
  for each row execute function private.stage5c_protect_recommended_evaluations();

create trigger stage5c_01_protect_recommended_option_impact
  before update on public.intervention_options
  for each row execute function private.stage5c_protect_recommended_option_impact();
