-- Stage 5A hardening: persistence is explicit and detector-specific.
-- A plateau that remains beyond a material threshold is persistent even when
-- each new observation is not worse than the previous observation.

alter table public.operational_signal_rules
  add column persistence_mode text not null default 'immediate'
    check (persistence_mode in ('immediate','consecutive_breaches','consecutive_evaluations','sustained_duration')),
  add column minimum_persistence_minutes integer
    check (minimum_persistence_minutes is null or minimum_persistence_minutes between 15 and 525600);

alter table public.operational_signal_rules disable trigger operational_signal_rules_guard;

update public.operational_signal_rules
set persistence_mode = case
  when signal_type='metric_deterioration' then 'consecutive_breaches'
  when signal_type in ('workflow_failure_rate','workflow_duration') then 'consecutive_evaluations'
  else 'immediate'
end,
minimum_consecutive_periods = case
  when signal_type in ('workflow_failure_rate','workflow_duration') then greatest(minimum_consecutive_periods,2)
  else minimum_consecutive_periods
end;

alter table public.operational_signal_rules enable trigger operational_signal_rules_guard;

alter table public.operational_signal_rules
  add constraint operational_signal_rules_persistence_configuration_check check (
    (persistence_mode='sustained_duration' and minimum_persistence_minutes is not null)
    or (persistence_mode<>'sustained_duration' and minimum_persistence_minutes is null)
  );

comment on column public.operational_signal_rules.persistence_mode is
  'immediate: one material breach; consecutive_breaches: trailing observations beyond threshold; consecutive_evaluations: repeated breached evaluation windows; sustained_duration: continuously breached elapsed time.';
