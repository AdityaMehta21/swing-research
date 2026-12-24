-- Run once in the Supabase SQL editor of a NEW project.
create table admins (user_id uuid primary key references auth.users on delete cascade);
create table settings (
  id boolean primary key default true check (id),
  starting_capital numeric not null default 0 check (starting_capital >= 0),
  sebi_reg_number text not null default '' check (sebi_reg_number = '' or sebi_reg_number ~ '^INH[0-9]{9}$'),
  performance_cleared boolean not null default false
);
insert into settings default values;
create table trades (
  id uuid primary key default gen_random_uuid(),
  symbol text not null check (length(symbol) between 1 and 30),
  instrument text not null check (instrument in ('Equity','Call option','Put option','Futures')),
  side text not null check (side in ('Long','Short')),
  entry_date date not null,
  entry_price numeric not null check (entry_price > 0),
  exit_date date,
  exit_price numeric check (exit_price >= 0),
  quantity numeric not null check (quantity > 0),
  charges numeric not null default 0 check (charges >= 0),
  mark_price numeric,
  reasoning text not null default '' check (length(reasoning) <= 6000),
  candles jsonb not null default '[]',
  screenshots text[] not null default '{}',
  published boolean not null default false,
  created_at timestamptz not null default now(),
  check ((exit_date is null) = (exit_price is null)),
  check (exit_date is null or exit_date >= entry_date)
);

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;
-- The one switch that makes real trades public.
create function is_cleared() returns boolean language sql stable security definer set search_path = public as
$$ select coalesce((select performance_cleared and sebi_reg_number <> '' from settings), false) $$;

alter table admins enable row level security;
alter table settings enable row level security;
alter table trades enable row level security;
create policy read_settings on settings for select using (true);
create policy admin_settings on settings for update to authenticated using (is_admin()) with check (is_admin());
create policy public_read on trades for select using (published and is_cleared());
create policy admin_all on trades for all to authenticated using (is_admin()) with check (is_admin());

revoke all on admins, settings, trades from anon, authenticated;
grant select on settings, trades to anon;
grant select, insert, update, delete on trades to authenticated;
grant select, update on settings to authenticated;
grant execute on function is_admin(), is_cleared() to anon, authenticated;

-- Screenshots: a private bucket. Visitors can only open files that belong to a visible trade.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shots', 'shots', false, 2097152, array['image/png','image/jpeg','image/webp']);
create policy shots_admin on storage.objects for all to authenticated
  using (bucket_id = 'shots' and is_admin()) with check (bucket_id = 'shots' and is_admin());
create policy shots_public on storage.objects for select
  using (bucket_id = 'shots' and is_cleared() and exists (select 1 from public.trades t where t.published and name = any (t.screenshots)));
