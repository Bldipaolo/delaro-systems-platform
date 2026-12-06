-- The trigger is shared by metric_baselines and metric_observations. Access
-- observation-only fields only inside the matching table branch so baseline
-- creation does not attempt to resolve NEW.ingestion_method.
create or replace function private.pilot_stamp_measurement_entry() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.entered_by_membership_id is distinct from old.entered_by_membership_id then
      raise exception 'Measurement author is immutable';
    end if;
    return new;
  end if;

  if tg_table_name = 'metric_observations' then
    if new.ingestion_method <> 'manual' and auth.uid() is null then
      new.entered_by_membership_id := null;
    else
      new.entered_by_membership_id := private.pilot_internal_reviewer(new.organization_id);
    end if;
  else
    new.entered_by_membership_id := private.pilot_internal_reviewer(new.organization_id);
  end if;
  return new;
end $$;

revoke all on function private.pilot_stamp_measurement_entry()
  from public,anon,authenticated,service_role;
