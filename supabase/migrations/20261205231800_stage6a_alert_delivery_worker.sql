-- Stage 6A checkpoint 5: atomically claim email alerts for an external adapter.
-- Provider credentials remain in server environment variables, never Postgres.

alter table public.incident_alerts
  add column delivery_attempt_count integer not null default 0
    check (delivery_attempt_count between 0 and 20);

create function public.claim_due_incident_email_alerts(maximum_alerts integer default 20)
returns table (
  alert_id uuid,
  organization_id uuid,
  recipient_email text,
  subject text,
  message text,
  attempt integer
)
language plpgsql security definer set search_path='' as $$
begin
  if (select auth.role()) <> 'service_role' then
    raise insufficient_privilege using message='Service role required';
  end if;
  if maximum_alerts < 1 or maximum_alerts > 100 then
    raise invalid_parameter_value using message='maximum_alerts must be between 1 and 100';
  end if;

  return query
  with due as (
    select candidate.id
    from public.incident_alerts candidate
    join public.organization_memberships membership
      on membership.organization_id=candidate.organization_id
      and membership.id=candidate.recipient_membership_id
      and membership.status='active'
    join public.profiles profile on profile.id=membership.user_id
    where candidate.channel='email'
      and candidate.status in ('pending','failed')
      and candidate.delivery_attempt_count < 5
      and profile.email is not null
      and length(trim(profile.email)) > 3
      and (
        candidate.last_attempt_at is null
        or candidate.last_attempt_at + make_interval(mins => least(60, 5 * (2 ^ candidate.delivery_attempt_count)::integer)) <= clock_timestamp()
      )
    order by candidate.first_queued_at, candidate.id
    for update of candidate skip locked
    limit maximum_alerts
  ), claimed as (
    update public.incident_alerts target
      set status='delivering',
          delivery_attempt_count=target.delivery_attempt_count+1,
          last_attempt_at=clock_timestamp()
    from due
    where target.id=due.id
    returning target.id,target.organization_id,target.recipient_membership_id,
      target.subject,target.message,target.delivery_attempt_count
  )
  select claimed.id,claimed.organization_id,profile.email,claimed.subject,
    claimed.message,claimed.delivery_attempt_count
  from claimed
  join public.organization_memberships membership
    on membership.organization_id=claimed.organization_id
    and membership.id=claimed.recipient_membership_id
  join public.profiles profile on profile.id=membership.user_id;
end $$;

revoke all on function public.claim_due_incident_email_alerts(integer) from public,anon,authenticated,service_role;
grant execute on function public.claim_due_incident_email_alerts(integer) to service_role;

comment on function public.claim_due_incident_email_alerts(integer) is
  'Claims due email alerts with row locking and bounded exponential retry. Returns message content, never provider credentials.';
