-- Retain each reviewed implementation, ACL and search_path in the non-exposed schema.
-- PostgREST still sees the original names, arguments, defaults and return shapes.
do $migration$
declare
  signature text;
  fn pg_proc%rowtype;
  args text;
  argtypes text;
  returns text;
  positions text;
begin
  foreach signature in array array[
    'public.generate_metric_baseline_candidate(uuid)',
    'public.review_metric_baseline_candidate(uuid,text,uuid,text)',
    'public.get_client_workflow_monitoring(uuid)',
    'public.published_workflow_performance(uuid,uuid,uuid)',
    'public.workflow_process_hours(uuid,boolean)'
  ] loop
    select * into strict fn from pg_proc where oid=signature::regprocedure;
    if not fn.prosecdef or has_function_privilege('anon',fn.oid,'execute')
        or fn.provolatile not in ('s','v') then
      raise exception 'Unexpected RPC permissions or volatility for %',signature;
    end if;
    args:=pg_get_function_arguments(fn.oid);
    argtypes:=oidvectortypes(fn.proargtypes);
    returns:=pg_get_function_result(fn.oid);
    select string_agg('$'||i::text,', ' order by i) into positions from generate_series(1,fn.pronargs) i;
    execute format('alter function public.%I(%s) set schema private',fn.proname,argtypes);
    execute format('create function public.%I(%s) returns %s language sql %s security invoker set search_path=%L begin atomic %s; end',
      fn.proname,args,returns,case when fn.provolatile='s' then 'stable' else 'volatile' end,'',
      format('select %sprivate.%I(%s)',case when fn.proretset then '* from ' else '' end,fn.proname,positions));
    execute format('revoke all on function public.%I(%s) from public,anon',fn.proname,argtypes);
    execute format('grant execute on function public.%I(%s) to authenticated,service_role',fn.proname,argtypes);
  end loop;
end $migration$;
notify pgrst,'reload schema';

-- Only the protected scheduler sees systemwide booleans. No tenant identifiers or counts.
create function public.platform_readiness() returns jsonb
language sql stable security invoker set search_path='' as $$
  select jsonb_build_object(
    'scan_backlog',exists (
      select from public.client_documents d where d.scan_status='pending'
      and d.removed_at is null and d.created_at < now()-interval '1 hour'
    ),
    'reporting_gap',exists (
      select from public.implementation_workflows w
      join public.organizations o on o.id=w.organization_id
      where o.status='active' and w.environment='production'
        and w.operational_status in ('active','failed') and w.monitoring_status in ('connected','degraded')
        and not exists (
          select from public.workflow_executions e where e.organization_id=w.organization_id
          and e.workflow_id=w.id and e.last_received_at >= now()-interval '24 hours'
        )
    )
  )
$$;
revoke all on function public.platform_readiness() from public,anon,authenticated;
grant execute on function public.platform_readiness() to service_role;
