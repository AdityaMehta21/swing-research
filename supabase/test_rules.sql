-- LOCAL TEST ONLY (plain Postgres, imitating Supabase). Do not run this in your Supabase project.
\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$;
grant usage on schema auth, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
\i schema.sql
insert into auth.users values ('00000000-0000-0000-0000-00000000000a'),('00000000-0000-0000-0000-00000000000b'),('00000000-0000-0000-0000-0000000000ad');
insert into admins values ('00000000-0000-0000-0000-0000000000ad');
insert into plans values ('m','Monthly',999,30,true);

create function public.must_fail(q text, label text) returns void language plpgsql as $$
begin
  begin execute q; exception when others then raise notice 'PASS (blocked) %: %', label, sqlerrm; return; end;
  raise exception 'FAIL: % was allowed', label;
end $$;
create function public.must_be(q text, want bigint, label text) returns void language plpgsql as $$
declare got bigint;
begin execute q into got; if got is distinct from want then raise exception 'FAIL %: got % want %', label, got, want; end if; raise notice 'PASS %', label; end $$;
grant execute on function must_fail(text,text), must_be(text,bigint,text) to anon, authenticated;

set role authenticated;
set test.uid = '00000000-0000-0000-0000-00000000000a';
select must_fail($q$select save_profile('{"full_name":"A User","phone":"9876543210","experience":"Under 1 year"}')$q$, 'sign-up before registration');
reset role; update app_settings set reg_type='RA', reg_number='INH000000000'; set role authenticated;
select save_profile('{"full_name":"A User","phone":"9876543210","experience":"Under 1 year","capital_band":"x"}');
select must_be('select count(*) from profiles where capital_band is not null', 0, 'RA service stores no capital data');
select submit_payment('m','123456789012');
select must_fail($q$insert into subscriptions values ('00000000-0000-0000-0000-00000000000a', now()+interval '1 year')$q$, 'self activation');
select must_fail($q$update payments set status='approved'$q$, 'self approval by update');
select must_fail($q$select review_payment(1,true)$q$, 'self approval by function');
select must_fail($q$insert into admins values ('00000000-0000-0000-0000-00000000000a')$q$, 'making yourself admin');
select must_fail($q$insert into research_posts(title,body) values ('x','y')$q$, 'subscriber publishing');
set test.uid = '00000000-0000-0000-0000-00000000000b';
select must_be('select count(*) from profiles', 0, 'other users cannot see a profile');
select must_be('select count(*) from payments', 0, 'other users cannot see a payment');
select save_profile('{"full_name":"B User","phone":"9876543211","experience":"Under 1 year"}');
select must_fail($q$select submit_payment('m','123456789012')$q$, 'reusing a UTR');
set test.uid = '00000000-0000-0000-0000-0000000000ad';
insert into research_posts(title,body) values ('Report','Body');
select review_payment(1,true,'');
select must_fail($q$select review_payment(1,true)$q$, 'approving twice');
set test.uid = '00000000-0000-0000-0000-00000000000a';
select must_be('select count(*) from research_posts', 1, 'paid user reads research');
set test.uid = '00000000-0000-0000-0000-00000000000b';
select must_be('select count(*) from research_posts', 0, 'unpaid user reads nothing');
reset role; set role anon;
select must_fail('select * from profiles', 'anonymous read');
select must_fail($q$select submit_payment('m','111111111111')$q$, 'anonymous payment');
