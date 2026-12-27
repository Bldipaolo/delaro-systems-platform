begin;
do $$
declare signature text;
begin
  foreach signature in array array[
    'generate_metric_baseline_candidate(uuid)','review_metric_baseline_candidate(uuid,text,uuid,text)',
    'get_client_workflow_monitoring(uuid)','published_workflow_performance(uuid,uuid,uuid)','workflow_process_hours(uuid,boolean)'
  ] loop
    assert not (select prosecdef from pg_proc where oid=('public.'||signature)::regprocedure);
    assert (select prosecdef from pg_proc where oid=('private.'||signature)::regprocedure);
    assert not has_function_privilege('anon','public.'||signature,'execute');
    assert not has_function_privilege('anon','private.'||signature,'execute');
    assert has_function_privilege('authenticated','public.'||signature,'execute');
    assert has_function_privilege('authenticated','private.'||signature,'execute');
  end loop;
  assert not has_function_privilege('authenticated','public.platform_readiness()','execute');
  assert not has_function_privilege('anon','public.platform_readiness()','execute');
end $$;
set local role service_role;
do $$
declare flags jsonb;
begin
  flags:=public.platform_readiness();
  assert jsonb_typeof(flags->'scan_backlog')='boolean';
  assert jsonb_typeof(flags->'reporting_gap')='boolean';
  assert flags-'scan_backlog'-'reporting_gap'='{}'::jsonb;
  assert not exists(select from public.get_client_workflow_monitoring(gen_random_uuid()));
  assert not exists(select from public.workflow_process_hours(gen_random_uuid(),true));
end $$;
reset role;
rollback;
