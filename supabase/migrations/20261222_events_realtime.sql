-- Existing Produz installation. Preserve events and authenticated RLS policies.
begin;
alter table public.events enable row level security;
revoke all privileges on table public.events from anon, public;
grant select, insert, update, delete on table public.events to authenticated;
do $$
begin
  if not exists (
    select 1 from pg_publication_tables
    where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'events'
  ) then
    alter publication supabase_realtime add table public.events;
  end if;
end $$;
commit;
