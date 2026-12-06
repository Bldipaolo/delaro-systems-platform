-- Publish only meaningful incident lifecycle events into the established
-- operational activity feed. Internal notes and diagnostics never enter it.
alter table public.system_events add column incident_id uuid;
alter table public.system_events add constraint system_events_incident_tenant_fk
  foreign key (organization_id,incident_id) references public.incidents(organization_id,id) on delete set null (incident_id);
create index system_events_incident_idx on public.system_events (organization_id,incident_id) where incident_id is not null;

alter table public.system_events drop constraint system_events_event_type_check;
alter table public.system_events add constraint system_events_event_type_check check (event_type in (
  'order_sync','invoice_review','sla_breach','integration_failure','manual_override',
  'approval_completed','measurement_updated','process_changed','signal_detected','signal_recovered',
  'incident_opened','incident_acknowledged','incident_recovery','incident_resolved','other'
));

drop policy "Members read published operational events" on public.system_events;
create policy "Members read published operational events" on public.system_events for select to authenticated
  using (
    client_visible and private.is_org_member(organization_id)
    and (system_id is null or exists (select 1 from public.systems s
      where s.organization_id=system_events.organization_id and s.id=system_events.system_id and s.client_visible))
    and (process_id is null or exists (select 1 from public.processes p
      where p.organization_id=system_events.organization_id and p.id=system_events.process_id and p.client_visible))
    and (decision_id is null or exists (select 1 from public.decisions d
      where d.organization_id=system_events.organization_id and d.id=system_events.decision_id and d.client_visible))
    and (operational_signal_id is null or exists (select 1 from public.operational_signals signal
      where signal.organization_id=system_events.organization_id and signal.id=system_events.operational_signal_id
        and signal.visibility_status='client_visible'))
    and (incident_id is null or exists (select 1 from public.client_incidents incident
      where incident.organization_id=system_events.organization_id and incident.incident_id=system_events.incident_id))
  );

create function private.stage6a_publish_incident_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare incident public.incidents%rowtype; activity_type text;
begin
  if new.event_type not in ('opened','acknowledged','recovery_observed','resolved') then return new; end if;
  select * into incident from public.incidents item where item.organization_id=new.organization_id and item.id=new.incident_id;
  if not found then return new; end if;
  activity_type:=case new.event_type when 'opened' then 'incident_opened' when 'acknowledged' then 'incident_acknowledged'
    when 'recovery_observed' then 'incident_recovery' else 'incident_resolved' end;
  insert into public.system_events(
    organization_id,system_id,process_id,operational_signal_id,incident_id,event_type,severity,summary,status,source,occurred_at,client_visible
  ) values(
    incident.organization_id,incident.system_id,incident.process_id,incident.primary_signal_id,incident.id,activity_type,
    case incident.severity when 'critical' then 'critical' when 'high' then 'warning' else 'info' end,
    case new.event_type when 'opened' then incident.title || ' requires a coordinated response.'
      when 'acknowledged' then incident.title || ' has been acknowledged.'
      when 'recovery_observed' then 'Recovery evidence was observed for ' || incident.title || '.'
      else incident.title || ' has been resolved and remains subject to review.' end,
    case new.event_type when 'resolved' then 'resolved' else 'needs_attention' end,
    'Incident response',new.occurred_at,incident.client_visibility='client_visible'
  );
  return new;
end $$;
revoke all on function private.stage6a_publish_incident_activity() from public,anon,authenticated,service_role;
create trigger incident_events_activity after insert on public.incident_events
  for each row execute function private.stage6a_publish_incident_activity();
