-- Cover Stage 6A tenant-composite foreign keys used by joins and cascades.
create index incidents_primary_signal_fk_idx on public.incidents (organization_id,primary_signal_id);
create index incidents_system_fk_idx on public.incidents (organization_id,system_id);
create index incidents_area_fk_idx on public.incidents (organization_id,operational_area_id);
create index incidents_created_by_fk_idx on public.incidents (organization_id,created_by_membership_id);
create index incidents_reported_by_fk_idx on public.incidents (organization_id,reported_by_membership_id);
create index incidents_owner_assigned_by_fk_idx on public.incidents (organization_id,owner_assigned_by_membership_id);
create index incidents_client_reviewed_by_fk_idx on public.incidents (organization_id,client_reviewed_by_membership_id);

create index incident_internal_details_investigation_fk_idx on public.incident_internal_details (organization_id,linked_investigation_id);
create index incident_internal_details_updated_by_fk_idx on public.incident_internal_details (organization_id,updated_by_membership_id);
create index incident_signal_links_linked_by_fk_idx on public.incident_signal_links (organization_id,linked_by_membership_id);
create index incident_events_actor_fk_idx on public.incident_events (organization_id,actor_membership_id);
create index incident_notes_actor_fk_idx on public.incident_notes (organization_id,actor_membership_id);
create index incident_mitigations_actor_fk_idx on public.incident_mitigations (organization_id,actor_membership_id);
create index incident_client_updates_created_by_fk_idx on public.incident_client_updates (organization_id,created_by_membership_id);
create index incident_client_updates_reviewed_by_fk_idx on public.incident_client_updates (organization_id,reviewed_by_membership_id);

create index client_incidents_workflow_fk_idx on public.client_incidents (organization_id,workflow_id);
create index client_incidents_source_fk_idx on public.client_incidents (organization_id,measurement_source_id);
create index client_incidents_system_fk_idx on public.client_incidents (organization_id,system_id);
create index client_incidents_process_fk_idx on public.client_incidents (organization_id,process_id);
create index client_incidents_area_fk_idx on public.client_incidents (organization_id,operational_area_id);
create index client_incidents_metric_fk_idx on public.client_incidents (organization_id,metric_id);
