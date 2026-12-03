alter table public.weekly_archives
  add column if not exists streaks jsonb not null default '{}'::jsonb;
