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
insert into studies (symbol,pattern,title,data_until,published,screenshots) values
 ('A','p','old published', current_date - 60, true, '{a.png}'),
 ('B','p','old draft', current_date - 60, false, '{b.png}'),
 ('C','p','recent published', current_date - 5, true, '{c.png}');
insert into storage.objects values ('shots','a.png'), ('shots','b.png'), ('shots','c.png');
select must_be('select count(*) from studies', 3, 'admin sees everything');
set role anon; set test.uid = '';
select must_be('select count(*) from studies', 1, 'visitors see only old published charts');
select must_be('select count(*) from storage.objects', 1, 'and only their screenshots');
select must_fail($q$delete from studies$q$, 'visitor deleting');
set role authenticated; set test.uid = '00000000-0000-0000-0000-00000000000b';
select must_be('select count(*) from studies', 1, 'another account is just a visitor');
select must_fail($q$insert into studies (symbol,pattern,title,data_until) values ('D','p','t', current_date - 60)$q$, 'another account adding');
