-- RESEARCH DASHBOARD 360: administrators can delete accounts
-- Run this in Supabase -> SQL Editor. It is safe to run again.
--
-- Rules (checked here, in the database, so the browser can't skip them):
--   * Only an active administrator or the Super Administrator can delete an account.
--   * Administrators delete teacher and evaluator accounts; only the Super Administrator deletes administrators.
--   * Nobody can delete their own account or the Super Administrator's.
--   * An account that owns submitted research can't be deleted (the research must keep its author). Suspend it instead.
--   * Deleting removes the sign-in, the profile, drafts, notifications, devices and any invitation.
--     Evaluation assignments are cleared. The audit log keeps who deleted whom, and why.

create or replace function public.delete_account(target uuid, reason text) returns void
language plpgsql security definer set search_path = public as $$
declare me text := public.my_role(); t public.profiles%rowtype; n int;
begin
  if me is null or me not in ('admin', 'superadmin') then raise exception 'Only an administrator can delete accounts.'; end if;
  if target = auth.uid() then raise exception 'You cannot delete your own account.'; end if;
  if coalesce(trim(reason), '') = '' then raise exception 'Give a reason for deleting this account.'; end if;
  select * into t from public.profiles where id = target;
  if not found then raise exception 'This account no longer exists.'; end if;
  if t.role = 'superadmin' or lower(coalesce(t.email, '')) = public.superadmin_email() then raise exception 'The Super Administrator account cannot be deleted.'; end if;
  if t.role = 'admin' and me <> 'superadmin' then raise exception 'Only the Super Administrator can delete an administrator account.'; end if;
  select count(*) into n from public.projects where owner_id = target and status <> 'Draft';
  if n > 0 then raise exception 'This person has % submitted research record(s), so the account cannot be deleted. Suspend it instead.', n; end if;

  delete from public.projects where owner_id = target and status = 'Draft';
  delete from public.invitations where lower(email) = lower(coalesce(t.email, ''));
  insert into public.audit (id, actor, data) values (gen_random_uuid()::text, auth.uid(), jsonb_build_object(
    'at', now(), 'action', 'Deleted account', 'target_type', 'user', 'target_id', target::text,
    'reason', format('%s (%s, %s): %s', coalesce(t.data->>'name', 'No name'), coalesce(t.email, 'no email'), t.role, trim(reason))));
  delete from auth.users where id = target; -- removes the profile, notifications and devices with it
end $$;
revoke all on function public.delete_account(uuid, text) from public, anon;
grant execute on function public.delete_account(uuid, text) to authenticated;
