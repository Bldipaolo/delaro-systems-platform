-- Run with an administrative SQL connection against a disposable/test project.
-- Every fixture, including transient auth users, is rolled back.
begin;

insert into auth.users (id,email) values
  ('a3100000-0000-4000-8000-000000000001','pilot-internal@example.invalid'),
  ('a3100000-0000-4000-8000-000000000002','pilot-client-a@example.invalid'),
  ('a3100000-0000-4000-8000-000000000003','pilot-client-b@example.invalid'),
  ('a3100000-0000-4000-8000-000000000004','pilot-readonly@example.invalid'),
  ('a3100000-0000-4000-8000-000000000005','pilot-client-user@example.invalid');
insert into public.organizations (id,name) values
  ('a3110000-0000-4000-8000-000000000001','Pilot test tenant A'),
  ('a3110000-0000-4000-8000-000000000002','Pilot test tenant B');
insert into public.organization_memberships (id,organization_id,user_id,role) values
  ('a3120000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3100000-0000-4000-8000-000000000001','delaro_admin'),
  ('a3120000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','a3100000-0000-4000-8000-000000000002','client_admin'),
  ('a3120000-0000-4000-8000-000000000003','a3110000-0000-4000-8000-000000000002','a3100000-0000-4000-8000-000000000003','client_admin'),
  ('a3120000-0000-4000-8000-000000000004','a3110000-0000-4000-8000-000000000001','a3100000-0000-4000-8000-000000000004','read_only'),
  ('a3120000-0000-4000-8000-000000000005','a3110000-0000-4000-8000-000000000001','a3100000-0000-4000-8000-000000000005','client_user');
insert into public.operational_areas (id,organization_id,name) values
  ('a3130000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','Test A area'),
  ('a3130000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000002','Test B area');
insert into public.processes (id,organization_id,operational_area_id,name,client_visible) values
  ('a3140000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3130000-0000-4000-8000-000000000001','Published A',true),
  ('a3140000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','a3130000-0000-4000-8000-000000000001','Internal A',false),
  ('a3140000-0000-4000-8000-000000000003','a3110000-0000-4000-8000-000000000002','a3130000-0000-4000-8000-000000000002','Published B',true);
insert into public.measurement_metrics (id,organization_id,process_id,name,unit,improvement_direction,client_visible) values
  ('a3150000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000001','Test metric','minutes','decrease',true);
insert into public.measurement_evidence (id,organization_id,metric_id,source_type,source_reference,verification_status,client_visible) values
  ('a3160000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3150000-0000-4000-8000-000000000001','system_export','Test fixture export','submitted',true);
insert into public.opportunities (id,organization_id,title,department_or_process,current_state_problem,
  business_consequence,financial_impact_score,frequency_score,addressability_score,
  measurement_quality_score,strategic_leverage_score,implementation_difficulty_score,
  organizational_complexity_score,risk_score,opportunity_score) values
  ('a3210000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'Synthetic test opportunity','Test process','Only a test fixture','Only a test consequence',
    3,3,3,3,3,3,3,3,24);
insert into public.process_constraints (id,organization_id,process_id,issue_description,severity,frequency,client_visible)
  values ('a3270000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3140000-0000-4000-8000-000000000001','Synthetic mapped constraint','high','frequent',true);
insert into public.constraint_diagnostics (constraint_id,organization_id,root_cause,business_consequence,opportunity_id,internal_notes)
  values ('a3270000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'Synthetic internal root cause','Synthetic business consequence','a3210000-0000-4000-8000-000000000001',
    'Private diagnostic note');
insert into public.initiatives (id,organization_id,opportunity_id,title,objective,client_visible) values
  ('a3220000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3210000-0000-4000-8000-000000000001','Synthetic test improvement',
    'Test that private drafts stay hidden until publication',false);
insert into public.initiative_internal_details (initiative_id,organization_id,scope_internal)
  values ('a3220000-0000-4000-8000-000000000001',
    'a3110000-0000-4000-8000-000000000001','Private test scope');
insert into public.value_models (id,organization_id,initiative_id,name,category,formula_kind,
  calculation_method,annualization_basis,benefit_stream_key) values
  ('a3230000-0000-4000-8000-000000000001',
    'a3110000-0000-4000-8000-000000000001',
    'a3220000-0000-4000-8000-000000000001',
    'Synthetic test value model','labor_savings','product',
    'Test factors multiplied','Test period','synthetic_test_stream');
insert into public.value_model_inputs (organization_id,model_id,input_key,label,role,value,unit,origin,
  source_description,client_visible) values
  ('a3110000-0000-4000-8000-000000000001','a3230000-0000-4000-8000-000000000001',
    'units','Test units','factor',2,'units','known','Synthetic test source',true),
  ('a3110000-0000-4000-8000-000000000001','a3230000-0000-4000-8000-000000000001',
    'rate','Test rate','factor',3,'USD/unit','known','Synthetic test source',true);
insert into public.value_evidence (id,organization_id,model_id,source_type,source_reference,
  verification_status,client_visible) values
  ('a3240000-0000-4000-8000-000000000001',
    'a3110000-0000-4000-8000-000000000001',
    'a3230000-0000-4000-8000-000000000001',
    'system_export','Synthetic test export','submitted',true);
insert into storage.objects (bucket_id,name) values
  ('client-documents','a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000001.pdf'),
  ('client-documents','a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000002.pdf'),
  ('client-documents','a3110000-0000-4000-8000-000000000002/a3170000-0000-4000-8000-000000000003.pdf');
insert into public.client_documents (organization_id,storage_path,file_name,mime_type,size_bytes,visibility,uploaded_by_membership_id) values
  ('a3110000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000001.pdf','Shared A.pdf','application/pdf',10,'client','a3120000-0000-4000-8000-000000000001'),
  ('a3110000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000002.pdf','Private A.pdf','application/pdf',10,'internal','a3120000-0000-4000-8000-000000000001'),
  ('a3110000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000002/a3170000-0000-4000-8000-000000000003.pdf','Shared B.pdf','application/pdf',10,'client','a3120000-0000-4000-8000-000000000003');

-- These synthetic objects stand in for files cleared by the scanner.
update public.client_documents set scan_status='clean',scanned_at=now()
 where organization_id in ('a3110000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000002');

-- Force a membership failure for one synthetic provisioning request so the
-- test can prove the organization insert rolls back with it.
create function private.reject_test_owner_membership() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.organization_id = 'a3110000-0000-4000-8000-000000000005' then
    raise exception 'Synthetic owner membership failure';
  end if;
  return new;
end $$;
create trigger reject_test_owner_membership
  before insert on public.organization_memberships
  for each row execute function private.reject_test_owner_membership();

set local role authenticated;
do $$
declare affected integer; stamped uuid; blocked boolean; gated_phase public.initiative_phase;
begin
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  if (select count(*) from public.organizations where id in
      ('a3110000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000002')) <> 1 then
    raise exception 'Client A organization isolation failed'; end if;
  if (select count(*) from public.processes where id in
      ('a3140000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000002','a3140000-0000-4000-8000-000000000003')) <> 1 then
    raise exception 'Client A process publication/isolation failed'; end if;
  if exists(select 1 from public.measurement_evidence where id='a3160000-0000-4000-8000-000000000001') then
    raise exception 'Client A can see unverified evidence'; end if;
  if not exists(select 1 from public.process_constraints where id='a3270000-0000-4000-8000-000000000001')
    or exists(select 1 from public.constraint_diagnostics where constraint_id='a3270000-0000-4000-8000-000000000001') then
    raise exception 'Published constraint or private diagnostic boundary failed'; end if;
  if exists(select 1 from public.initiatives where id='a3220000-0000-4000-8000-000000000001')
    or exists(select 1 from public.initiative_internal_details where initiative_id='a3220000-0000-4000-8000-000000000001')
    or exists(select 1 from public.value_models where id='a3230000-0000-4000-8000-000000000001') then
    raise exception 'Client A can see a private improvement or value draft'; end if;
  if (select count(*) from public.client_documents) <> 1
    or (select count(*) from storage.objects where bucket_id='client-documents') <> 1 then
    raise exception 'Client A document privacy failed'; end if;
  insert into storage.objects (bucket_id,name) values
    ('client-documents','a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000004.pdf');
  blocked := false;
  begin
    insert into storage.objects (bucket_id,name) values
      ('client-documents','a3110000-0000-4000-8000-000000000002/a3170000-0000-4000-8000-000000000005.pdf');
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Client A uploaded into tenant B storage path'; end if;
  blocked := false;
  begin
    insert into public.client_documents (organization_id,storage_path,file_name,mime_type,size_bytes,visibility,uploaded_by_membership_id)
      values ('a3110000-0000-4000-8000-000000000001',
        'a3110000-0000-4000-8000-000000000001/a3170000-0000-4000-8000-000000000004.pdf',
        'Forged internal.pdf','application/pdf',10,'internal','a3120000-0000-4000-8000-000000000002');
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Client A registered an internal-only document'; end if;
  update public.measurement_evidence set verification_status='verified'
    where id='a3160000-0000-4000-8000-000000000001';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Client A reviewed evidence'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000003',true);
  if (select count(*) from public.processes where id in
      ('a3140000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000003')) <> 1 then
    raise exception 'Client B tenant isolation failed'; end if;
  if (select count(*) from public.client_documents) <> 1
    or (select count(*) from storage.objects where bucket_id='client-documents') <> 1 then
    raise exception 'Client B document tenant isolation failed'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000004',true);
  update public.processes set name='Should not change' where id='a3140000-0000-4000-8000-000000000001';
  get diagnostics affected = row_count;
  if affected <> 0 then raise exception 'Read-only member edited process'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  if (select count(*) from public.client_documents) <> 2
    or (select count(*) from storage.objects where bucket_id='client-documents') <> 2 then
    raise exception 'Internal A document access failed'; end if;
  update public.measurement_evidence set verification_status='verified',
    verified_by_membership_id='a3120000-0000-4000-8000-000000000003',
    verified_at='2020-01-01' where id='a3160000-0000-4000-8000-000000000001';
  select verified_by_membership_id into stamped from public.measurement_evidence
    where id='a3160000-0000-4000-8000-000000000001';
  if stamped <> 'a3120000-0000-4000-8000-000000000001' then
    raise exception 'Evidence reviewer was not database-derived'; end if;
  blocked := false;
  begin
    update public.measurement_evidence set source_reference='rewritten'
      where id='a3160000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Verified evidence remained mutable'; end if;

  insert into public.metric_baselines (organization_id,metric_id,value,evidence_id,verification_status)
    values ('a3110000-0000-4000-8000-000000000001','a3150000-0000-4000-8000-000000000001',12,
      'a3160000-0000-4000-8000-000000000001','submitted');
  update public.metric_baselines set verification_status='verified',
    verified_by_membership_id='a3120000-0000-4000-8000-000000000003'
    where metric_id='a3150000-0000-4000-8000-000000000001';
  select verified_by_membership_id into stamped from public.metric_baselines
    where metric_id='a3150000-0000-4000-8000-000000000001';
  if stamped <> 'a3120000-0000-4000-8000-000000000001' then
    raise exception 'Baseline reviewer was not database-derived'; end if;
  blocked := false;
  begin
    update public.metric_baselines set value=13 where metric_id='a3150000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Verified baseline remained mutable'; end if;

  update public.initiatives set client_visible=true,client_visible_summary='Reviewed synthetic test summary'
    where id='a3220000-0000-4000-8000-000000000001';
  update public.value_models set status='active',client_visible=true
    where id='a3230000-0000-4000-8000-000000000001';
  update public.value_evidence set verification_status='verified',
    verified_by_membership_id='a3120000-0000-4000-8000-000000000003'
    where id='a3240000-0000-4000-8000-000000000001';
  insert into public.value_realization_snapshots
    (id,organization_id,model_id,period_start,period_end,measured_at,
      realized_units,unit_value,unit_label,evidence_id,verification_status)
    values ('a3250000-0000-4000-8000-000000000001',
      'a3110000-0000-4000-8000-000000000001',
      'a3230000-0000-4000-8000-000000000001',
      current_date-1,current_date,now(),2,3,'test units',
      'a3240000-0000-4000-8000-000000000001','submitted');
  update public.value_realization_snapshots set verification_status='verified',
    verified_by_membership_id='a3120000-0000-4000-8000-000000000003'
    where id='a3250000-0000-4000-8000-000000000001';
  if not exists(select 1 from public.consultant_action_center('a3110000-0000-4000-8000-000000000001') where record_id='a3250000-0000-4000-8000-000000000001' and section='outcome' and title='Verified realized value') then raise exception 'Verified period missing from portfolio'; end if;
  select verified_by_membership_id into stamped from public.value_realization_snapshots
    where id='a3250000-0000-4000-8000-000000000001';
  if stamped <> 'a3120000-0000-4000-8000-000000000001' then
    raise exception 'Realized value reviewer was not database-derived'; end if;
  blocked := false;
  begin
    update public.value_realization_snapshots set realized_units=999
      where id='a3250000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Verified realized value remained mutable'; end if;
  update public.value_models set aggregation_approved_at='2020-01-01',
    aggregation_approved_by_membership_id='a3120000-0000-4000-8000-000000000003'
    where id='a3230000-0000-4000-8000-000000000001';
  select aggregation_approved_by_membership_id into stamped from public.value_models
    where id='a3230000-0000-4000-8000-000000000001';
  if stamped <> 'a3120000-0000-4000-8000-000000000001' then
    raise exception 'Value aggregation approver was not database-derived'; end if;
  blocked := false;
  begin
    update public.value_models set recoverable_percentage=100
      where id='a3230000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Approved economic model remained mutable'; end if;
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  if not exists(select 1 from public.initiatives where id='a3220000-0000-4000-8000-000000000001')
    or not exists(select 1 from public.value_realization_snapshots where id='a3250000-0000-4000-8000-000000000001')
    or exists(select 1 from public.initiative_internal_details where initiative_id='a3220000-0000-4000-8000-000000000001') then
    raise exception 'Client publication or private scope boundary failed'; end if;
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);

  insert into public.decisions (id,organization_id,initiative_id,kind,title,context,why_needed,
    requested_from_membership_id,requested_by_membership_id,client_visible)
    values ('a3180000-0000-4000-8000-000000000001',
      'a3110000-0000-4000-8000-000000000001','a3220000-0000-4000-8000-000000000001','approval',
      'Test source confirmation','Test client selection','Human approval is required',
      'a3120000-0000-4000-8000-000000000002',
      'a3120000-0000-4000-8000-000000000001',true);
  insert into public.decision_options (id,organization_id,decision_id,title,client_visible)
    values ('a3190000-0000-4000-8000-000000000001',
      'a3110000-0000-4000-8000-000000000001',
      'a3180000-0000-4000-8000-000000000001','Confirm test source',true);
  insert into public.approvals (id,organization_id,decision_id,requested_from_membership_id)
    values ('a3200000-0000-4000-8000-000000000001',
      'a3110000-0000-4000-8000-000000000001',
      'a3180000-0000-4000-8000-000000000001',
      'a3120000-0000-4000-8000-000000000002');
  foreach gated_phase in array array['Build','Test','Deploy','Measure']::public.initiative_phase[] loop
    blocked := false;
    begin
      update public.initiatives set current_phase=gated_phase
        where id='a3220000-0000-4000-8000-000000000001';
    exception when others then blocked := true; end;
    if not blocked then raise exception 'Improvement entered % before client approval', gated_phase; end if;
  end loop;
  blocked := false;
  begin
    update public.initiatives set status='Complete'
      where id='a3220000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Improvement completed before client approval'; end if;
  blocked := false;
  begin
    update public.decisions set status='approved',
      selected_option_id='a3190000-0000-4000-8000-000000000001',decided_at=now()
      where id='a3180000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Internal user bypassed human approval'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  update public.approvals set status='approved',
    selected_option_id='a3190000-0000-4000-8000-000000000001'
    where id='a3200000-0000-4000-8000-000000000001';
  if not exists(select 1 from public.decisions where id='a3180000-0000-4000-8000-000000000001'
    and status='approved' and decided_at is not null) then
    raise exception 'Client approval did not record the decision'; end if;
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  update public.initiatives set current_phase='Build', status='Complete'
    where id='a3220000-0000-4000-8000-000000000001';
  if not exists(select 1 from public.initiatives
    where id='a3220000-0000-4000-8000-000000000001'
      and current_phase='Build' and status='Complete') then
    raise exception 'Approved improvement could not enter implementation'; end if;
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  blocked := false;
  begin
    update public.approvals set response_note='Forged later change'
      where id='a3200000-0000-4000-8000-000000000001';
    get diagnostics affected = row_count;
    if affected = 0 then blocked := true; end if;
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Answered client approval remained mutable'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  blocked := false;
  begin
    update public.approvals set status='pending'
      where id='a3200000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Internal user silently reopened answered approval'; end if;

  -- Stage 1: ordinary authenticated writes can provision only from an existing Delaro admin context.
  perform public.provision_client_organization(
    'a3110000-0000-4000-8000-000000000003','Provisioned pilot tenant',null,null,null,null);
  perform public.provision_client_organization(
    'a3110000-0000-4000-8000-000000000003','Provisioned pilot tenant',null,null,null,null);
  if (select count(*) from public.organizations where id='a3110000-0000-4000-8000-000000000003') <> 1
    or (select count(*) from public.organization_memberships
      where organization_id='a3110000-0000-4000-8000-000000000003'
        and user_id='a3100000-0000-4000-8000-000000000001') <> 1 then
    raise exception 'Provisioning retry was not idempotent'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  blocked := false;
  begin
    perform public.provision_client_organization(
      'a3110000-0000-4000-8000-000000000004','Unauthorized pilot tenant',null,null,null,null);
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Client administrator provisioned a tenant'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  blocked := false;
  begin
    perform public.provision_client_organization(
      'a3110000-0000-4000-8000-000000000005','Atomic failure tenant',null,null,null,null);
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Synthetic provisioning failure unexpectedly succeeded'; end if;

  -- Valid direct operating scope works, while a cross-tenant process reference is rejected by composite FK.
  insert into public.initiative_processes (organization_id,initiative_id,process_id,relationship)
    values ('a3110000-0000-4000-8000-000000000001','a3220000-0000-4000-8000-000000000001',
      'a3140000-0000-4000-8000-000000000001','Primary process');
  blocked := false;
  begin
    insert into public.initiative_processes (organization_id,initiative_id,process_id,relationship)
      values ('a3110000-0000-4000-8000-000000000001','a3220000-0000-4000-8000-000000000001',
        'a3140000-0000-4000-8000-000000000003','Forged cross-tenant process');
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Cross-tenant improvement process link succeeded'; end if;

  -- Required approval roles are enforced by the database, not just the internal form.
  insert into public.decisions (id,organization_id,kind,risk_level,required_approval_role,title,context,why_needed,
    requested_from_membership_id,requested_by_membership_id,client_visible)
    values ('a3180000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001',
      'approval','elevated','client_admin','Administrator-only approval','Synthetic elevated request',
      'Verify required role enforcement','a3120000-0000-4000-8000-000000000005',
      'a3120000-0000-4000-8000-000000000001',true);
  insert into public.decision_options (id,organization_id,decision_id,title,client_visible)
    values ('a3190000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001',
      'a3180000-0000-4000-8000-000000000002','Approve elevated request',true);
  insert into public.approvals (id,organization_id,decision_id,requested_from_membership_id)
    values ('a3200000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001',
      'a3180000-0000-4000-8000-000000000002','a3120000-0000-4000-8000-000000000005');
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000005',true);
  blocked := false;
  begin
    update public.approvals set status='approved',confirmation_text='APPROVE',
      selected_option_id='a3190000-0000-4000-8000-000000000002'
      where id='a3200000-0000-4000-8000-000000000002';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Client user satisfied a client-admin approval'; end if;

  -- Stage 2: an approved improvement becomes a structured implementation.
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  insert into public.implementations (
    id,organization_id,initiative_id,name,implementation_type,operational_problem,desired_outcome,
    client_solution_summary,client_progress_summary,monitoring_status,client_visible,
    created_by_membership_id,updated_by_membership_id
  ) values (
    'a3300000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3220000-0000-4000-8000-000000000001','Synthetic n8n implementation','n8n_automation',
    'Synthetic scheduling records require manual reconciliation','Synchronize approved scheduling records',
    'Client-safe solution summary','Architecture is being documented','not_connected',true,
    'a3120000-0000-4000-8000-000000000003','a3120000-0000-4000-8000-000000000003'
  );
  if not exists (
    select 1 from public.implementations
    where id='a3300000-0000-4000-8000-000000000001'
      and created_by_membership_id='a3120000-0000-4000-8000-000000000001'
      and updated_by_membership_id='a3120000-0000-4000-8000-000000000001'
  ) then raise exception 'Implementation actor attribution was not database-derived'; end if;

  insert into public.implementation_internal_details (
    implementation_id,organization_id,technical_scope,operational_scope,internal_notes
  ) values (
    'a3300000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'Synthetic internal technical scope','Synthetic internal operating scope','Confidential test note'
  );
  insert into public.implementation_architectures (
    implementation_id,organization_id,authentication_method,credential_owner,failure_conditions,
    retry_behavior,logging_strategy,monitoring_strategy,security_considerations,manual_fallback_procedure
  ) values (
    'a3300000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'Client-managed OAuth','client','Source unavailable','Retry three times with backoff',
    'Client-owned n8n execution log','Monitoring not connected','Least-privilege client credential',
    'Operations completes the existing manual reconciliation'
  );
  insert into public.implementation_architecture_items (
    id,organization_id,implementation_id,category,item_type,name,description,sequence
  ) values
    ('a3310000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','input','trigger','Schedule approved','Synthetic trigger',1),
    ('a3310000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','processing','validation','Validate schedule','Synthetic validation',2),
    ('a3310000-0000-4000-8000-000000000003','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','decision','human_approval','Exception review','Human review remains required',3),
    ('a3310000-0000-4000-8000-000000000004','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','output','record','Capacity record','Synthetic output',4);
  insert into public.implementation_workflows (
    id,organization_id,implementation_id,process_id,platform,instance_reference,external_workflow_id,
    workflow_name,purpose,environment,operational_status,monitoring_status,client_visible
  ) values
    ('a3320000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000001','n8n','Client test instance','workflow-dev','Schedule synchronization','Synchronize approved schedules','development','in_development','not_connected',true),
    ('a3320000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000001','n8n','Client test instance','workflow-alert','Exception notification','Route exceptions for human review','staging','testing','not_connected',true);
  insert into public.implementation_processes (organization_id,implementation_id,process_id,relationship)
    values ('a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000001','Primary process');
  blocked := false;
  begin
    insert into public.implementation_processes (organization_id,implementation_id,process_id,relationship)
      values ('a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001','a3140000-0000-4000-8000-000000000003','Cross-tenant process');
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Stage 2 cross-tenant process link succeeded'; end if;

  insert into public.initiative_milestones (
    id,initiative_id,organization_id,implementation_id,title,description,status,client_visible
  ) values (
    'a3330000-0000-4000-8000-000000000001','a3220000-0000-4000-8000-000000000001',
    'a3110000-0000-4000-8000-000000000001','a3300000-0000-4000-8000-000000000001',
    'Synthetic architecture milestone','Client-safe milestone','Complete',true
  );
  insert into public.implementation_acceptance_criteria (
    id,organization_id,implementation_id,title,expected_behavior,required
  ) values (
    'a3340000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3300000-0000-4000-8000-000000000001','Accurate schedule synchronization',
    'Approved schedules produce matching capacity records',true
  );
  insert into public.implementation_tests (
    id,organization_id,implementation_id,name,category,expected_behavior,required
  ) values (
    'a3350000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3300000-0000-4000-8000-000000000001','Synthetic required integration test','integration',
    'One approved schedule creates one capacity record',true
  );
  update public.implementation_tests
    set status='failed',actual_outcome='Duplicate record created',required_remediation='Add idempotency guard'
    where id='a3350000-0000-4000-8000-000000000001';

  insert into public.decisions (
    id,organization_id,initiative_id,kind,title,context,why_needed,
    requested_from_membership_id,requested_by_membership_id,client_visible
  ) values (
    'a3360000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3220000-0000-4000-8000-000000000001','approval','Synthetic client acceptance',
    'Required tests and acceptance criteria are reviewed','Human acceptance is required before deployment',
    'a3120000-0000-4000-8000-000000000002','a3120000-0000-4000-8000-000000000001',true
  );
  insert into public.decision_options (id,organization_id,decision_id,title,client_visible)
    values ('a3370000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
      'a3360000-0000-4000-8000-000000000001','Accept implementation for deployment',true);
  insert into public.approvals (id,organization_id,decision_id,requested_from_membership_id)
    values ('a3380000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
      'a3360000-0000-4000-8000-000000000001','a3120000-0000-4000-8000-000000000002');
  update public.implementations
    set acceptance_decision_id='a3360000-0000-4000-8000-000000000001',status='architecture'
    where id='a3300000-0000-4000-8000-000000000001';
  update public.implementations set status='development'
    where id='a3300000-0000-4000-8000-000000000001';
  if not exists(select 1 from public.consultant_action_center('a3110000-0000-4000-8000-000000000001') where kind='implementation' and section='work' and title='Development') then raise exception 'Active implementation missing from current work'; end if;
  update public.implementations set status='internal_testing'
    where id='a3300000-0000-4000-8000-000000000001';
  update public.implementations set status='client_acceptance'
    where id='a3300000-0000-4000-8000-000000000001';
  blocked := false;
  begin
    update public.implementations set status='ready_for_deployment'
      where id='a3300000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Failed required test did not block deployment readiness'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  if not exists (select 1 from public.implementations where id='a3300000-0000-4000-8000-000000000001')
    or not exists (select 1 from public.initiative_milestones where id='a3330000-0000-4000-8000-000000000001')
    or exists (select 1 from public.implementation_architectures where implementation_id='a3300000-0000-4000-8000-000000000001')
    or exists (select 1 from public.implementation_internal_details where implementation_id='a3300000-0000-4000-8000-000000000001')
    or exists (select 1 from public.implementation_workflows where implementation_id='a3300000-0000-4000-8000-000000000001') then
    raise exception 'Stage 2 client publication boundary failed'; end if;
  update public.approvals set status='approved',
    selected_option_id='a3370000-0000-4000-8000-000000000001'
    where id='a3380000-0000-4000-8000-000000000001';

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  update public.implementation_tests
    set status='passed',actual_outcome='One matching record created',required_remediation=null,
      evidence_reference='Synthetic integration evidence'
    where id='a3350000-0000-4000-8000-000000000001';
  update public.implementation_acceptance_criteria set review_status='accepted'
    where id='a3340000-0000-4000-8000-000000000001';
  update public.implementations set status='ready_for_deployment'
    where id='a3300000-0000-4000-8000-000000000001';
  blocked := false;
  begin
    update public.implementations set status='deployed'
      where id='a3300000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Direct deployed transition bypassed deployment record'; end if;
  insert into public.implementation_deployments (
    id,organization_id,implementation_id,version,environment,deployed_at,deployed_by_membership_id,
    acceptance_status,rollback_procedure,operational_owner_membership_id,support_responsibility
  ) values (
    'a3390000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3300000-0000-4000-8000-000000000001','1.0.0','production',now()-interval '1 day',
    'a3120000-0000-4000-8000-000000000003','approved','Disable workflow and resume manual process',
    'a3120000-0000-4000-8000-000000000002','Client owns infrastructure; Delaro supports workflow logic'
  );
  update public.implementations set status='deployed'
    where id='a3300000-0000-4000-8000-000000000001';
  blocked := false;
  begin
    update public.implementation_deployments set version='rewritten'
      where id='a3390000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Deployment history remained mutable'; end if;
  blocked := false;
  begin
    update public.implementations set status='monitoring'
      where id='a3300000-0000-4000-8000-000000000001';
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Monitoring began without operational ownership'; end if;
  update public.implementations
    set operational_owner_membership_id='a3120000-0000-4000-8000-000000000002',
      support_responsibility='Client owns infrastructure; Delaro supports workflow logic',status='monitoring'
    where id='a3300000-0000-4000-8000-000000000001';
  if not exists (
    select 1 from public.implementations
    where id='a3300000-0000-4000-8000-000000000001'
      and status='monitoring' and monitoring_status='not_connected'
  ) then raise exception 'Monitoring-not-connected state was not preserved'; end if;

  -- Stage 3A: workflow-scoped credentials are internal and store hashes only.
  insert into public.workflow_ingestion_credentials (
    id,organization_id,workflow_id,label,secret_hash,token_hint,created_by_membership_id
  ) values (
    'a3400000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001',
    'a3320000-0000-4000-8000-000000000001','Synthetic n8n reporter',repeat('a',64),'last8key',
    'a3120000-0000-4000-8000-000000000001'
  );

  -- Suspending a membership immediately removes tenant reads.
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
  update public.organization_memberships set status='suspended'
    where id='a3120000-0000-4000-8000-000000000005';
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000005',true);
  if exists (select 1 from public.organizations where id='a3110000-0000-4000-8000-000000000001')
    or exists (select 1 from public.processes where id='a3140000-0000-4000-8000-000000000001') then
    raise exception 'Suspended member retained tenant access'; end if;
end $$;
reset role;
select set_config('request.jwt.claim.role','service_role',true);
select set_config('request.jwt.claim.sub','',true);

do $$
declare result jsonb; blocked boolean;
begin
  -- Invalid credentials are rejected before an execution or audit event is written.
  blocked := false;
  begin
    perform public.ingest_n8n_execution_event(
      'a3400000-0000-4000-8000-000000000001',repeat('b',64),'bad-event','bad-run',
      'completed','successful',now(),now(),now(),1,null,null,'n8n_workflow_reporter',repeat('b',64));
  exception when insufficient_privilege then blocked := true; end;
  if not blocked or exists(select 1 from public.workflow_executions where external_execution_id='bad-run') then
    raise exception 'Invalid workflow credential was accepted'; end if;

  select public.ingest_n8n_execution_event(
    'a3400000-0000-4000-8000-000000000001',repeat('a',64),'event-success','run-success',
    'completed','successful',now(),now()-interval '2 seconds',now(),2000,null,null,
    'n8n_workflow_reporter',repeat('c',64)) into result;
  if result->>'duplicate' <> 'false' then raise exception 'First workflow event was treated as duplicate'; end if;

  select public.ingest_n8n_execution_event(
    'a3400000-0000-4000-8000-000000000001',repeat('a',64),'event-success','run-success',
    'completed','successful',now(),now()-interval '2 seconds',now(),2000,null,null,
    'n8n_workflow_reporter',repeat('c',64)) into result;
  if result->>'duplicate' <> 'true' or (select count(*) from public.workflow_execution_events where external_event_id='event-success') <> 1 then
    raise exception 'Workflow event idempotency failed'; end if;

  -- A late start event is retained for audit but cannot regress a terminal state.
  perform public.ingest_n8n_execution_event(
    'a3400000-0000-4000-8000-000000000001',repeat('a',64),'event-start-late','run-success',
    'started','running',now()+interval '1 second',now()-interval '2 seconds',null,null,null,null,
    'n8n_workflow_reporter',repeat('d',64));
  if (select status from public.workflow_executions where external_execution_id='run-success') <> 'successful' then
    raise exception 'Out-of-order event regressed terminal workflow state'; end if;

  perform public.ingest_n8n_execution_event(
    'a3400000-0000-4000-8000-000000000001',repeat('a',64),'event-failure','run-failure',
    'failed','failed',now(),now()-interval '3 seconds',now(),3000,'SOURCE_TIMEOUT',
    'Source system did not respond before the configured timeout.','n8n_error_trigger',repeat('e',64));
  if not exists(select 1 from public.workflow_executions where external_execution_id='run-failure' and status='failed') then
    raise exception 'Failed workflow execution was not recorded'; end if;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.role','authenticated',true);
do $$
declare affected integer; blocked boolean;
begin
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  if (select count(*) from public.workflow_executions where workflow_id='a3320000-0000-4000-8000-000000000001') <> 2 then
    raise exception 'Authorized client cannot read published workflow executions'; end if;
  if exists(select 1 from public.workflow_execution_events) or exists(select 1 from public.workflow_ingestion_credentials) then
    raise exception 'Client can read private workflow event or credential records'; end if;
  blocked := false;
  begin
    insert into public.workflow_executions (
      organization_id,workflow_id,external_execution_id,status,monitoring_source,first_event_at,last_event_at
    ) values (
      'a3110000-0000-4000-8000-000000000001','a3320000-0000-4000-8000-000000000001',
      'client-forged','successful','n8n_workflow_reporter',now(),now());
  exception when others then blocked := true; end;
  if not blocked then raise exception 'Client directly inserted a workflow execution'; end if;

  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000003',true);
  if exists(select 1 from public.workflow_executions where workflow_id='a3320000-0000-4000-8000-000000000001') then
    raise exception 'Cross-tenant workflow execution read succeeded'; end if;
  blocked := false;
  begin
    update public.workflow_executions set status='successful' where external_execution_id='run-failure';
    get diagnostics affected = row_count;
  exception when insufficient_privilege then blocked := true; end;
  if not blocked and affected <> 0 then raise exception 'Cross-tenant workflow execution write succeeded'; end if;
end $$;
reset role;
do $$
begin
  if exists (select 1 from public.organizations
    where id='a3110000-0000-4000-8000-000000000005') then
    raise exception 'Failed provisioning left a partial organization';
  end if;
end $$;
-- Run the portfolio comparison through governed baseline and ingestion entry points.
set local role authenticated;
select set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000001',true);
insert into public.measurement_metrics(id,organization_id,name,unit,improvement_direction,metric_type,client_visible,auto_publish_observations)
values
  ('d4140000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','Processing duration','seconds','decrease','duration',false,false),
  ('d4140000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','Manual touches','count','decrease','count',false,false);
insert into public.workflow_metrics(organization_id,workflow_id,metric_id,relationship)
select 'a3110000-0000-4000-8000-000000000001',workflow.id,metric.id,'Acceptance metric'
from public.implementation_workflows workflow
cross join public.measurement_metrics metric
where workflow.id='a3320000-0000-4000-8000-000000000001' and metric.id in ('d4140000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000002');

insert into public.measurement_specifications(
  id,organization_id,metric_id,workflow_id,spec_key,name,measurement_kind,canonical_unit,metric_role,measurement_basis,
  start_boundary_description,completion_boundary_description,expected_sample_size,expected_aggregation,provenance_mode,
  provenance_policy,minimum_baseline_sample_count,baseline_statistic,workflow_version_policy,definition_version,status
) values
  ('d4160000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000001',
    'a3320000-0000-4000-8000-000000000001',
    'processing-duration','Processing duration','duration','seconds','process_performance','accepted_to_completed',
    'Execution accepted','Business processing completed',1,'individual completed execution','explicit_boundaries','strict_production',2,'median','require_consistent',1,'active'),
  ('d4160000-0000-4000-8000-000000000002','a3110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000002',
    'a3320000-0000-4000-8000-000000000001',
    'manual-touch-count','Manual touches','count','count','workflow_performance','manual_touch_count',null,null,1,
    'individual completed execution','reported_value','strict_production',2,'median','warn_on_change',1,'active');

select public.rotate_metric_ingestion_credential_v2(
  'd4140000-0000-4000-8000-000000000001','a3320000-0000-4000-8000-000000000001',
  'd4160000-0000-4000-8000-000000000001','d4150000-0000-4000-8000-000000000001',repeat('b',64),'metrdur1','Duration reporter',60
);
select public.rotate_metric_ingestion_credential_v2(
  'd4140000-0000-4000-8000-000000000002','a3320000-0000-4000-8000-000000000001',
  'd4160000-0000-4000-8000-000000000002','d4150000-0000-4000-8000-000000000002',repeat('c',64),'metrtch1','Count reporter',60
);
reset role;
do $$ declare t timestamptz:=now()-interval '3 days'; run text;
begin
  for n in 1..2 loop
    run:='reference-'||n;
    perform public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
      run||'-processing-duration','duration',12,'seconds',t,null,null,1,'individual completed execution','Rollback test',
      'n8n_metric_reporter',repeat('d',64),'representative',t-interval '12 seconds',t,'accepted_to_completed','workflow-v1',run,1);
  end loop;
end $$;
set local role authenticated;
insert into public.measurement_evidence(id,organization_id,metric_id,source_type,source_reference,description,verification_status,client_visible)
values('d4170000-0000-4000-8000-000000000001','a3110000-0000-4000-8000-000000000001','d4140000-0000-4000-8000-000000000001',
  'audit','Authenticated n8n execution history','Reconciled workflow execution boundaries','submitted',true);
update public.measurement_evidence set verification_status='verified' where id='d4170000-0000-4000-8000-000000000001';

select public.review_metric_baseline_candidate(public.generate_metric_baseline_candidate('d4160000-0000-4000-8000-000000000001'),'verified','d4170000-0000-4000-8000-000000000001','Reviewed rollback fixture references.');
reset role;
do $$ declare t timestamptz:=now()-interval '1 minute'; run text;
begin
  for n in 1..2 loop
    run:='post-'||n;
    perform public.ingest_metric_observation_v3('d4150000-0000-4000-8000-000000000001',repeat('b',64),'processing-duration',
      run||'-processing-duration','duration',9,'seconds',t,null,null,1,'individual completed execution','Rollback test',
      'n8n_metric_reporter',repeat('d',64),'representative',t-interval '9 seconds',t,'accepted_to_completed','workflow-v1',run,1);
  end loop;
end $$;
set local role authenticated;
do $$ begin
  if not exists(select 1 from public.consultant_action_center('a3110000-0000-4000-8000-000000000001')
    where kind='comparison' and section='action' and reason like '%2 post-change measurements%') then raise exception 'Missing supported comparison'; end if;
end $$;

do $$ declare org constant uuid:='a3110000-0000-4000-8000-000000000001'; total numeric;
begin
  if exists(select from public.workflow_process_hours(org,true)) then raise exception 'Unverified result counted'; end if;
  update public.metric_observations set verification_status='verified', evidence_id='d4170000-0000-4000-8000-000000000001'
    where organization_id=org and measurement_specification_id='d4160000-0000-4000-8000-000000000001' and workflow_execution_id in ('post-1','post-2');
  select sum(hours) into total from public.workflow_process_hours(org,true);
  if total is null or abs(total*3600-6)>0.000001 then raise exception 'Expected six seconds of measured process reduction, got % hours',total; end if;
  perform set_config('request.jwt.claim.sub','a3100000-0000-4000-8000-000000000002',true);
  if exists(select from public.workflow_process_hours(org,false)) then raise exception 'Private hours exposed'; end if;
  begin
    perform public.workspace_analytics(org,true);
    raise exception 'Client read internal analytics';
  exception when insufficient_privilege then null; end;
  perform public.workspace_analytics(org,false);
end $$;

rollback;
select 'pilot RLS, Stage 1, Stage 2, and Stage 3A workflow ingestion, idempotency, ordering, and tenancy assertions passed (all fixtures rolled back)' as result;
