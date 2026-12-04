-- The archive history UI reads only the signed-in user's saved weeks.
grant select on public.weekly_archives to authenticated;
