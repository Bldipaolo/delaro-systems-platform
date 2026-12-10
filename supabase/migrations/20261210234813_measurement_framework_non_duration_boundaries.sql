-- workflow_execution_id identifies any workflow-produced metric. Only duration
-- provenance requires paired processing boundaries and a duration basis.
alter table public.metric_observations
  drop constraint if exists metric_observations_processing_boundary_check,
  add constraint metric_observations_processing_boundary_check check (
    (processing_started_at is null and processing_completed_at is null and duration_basis is null)
    or (
      processing_started_at is not null and processing_completed_at is not null
      and processing_completed_at >= processing_started_at
      and processing_completed_at <= processing_started_at + interval '6 hours'
      and duration_basis is not null
    )
  );

comment on column public.metric_observations.workflow_execution_id is
  'Generic workflow execution identity; multiple metric specifications may report distinct observations for one execution.';
