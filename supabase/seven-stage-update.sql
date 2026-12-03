-- RESEARCH DASHBOARD 360: seven major stages, 3-step submission, files given back for revision
-- Run this once in Supabase -> SQL Editor (after six-stage-workflow.sql). It is safe to run again.
--
-- 1. Stage 6 "Division Acceptance" and stage 7 "Division Approval" are now separate:
--    an accepted study goes on to approval (or back to the District, or is rejected) before implementation.
-- 2. Administrators can return a study to the proponent for revision at any District step
--    (received, screening, technical review, resubmitted, District approved).
-- 3. Attachments can be up to 30 MB.
-- Status names do not change, so existing studies keep their status.

create or replace function public.admin_transition_ok(from_s text, to_s text) returns boolean
language sql immutable as $$
  select (from_s, to_s) in (
    -- District (a study can be returned to the proponent for revision at any District step)
    ('Received by District', 'Under District Screening'), ('Received by District', 'Returned to Proponent'),
    ('Under District Screening', 'Under District Technical Review'), ('Under District Screening', 'Returned to Proponent'), ('Under District Screening', 'Rejected'),
    ('Under District Technical Review', 'District Approved'), ('Under District Technical Review', 'Returned to Proponent'), ('Under District Technical Review', 'Rejected'),
    ('Resubmitted to District', 'Under District Screening'), ('Resubmitted to District', 'Under District Technical Review'), ('Resubmitted to District', 'Returned to Proponent'),
    ('Resubmitted to District', 'Resubmitted to Division'), ('Resubmitted to District', 'For Final Evaluation'),
    ('District Approved', 'Endorsed to Division'), ('District Approved', 'Returned to Proponent'),
    -- Division
    ('Endorsed to Division', 'Received by Division'),
    ('Received by Division', 'Under Division Screening'),
    ('Under Division Screening', 'Under Division Technical Review'), ('Under Division Screening', 'Returned to District'), ('Under Division Screening', 'Rejected'),
    ('Under Division Technical Review', 'Division Accepted'), ('Under Division Technical Review', 'Division Approved'),
    ('Under Division Technical Review', 'Returned to District'), ('Under Division Technical Review', 'Rejected'),
    ('Returned to District', 'Returned to Proponent'), ('Returned to District', 'Resubmitted to Division'),
    ('Resubmitted to Division', 'Under Division Screening'), ('Resubmitted to Division', 'Under Division Technical Review'),
    -- stage 6 Division Acceptance, then stage 7 Division Approval
    ('Division Accepted', 'Division Approved'), ('Division Accepted', 'Returned to District'), ('Division Accepted', 'Rejected'),
    ('Division Approved', 'Ongoing Implementation'),
    -- after the Division's approval
    ('Ongoing Implementation', 'For Final Evaluation'),
    ('For Final Evaluation', 'Completed'), ('For Final Evaluation', 'For Dissemination'), ('For Final Evaluation', 'Returned to Proponent'),
    ('For Dissemination', 'Published'),
    ('Published', 'Archived'), ('Completed', 'Archived'))
$$;

update storage.buckets set file_size_limit = 31457280 where id = 'proposals';
