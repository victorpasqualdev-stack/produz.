begin;
set local lock_timeout = '5s';

create table public.personal_fees (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid(),
  house text not null check (house in ('P12 Jurerê', 'Milk Club')),
  fee_date date not null,
  description text not null check (char_length(btrim(description)) between 1 and 160),
  amount_cents bigint not null check (amount_cents between 1 and 99999999999),
  received boolean not null default false,
  revision uuid not null default gen_random_uuid(),
  created_at timestamptz not null default now()
);
create index personal_fees_owner_date on public.personal_fees (owner_id, fee_date desc, id);

alter table public.personal_fees enable row level security;
revoke all privileges on table public.personal_fees from public, anon, authenticated;
grant select, insert, update, delete on table public.personal_fees to authenticated;
create policy own_fees on public.personal_fees for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (owner_id = (select auth.uid()));

alter publication supabase_realtime add table public.personal_fees;
commit;
