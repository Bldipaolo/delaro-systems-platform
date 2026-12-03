-- Stage 5B synthesis provenance: normal evaluations can be retained as
-- counterevidence without copying raw telemetry into the hypothesis layer.

alter table public.operational_signal_evaluations
  add constraint operational_signal_evaluations_organization_id_id_key unique (organization_id,id);

alter table public.constraint_hypothesis_evidence
  drop constraint constraint_hypothesis_evidence_source_type_check,
  add column evidence_key text not null default encode(gen_random_bytes(32),'hex')
    check (evidence_key ~ '^[0-9a-f]{64}$'),
  add column signal_evaluation_id uuid,
  add constraint constraint_hypothesis_evidence_source_type_check check (
    source_type in ('signal','metric','workflow','measurement_source','process','process_step','system','analyst_note')
  ),
  add constraint constraint_hypothesis_evidence_evaluation_fk
    foreign key (organization_id,signal_evaluation_id)
    references public.operational_signal_evaluations(organization_id,id) on delete restrict,
  add constraint constraint_hypothesis_evidence_key_unique
    unique (organization_id,hypothesis_id,evidence_key);

create index constraint_hypothesis_evidence_evaluation_idx
  on public.constraint_hypothesis_evidence (organization_id,signal_evaluation_id)
  where signal_evaluation_id is not null;
