-- Human review is not equivalent to a membership-shaped subject on a
-- privileged JWT. Explicitly block service-role/automation writers from all
-- Stage 5C review mutations, even if a request context accidentally retains a
-- user subject.

create function private.stage5c_block_automation_writer() returns trigger
language plpgsql security definer set search_path='' as $$
declare request_role text;
begin
  request_role:=coalesce(current_setting('request.jwt.claim.role',true),(select auth.jwt()->>'role'),'');
  if request_role='service_role' then
    raise insufficient_privilege using message='Stage 5C review actions require an authenticated human Delaro user';
  end if;
  return new;
end $$;

revoke all on function private.stage5c_block_automation_writer() from public,anon,authenticated;

do $$ declare table_name text;
begin
  foreach table_name in array array[
    'constraint_investigations','investigation_questions','investigation_evidence_requests',
    'investigation_evidence','causal_mechanisms','causal_mechanism_evidence',
    'intervention_options','intervention_option_evaluations','intervention_cost_assumptions',
    'investigation_recommendations','recommendation_alternatives','recommendation_evidence',
    'recommendation_measurement_plans'
  ] loop
    execute format('create trigger stage5c_00_human_only before insert or update on public.%I for each row execute function private.stage5c_block_automation_writer()',table_name);
  end loop;
end $$;
