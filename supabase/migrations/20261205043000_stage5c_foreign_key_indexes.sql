-- Cover every new Stage 5C foreign-key join path. These indexes support
-- referential actions and tenant-scoped joins as the investigation ledger grows.

create index if not exists s5c_cme_evidence_idx
  on public.causal_mechanism_evidence (organization_id, investigation_evidence_id);
create index if not exists s5c_cme_actor_idx
  on public.causal_mechanism_evidence (organization_id, linked_by_membership_id);

create index if not exists s5c_cm_constraint_idx
  on public.causal_mechanisms (organization_id, constraint_id);
create index if not exists s5c_cm_created_by_idx
  on public.causal_mechanisms (organization_id, created_by_membership_id);
create index if not exists s5c_cm_reviewed_by_idx
  on public.causal_mechanisms (organization_id, reviewed_by_membership_id);

create index if not exists s5c_ci_created_by_idx
  on public.constraint_investigations (organization_id, created_by_membership_id);
create index if not exists s5c_ci_area_idx
  on public.constraint_investigations (organization_id, operational_area_id);
create index if not exists s5c_ci_owner_idx
  on public.constraint_investigations (organization_id, owner_membership_id);
create index if not exists s5c_ci_process_idx
  on public.constraint_investigations (organization_id, process_id);
create index if not exists s5c_ci_hypothesis_idx
  on public.constraint_investigations (organization_id, source_hypothesis_id);
create index if not exists s5c_ci_step_idx
  on public.constraint_investigations (organization_id, step_id);
create index if not exists s5c_ci_system_idx
  on public.constraint_investigations (organization_id, system_id);
create index if not exists s5c_ci_updated_by_idx
  on public.constraint_investigations (organization_id, updated_by_membership_id);

create index if not exists s5c_ica_created_by_idx
  on public.intervention_cost_assumptions (organization_id, created_by_membership_id);
create index if not exists s5c_ioe_created_by_idx
  on public.intervention_option_evaluations (organization_id, created_by_membership_id);

create index if not exists s5c_io_constraint_idx
  on public.intervention_options (organization_id, constraint_id);
create index if not exists s5c_io_created_by_idx
  on public.intervention_options (organization_id, created_by_membership_id);
create index if not exists s5c_io_economic_model_idx
  on public.intervention_options (organization_id, economic_model_id);
create index if not exists s5c_io_reviewed_by_idx
  on public.intervention_options (organization_id, reviewed_by_membership_id);

create index if not exists s5c_ievent_actor_idx
  on public.investigation_events (organization_id, actor_membership_id);

create index if not exists s5c_ie_created_by_idx
  on public.investigation_evidence (organization_id, created_by_membership_id);
create index if not exists s5c_ie_document_idx
  on public.investigation_evidence (organization_id, document_id);
create index if not exists s5c_ie_hypothesis_evidence_idx
  on public.investigation_evidence (organization_id, hypothesis_evidence_id);
create index if not exists s5c_ie_measurement_source_idx
  on public.investigation_evidence (organization_id, measurement_source_id);
create index if not exists s5c_ie_metric_idx
  on public.investigation_evidence (organization_id, metric_id);
create index if not exists s5c_ie_process_idx
  on public.investigation_evidence (organization_id, process_id);
create index if not exists s5c_ie_signal_idx
  on public.investigation_evidence (organization_id, signal_id);
create index if not exists s5c_ie_system_idx
  on public.investigation_evidence (organization_id, system_id);
create index if not exists s5c_ie_workflow_idx
  on public.investigation_evidence (organization_id, workflow_id);

create index if not exists s5c_ier_created_by_idx
  on public.investigation_evidence_requests (organization_id, created_by_membership_id);
create index if not exists s5c_ier_updated_by_idx
  on public.investigation_evidence_requests (organization_id, updated_by_membership_id);

create index if not exists s5c_iq_created_by_idx
  on public.investigation_questions (organization_id, created_by_membership_id);
create index if not exists s5c_iq_updated_by_idx
  on public.investigation_questions (organization_id, updated_by_membership_id);

create index if not exists s5c_ir_constraint_idx
  on public.investigation_recommendations (organization_id, constraint_id);
create index if not exists s5c_ir_created_by_idx
  on public.investigation_recommendations (organization_id, created_by_membership_id);
create index if not exists s5c_ir_decision_idx
  on public.investigation_recommendations (organization_id, decision_id);
create index if not exists s5c_ir_implementation_idx
  on public.investigation_recommendations (organization_id, implementation_id);
create index if not exists s5c_ir_initiative_idx
  on public.investigation_recommendations (organization_id, initiative_id);
create index if not exists s5c_ir_reviewed_by_idx
  on public.investigation_recommendations (organization_id, reviewed_by_membership_id);
create index if not exists s5c_ir_selected_option_idx
  on public.investigation_recommendations (organization_id, selected_option_id);

create index if not exists s5c_ra_created_by_idx
  on public.recommendation_alternatives (organization_id, created_by_membership_id);
create index if not exists s5c_re_created_by_idx
  on public.recommendation_evidence (organization_id, created_by_membership_id);
create index if not exists s5c_rmp_created_by_idx
  on public.recommendation_measurement_plans (organization_id, created_by_membership_id);
