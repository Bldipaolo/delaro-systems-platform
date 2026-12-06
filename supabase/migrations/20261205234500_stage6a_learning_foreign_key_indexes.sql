-- Cover Stage 6A learning foreign keys used for tenant-scoped actor and
-- relationship checks. Fresh indexes may remain unused until pilot volume.
create index incident_reviews_created_by_fk_idx on public.incident_post_incident_reviews (organization_id,created_by_membership_id);
create index incident_reviews_updated_by_fk_idx on public.incident_post_incident_reviews (organization_id,updated_by_membership_id);
create index incident_reviews_completed_by_fk_idx on public.incident_post_incident_reviews (organization_id,completed_by_membership_id) where completed_by_membership_id is not null;
create index incident_follow_up_created_by_fk_idx on public.incident_follow_up_actions (organization_id,created_by_membership_id);
create index incident_follow_up_updated_by_fk_idx on public.incident_follow_up_actions (organization_id,updated_by_membership_id);
create index incident_runbooks_workflow_fk_idx on public.incident_runbooks (organization_id,workflow_id) where workflow_id is not null;
create index incident_runbooks_created_by_fk_idx on public.incident_runbooks (organization_id,created_by_membership_id);
create index incident_runbooks_updated_by_fk_idx on public.incident_runbooks (organization_id,updated_by_membership_id);
create index incident_runbook_steps_created_by_fk_idx on public.incident_runbook_steps (organization_id,created_by_membership_id);
create index incident_runbook_links_linked_by_fk_idx on public.incident_runbook_links (organization_id,linked_by_membership_id);
