-- Service-role automation may observe incidents, but it cannot mutate the
-- incident system of record directly. Approved security-definer functions own
-- the narrow recovery transition path.
revoke insert,update,delete on public.incidents from service_role;

comment on table public.incidents is
  'Governed incident record. Direct service-role mutations are denied; automation must use approved incident RPCs.';
