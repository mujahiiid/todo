-- The app reads and upserts its JSON state through the Supabase client.
-- RLS continues to limit every row to its authenticated owner.
grant select, insert, update on public.user_app_states to authenticated;

-- The subscription endpoint upserts the signed-in user's push endpoint.
grant select, insert, update on public.push_subscriptions to authenticated;
