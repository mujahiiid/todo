revoke execute on function public.handle_new_user() from public, anon, authenticated;
revoke execute on function public.claim_due_notifications(text) from public, anon, authenticated;
revoke execute on function public.archive_finished_weeks() from public, anon, authenticated;
grant execute on function public.claim_due_notifications(text) to service_role;
grant execute on function public.archive_finished_weeks() to service_role;
