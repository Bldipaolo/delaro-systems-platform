-- Stage 5C prerequisite: preserve hypothesis lineage while allowing distinct
-- operational patterns to coexist inside the same process.

alter table public.constraint_hypotheses
  add column pattern_key text,
  add column identity_version smallint not null default 1 check (identity_version between 1 and 2),
  add column pattern_dimensions jsonb not null default '{}'::jsonb check (jsonb_typeof(pattern_dimensions)='object'),
  add constraint constraint_hypotheses_pattern_key_format check (
    pattern_key is null or pattern_key ~ '^[0-9a-f]{64}$'
  );

create unique index constraint_hypotheses_pattern_key_unique
  on public.constraint_hypotheses(organization_id,pattern_key)
  where pattern_key is not null;

create function private.stage5c_guard_pattern_identity() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if new.pattern_key is not null and new.identity_version<>2 then
    raise check_violation using message='Semantic pattern keys require identity version 2';
  end if;
  if tg_op='UPDATE' then
    if old.pattern_key is not null and new.pattern_key is distinct from old.pattern_key then
      raise check_violation using message='Constraint pattern identity is immutable once assigned';
    end if;
    if new.identity_version<old.identity_version then
      raise check_violation using message='Constraint identity version cannot move backward';
    end if;
    if old.pattern_key is not null and new.pattern_dimensions is distinct from old.pattern_dimensions then
      raise check_violation using message='Constraint pattern dimensions are immutable once assigned';
    end if;
  end if;
  return new;
end $$;

create trigger constraint_hypotheses_pattern_identity_guard
  before insert or update on public.constraint_hypotheses
  for each row execute function private.stage5c_guard_pattern_identity();

create index constraint_hypotheses_pattern_dimensions_idx
  on public.constraint_hypotheses using gin(pattern_dimensions);
