-- LOCAL TEST ONLY: imitates Supabase on plain Postgres. Never run it in your project.
\set ON_ERROR_STOP on
create role anon; create role authenticated;
create schema auth; create table auth.users (id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.uid', true),'')::uuid $$;
create schema storage;
create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
create table storage.objects (bucket_id text, name text); alter table storage.objects enable row level security;
grant usage on schema auth, storage, public to anon, authenticated; grant execute on function auth.uid() to anon, authenticated;
grant all on storage.objects to anon, authenticated;
\i ../supabase/schema.sql
create function must_be(q text, want bigint, label text) returns void language plpgsql as $$
declare got bigint; begin execute q into got; if got is distinct from want then raise exception 'FAIL %: got %, want %', label, got, want; end if; raise notice 'PASS %', label; end $$;
create function must_fail(q text, label text) returns void language plpgsql as $$
begin begin execute q; exception when others then raise notice 'PASS (blocked) %', label; return; end; raise exception 'FAIL: % allowed', label; end $$;
grant execute on function must_be(text,bigint,text), must_fail(text,text) to anon, authenticated;
insert into auth.users values ('00000000-0000-0000-0000-0000000000ad'), ('00000000-0000-0000-0000-00000000000b');
insert into admins values ('00000000-0000-0000-0000-0000000000ad');
set role authenticated; set test.uid = '00000000-0000-0000-0000-0000000000ad';
insert into trades (symbol,instrument,side,entry_date,entry_price,quantity,published,screenshots) values ('A','Equity','Long','2026-01-01',10,1,true,'{a.png}'), ('B','Equity','Long','2026-01-01',10,1,false,'{b.png}');
insert into storage.objects values ('shots','a.png'), ('shots','b.png');
select must_be('select count(*) from trades', 2, 'admin sees all trades');
set role anon; set test.uid = '';
select must_be('select count(*) from trades', 0, 'nothing public before clearance');
select must_be('select count(*) from storage.objects', 0, 'no screenshots before clearance');
select must_fail($q$update settings set performance_cleared=true$q$, 'visitor switching on');
select must_fail($q$delete from trades$q$, 'visitor deleting');
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000b';
select must_be('select count(*) from trades', 0, 'other account sees nothing');
update settings set performance_cleared = true;
select must_be('select count(*) from settings where performance_cleared', 0, 'other account cannot switch on');
select must_fail($q$insert into trades (symbol,instrument,side,entry_date,entry_price,quantity) values ('C','Equity','Long','2026-01-01',1,1)$q$, 'other account adding');
set test.uid = '00000000-0000-0000-0000-0000000000ad';
update settings set performance_cleared = true;
set role anon; select must_be('select count(*) from trades', 0, 'the tick without a registration number is not enough');
set role authenticated; update settings set sebi_reg_number = 'INH000000000';
set role anon; set test.uid = '';
select must_be('select count(*) from trades', 1, 'only the published trade becomes public');
select must_be('select count(*) from storage.objects', 1, 'only its screenshot becomes public');
