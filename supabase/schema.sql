-- Run once in the Supabase SQL editor of a NEW project.
create table admins (user_id uuid primary key references auth.users on delete cascade);
create table studies (
  id uuid primary key default gen_random_uuid(),
  symbol text not null check (length(symbol) between 1 and 30),
  pattern text not null check (length(pattern) between 1 and 40),
  title text not null check (length(title) between 1 and 120),
  data_until date not null,           -- newest price visible anywhere in the study
  trigger_date date,
  levels jsonb not null default '[]',
  reasoning text not null default '' check (length(reasoning) <= 6000),
  invalidation text not null default '' check (length(invalidation) <= 1000),
  lesson text not null default '' check (length(lesson) <= 1000),
  candles jsonb not null default '[]',
  screenshots text[] not null default '{}',
  published boolean not null default false,
  created_at timestamptz not null default now()
);
create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;
-- Public only when published AND more than 30 days old (India time).
create function is_public(published boolean, data_until date) returns boolean language sql stable as
$$ select published and data_until < (now() at time zone 'Asia/Kolkata')::date - 30 $$;

alter table admins enable row level security;
alter table studies enable row level security;
create policy public_read on studies for select using (is_public(published, data_until));
create policy admin_all on studies for all to authenticated using (is_admin()) with check (is_admin());

revoke all on admins, studies from anon, authenticated;
grant select on studies to anon;
grant select, insert, update, delete on studies to authenticated;
grant execute on function is_admin(), is_public(boolean, date) to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('shots', 'shots', false, 2097152, array['image/png','image/jpeg','image/webp']);
create policy shots_admin on storage.objects for all to authenticated
  using (bucket_id = 'shots' and is_admin()) with check (bucket_id = 'shots' and is_admin());
create policy shots_public on storage.objects for select
  using (bucket_id = 'shots' and exists (select 1 from public.studies s where is_public(s.published, s.data_until) and name = any (s.screenshots)));
