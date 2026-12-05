-- Both notes and mitigations share the response-event trigger. Resolve
-- table-specific fields through JSON so the generic trigger record remains safe.
create or replace function private.stage6a_record_response_event() returns trigger
language plpgsql security definer set search_path='' as $$
declare response jsonb; response_type text; response_time timestamptz;
begin
  response:=to_jsonb(new);
  response_type:=case tg_table_name when 'incident_notes' then 'note_added' else 'mitigation_recorded' end;
  response_time:=coalesce((response->>'occurred_at')::timestamptz,(response->>'created_at')::timestamptz,clock_timestamp());
  insert into public.incident_events(organization_id,incident_id,event_type,summary,actor_membership_id,occurred_at)
  values(new.organization_id,new.incident_id,response_type,
    case tg_table_name when 'incident_notes' then 'Internal ' || replace(response->>'note_type','_',' ') || ' note added.'
      else 'Mitigation action recorded.' end,
    new.actor_membership_id,response_time);
  return new;
end $$;
revoke all on function private.stage6a_record_response_event() from public,anon,authenticated,service_role;
