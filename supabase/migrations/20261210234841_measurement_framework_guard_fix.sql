-- Trigger records expose different columns for baselines and observations.
-- Keep observation-only fields inside a table-specific branch.
create or replace function private.pilot_guard_measurement() returns trigger
language plpgsql security definer set search_path = '' as $$
declare source_ok boolean; strict_spec boolean := false;
begin
  if tg_op in ('UPDATE','DELETE') and old.verification_status='verified' then raise exception 'Verified measurement is immutable'; end if;
  if tg_op='DELETE' then return old; end if;
  if tg_op='INSERT' and new.verification_status='verified' then raise exception 'Submit measurement before review'; end if;
  if tg_op='UPDATE' and (new.organization_id,new.metric_id) is distinct from (old.organization_id,old.metric_id) then
    raise exception 'Measurement ownership is immutable';
  end if;
  if tg_table_name='metric_observations' then
    if tg_op='UPDATE' then
      if (new.observation_classification,new.processing_started_at,new.processing_completed_at,new.duration_basis,new.workflow_version,
          new.workflow_execution_id,new.measurement_specification_id,new.measurement_definition_version,new.provenance_validated)
        is distinct from
         (old.observation_classification,old.processing_started_at,old.processing_completed_at,old.duration_basis,old.workflow_version,
          old.workflow_execution_id,old.measurement_specification_id,old.measurement_definition_version,old.provenance_validated) then
        if not (auth.uid() is null and old.measurement_specification_id is null and new.measurement_specification_id is not null
          and (new.observation_classification,new.processing_started_at,new.processing_completed_at,new.duration_basis,new.workflow_version,new.workflow_execution_id)
            is not distinct from
              (old.observation_classification,old.processing_started_at,old.processing_completed_at,old.duration_basis,old.workflow_version,old.workflow_execution_id)) then
          raise exception 'Observation provenance is immutable';
        end if;
      end if;
    end if;
  end if;
  if new.verification_status='verified' then
    if tg_table_name='metric_observations' then
      select exists(select 1 from public.measurement_specifications s where s.id=new.measurement_specification_id
        and s.organization_id=new.organization_id and s.metric_id=new.metric_id and s.provenance_policy='strict_production') into strict_spec;
      if new.observation_classification in ('synthetic_connectivity','controlled_internal') then
        raise exception 'Synthetic or controlled observations cannot be verified';
      end if;
      if strict_spec and (new.observation_classification<>'representative' or not new.provenance_validated) then
        raise exception 'Strict measurements require validated representative provenance';
      end if;
      if new.measured_at>now() then raise exception 'Future observation cannot be verified'; end if;
    elsif tg_table_name='metric_baselines' then
      select exists(select 1 from public.measurement_specifications s where s.id=new.measurement_specification_id
        and s.organization_id=new.organization_id and s.metric_id=new.metric_id and s.provenance_policy='strict_production') into strict_spec;
      if exists(select 1 from public.measurement_specifications s where s.organization_id=new.organization_id
          and s.metric_id=new.metric_id and s.status='active' and s.provenance_policy='strict_production')
        and (not strict_spec or new.baseline_candidate_id is null or new.sample_size is null
          or new.sample_size<(select minimum_baseline_sample_count from public.measurement_specifications where id=new.measurement_specification_id)) then
        raise exception 'Strict baselines require a sufficient human-reviewed candidate';
      end if;
    end if;
    select exists(select 1 from public.measurement_evidence e where e.organization_id=new.organization_id
      and e.metric_id=new.metric_id and e.id=new.evidence_id and e.verification_status='verified' and e.client_visible) into source_ok;
    if not source_ok then raise exception 'Verified measurement requires verified published evidence'; end if;
    if new.period_end>current_date then raise exception 'Future measurement period cannot be verified'; end if;
    new.verified_by_membership_id:=private.pilot_internal_reviewer(new.organization_id);
    new.verified_at:=now();
  else
    new.verified_by_membership_id:=null; new.verified_at:=null;
  end if;
  return new;
end $$;
revoke all on function private.pilot_guard_measurement() from public,anon,authenticated;
