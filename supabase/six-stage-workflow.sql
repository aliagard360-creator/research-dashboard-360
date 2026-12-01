-- RESEARCH DASHBOARD 360: six-stage District to Division workflow
-- Run this once in Supabase -> SQL Editor (existing database). New databases get the same rules from schema.sql.
-- It is safe to run again. Everything happens in one transaction: if any step fails, nothing changes.
begin;

-- ---------- which moves administrators may make ----------
create or replace function public.admin_transition_ok(from_s text, to_s text) returns boolean
language sql immutable as $$
  select (from_s, to_s) in (
    -- District
    ('Received by District', 'Under District Screening'),
    ('Under District Screening', 'Under District Technical Review'), ('Under District Screening', 'Returned to Proponent'), ('Under District Screening', 'Rejected'),
    ('Under District Technical Review', 'District Approved'), ('Under District Technical Review', 'Returned to Proponent'), ('Under District Technical Review', 'Rejected'),
    ('Resubmitted to District', 'Under District Technical Review'), ('Resubmitted to District', 'Resubmitted to Division'), ('Resubmitted to District', 'For Final Evaluation'),
    ('District Approved', 'Endorsed to Division'),
    -- Division
    ('Endorsed to Division', 'Received by Division'),
    ('Received by Division', 'Under Division Screening'),
    ('Under Division Screening', 'Under Division Technical Review'), ('Under Division Screening', 'Returned to District'), ('Under Division Screening', 'Rejected'),
    ('Under Division Technical Review', 'Division Accepted'), ('Under Division Technical Review', 'Division Approved'),
    ('Under Division Technical Review', 'Returned to District'), ('Under Division Technical Review', 'Rejected'),
    ('Returned to District', 'Returned to Proponent'), ('Returned to District', 'Resubmitted to Division'),
    ('Resubmitted to Division', 'Under Division Screening'), ('Resubmitted to Division', 'Under Division Technical Review'),
    ('Division Accepted', 'Division Approved'), ('Division Accepted', 'Ongoing Implementation'),
    ('Division Approved', 'Ongoing Implementation'),
    -- after the Division's decision
    ('Ongoing Implementation', 'For Final Evaluation'),
    ('For Final Evaluation', 'Completed'), ('For Final Evaluation', 'For Dissemination'), ('For Final Evaluation', 'Returned to Proponent'),
    ('For Dissemination', 'Published'),
    ('Published', 'Archived'), ('Completed', 'Archived'))
$$;

-- ---------- project rules ----------
create or replace function public.projects_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare actor_role text := public.my_role(); rid text;
begin
  new.updated_at := now();
  if tg_op = 'INSERT' then
    if new.owner_id <> auth.uid() then raise exception 'You can only create your own projects.'; end if;
    if new.status <> 'Draft' then raise exception 'New projects start as drafts.'; end if;
    new.research_id := null; new.evaluator_id := null; new.visibility := 'district';
    new.data := new.data - 'research_id' - 'stages';
    return new;
  end if;
  if new.owner_id <> old.owner_id then raise exception 'Project owner cannot change.'; end if;
  if actor_role in ('admin', 'superadmin') then
    if new.status <> old.status then
      if old.owner_id = auth.uid() then raise exception 'You cannot decide on your own research.'; end if;
      if not public.admin_transition_ok(old.status, new.status) then raise exception 'Cannot move from % to %.', old.status, new.status; end if;
      -- a revised study may skip ahead only to the stage that asked for the revision
      if old.status = 'Resubmitted to District' and (
           (new.status = 'Resubmitted to Division' and not coalesce(old.data->'history' @> '[{"to":"Returned to District"}]', false))
        or (new.status = 'For Final Evaluation' and not coalesce(old.data->'history' @> '[{"to":"For Final Evaluation"}]', false))) then
        raise exception 'Cannot move from % to %.', old.status, new.status;
      end if;
    end if;
    if new.research_id is distinct from old.research_id then raise exception 'Research IDs cannot be changed.'; end if;
    if old.owner_id = auth.uid() and new.data->'stages' is distinct from old.data->'stages' then raise exception 'You cannot record decisions on your own research.'; end if;
    return new;
  end if;
  -- only administrators write the stage records (checklist, endorsement, Division decision, documents)
  new.data := case when old.data ? 'stages' then jsonb_set(new.data, '{stages}', old.data->'stages') else new.data - 'stages' end;
  if old.owner_id = auth.uid() then
    if new.evaluator_id is distinct from old.evaluator_id or new.visibility <> old.visibility then raise exception 'Only administrators can change that.'; end if;
    if new.status <> old.status then
      if not ((old.status = 'Draft' and new.status = 'Received by District')
           or (old.status = 'Returned to Proponent' and new.status = 'Resubmitted to District')
           or (new.status = 'Withdrawn' and old.status not in ('Draft', 'Withdrawn', 'Rejected', 'Archived', 'Completed', 'Published'))) then
        raise exception 'You cannot move your project to %.', new.status;
      end if;
    elsif old.status not in ('Draft', 'Returned to Proponent') then
      raise exception 'This project can no longer be edited.';
    end if;
    -- the database, not the browser, issues Research IDs
    if old.status = 'Draft' and new.status = 'Received by District' then
      rid := 'RD360-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.research_seq')::text, 4, '0');
      new.research_id := rid;
      new.data := jsonb_set(new.data, '{research_id}', to_jsonb(rid));
    elsif new.research_id is distinct from old.research_id then
      raise exception 'Research IDs cannot be changed.';
    end if;
    return new;
  end if;
  if old.evaluator_id = auth.uid() then
    -- evaluators add feedback; they never change status or assignment
    if new.status <> old.status or new.evaluator_id is distinct from old.evaluator_id or new.visibility <> old.visibility
       or new.research_id is distinct from old.research_id or new.school_id is distinct from old.school_id then
      raise exception 'Evaluators can only add their evaluation.';
    end if;
    return new;
  end if;
  raise exception 'Not allowed.';
end $$;

-- administrators attach stage documents (endorsement, proof of receipt, Division approval); scans may be images
drop policy if exists "proposals: staff attach stage documents" on storage.objects;
create policy "proposals: staff attach stage documents" on storage.objects for insert to authenticated
  with check (bucket_id = 'proposals' and public.is_staff() and public.can_view_project((storage.foldername(name))[1]));
update storage.buckets set allowed_mime_types = array['application/pdf', 'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', 'image/jpeg', 'image/png'] where id = 'proposals';

-- ---------- rename the statuses of existing research (no emails are sent for this) ----------
alter table public.projects disable trigger user;
update public.projects set status = case status
  when 'Submitted' then 'Received by District'
  when 'Under Initial Screening' then 'Under District Screening'
  when 'Returned for Revision' then 'Returned to Proponent'
  when 'Revision Resubmitted' then 'Resubmitted to District'
  when 'Approved' then 'District Approved'
  else 'Under District Technical Review' end -- Under Technical Review, Pending Ethics Review, Pending Approval
where status in ('Submitted', 'Under Initial Screening', 'Under Technical Review', 'Pending Ethics Review', 'Pending Approval', 'Returned for Revision', 'Revision Resubmitted', 'Approved');
alter table public.projects enable trigger user;

commit;
