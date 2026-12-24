-- Run once in the Supabase SQL editor. Safe defaults: registration is empty, so nothing can be collected.
create table app_settings (
  id boolean primary key default true check (id),
  reg_type text check (reg_type in ('RA','IA')),
  reg_number text,
  check (reg_type is null or reg_number ~ case reg_type when 'RA' then '^INH[0-9]{9}$' else '^INA[0-9]{9}$' end)
);
insert into app_settings default values;

create table admins (user_id uuid primary key references auth.users on delete cascade);

create table profiles (
  user_id uuid primary key references auth.users,
  full_name text not null check (length(full_name) between 2 and 100),
  phone text not null check (phone ~ '^[6-9][0-9]{9}$'),
  experience text not null check (length(experience) <= 40),
  capital_band text check (length(capital_band) <= 40),
  risk_tolerance text check (risk_tolerance in ('low','medium','high')),
  objective text check (length(objective) <= 60),
  horizon text check (length(horizon) <= 40),
  created_at timestamptz not null default now()
);
create table consents (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users,
  terms_version text not null,
  accepted_at timestamptz not null default now()
);
create table plans (
  id text primary key,
  name text not null,
  price_inr integer not null check (price_inr > 0),
  days integer not null check (days > 0),
  active boolean not null default false
);
create table payments (
  id bigint generated always as identity primary key,
  user_id uuid not null references profiles,
  plan_id text not null references plans,
  amount_inr integer not null,
  days integer not null,
  utr text not null check (utr ~ '^[0-9]{12}$'),
  status text not null default 'pending' check (status in ('pending','approved','rejected')),
  note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz,
  reviewed_by uuid
);
-- a UTR can be live only once; a rejected one (typing mistake) can be sent again
create unique index payments_utr_once on payments (utr) where status <> 'rejected';
create table subscriptions (
  user_id uuid primary key references profiles,
  ends_at timestamptz not null
);
create table research_posts (
  id bigint generated always as identity primary key,
  title text not null,
  body text not null,
  published_at timestamptz not null default now()
);

create function is_admin() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from admins where user_id = auth.uid()) $$;
create function is_registered() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from app_settings where reg_type is not null and reg_number is not null) $$;
create function has_access() returns boolean language sql stable security definer set search_path = public as
$$ select exists (select 1 from subscriptions where user_id = auth.uid() and ends_at > now()) $$;

create function save_profile(p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare kind text;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select reg_type into kind from app_settings where reg_type is not null and reg_number is not null;
  if kind is null then raise exception 'The service is not open'; end if;
  if kind = 'IA' and (coalesce(p->>'capital_band','') = '' or coalesce(p->>'risk_tolerance','') = ''
     or coalesce(p->>'objective','') = '' or coalesce(p->>'horizon','') = '') then
    raise exception 'Complete the risk profile';
  end if;
  insert into profiles (user_id, full_name, phone, experience, capital_band, risk_tolerance, objective, horizon)
  values (auth.uid(), p->>'full_name', p->>'phone', p->>'experience',
    case when kind='IA' then p->>'capital_band' end, case when kind='IA' then p->>'risk_tolerance' end,
    case when kind='IA' then p->>'objective' end, case when kind='IA' then p->>'horizon' end);
  insert into consents (user_id, terms_version) values (auth.uid(), '2026-12');
end $$;

create function submit_payment(p_plan text, p_utr text) returns void language plpgsql security definer set search_path = public as $$
declare pl plans;
begin
  if not is_registered() then raise exception 'The service is not open'; end if;
  if not exists (select 1 from profiles where user_id = auth.uid()) then raise exception 'Complete your details first'; end if;
  if (select count(*) from payments where user_id = auth.uid() and status = 'pending') >= 3 then
    raise exception 'You already have payments waiting for review';
  end if;
  select * into pl from plans where id = p_plan and active;
  if not found then raise exception 'Plan not available'; end if;
  insert into payments (user_id, plan_id, amount_inr, days, utr) values (auth.uid(), pl.id, pl.price_inr, pl.days, p_utr);
exception when unique_violation then raise exception 'That UTR has already been submitted';
end $$;

create function review_payment(p_id bigint, p_approve boolean, p_note text default '') returns void language plpgsql security definer set search_path = public as $$
declare pay payments;
begin
  if not is_admin() then raise exception 'Not allowed'; end if;
  if p_approve and not is_registered() then raise exception 'The service is not open'; end if;
  update payments set status = case when p_approve then 'approved' else 'rejected' end,
    note = left(p_note, 200), reviewed_at = now(), reviewed_by = auth.uid()
  where id = p_id and status = 'pending' returning * into pay;
  if not found then raise exception 'Payment was already reviewed'; end if;
  if p_approve then
    insert into subscriptions (user_id, ends_at) values (pay.user_id, now() + make_interval(days => pay.days))
    on conflict (user_id) do update set ends_at = greatest(subscriptions.ends_at, now()) + make_interval(days => pay.days);
  end if;
end $$;

alter table app_settings enable row level security;
alter table admins enable row level security;
alter table profiles enable row level security;
alter table consents enable row level security;
alter table plans enable row level security;
alter table payments enable row level security;
alter table subscriptions enable row level security;
alter table research_posts enable row level security;

-- Read rules. There are no write rules for users: all writes go through the functions above.
create policy own_or_admin on profiles for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_or_admin on consents for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_or_admin on payments for select to authenticated using (user_id = auth.uid() or is_admin());
create policy own_or_admin on subscriptions for select to authenticated using (user_id = auth.uid() or is_admin());
create policy visible on plans for select to authenticated using ((active and is_registered()) or is_admin());
create policy paid_only on research_posts for select to authenticated using ((has_access() and is_registered()) or is_admin());
create policy admin_publish on research_posts for insert to authenticated with check (is_admin() and is_registered());

revoke all on all tables in schema public from anon, authenticated;
grant select on profiles, consents, plans, payments, subscriptions, research_posts to authenticated;
grant insert (title, body) on research_posts to authenticated;
revoke execute on all functions in schema public from public, anon;
grant execute on function is_admin(), is_registered(), has_access(), save_profile(jsonb),
  submit_payment(text,text), review_payment(bigint,boolean,text) to authenticated;
