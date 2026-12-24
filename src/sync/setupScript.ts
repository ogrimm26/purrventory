/** docs/sharing.sql, word for word, for the "Copy the script" button. tests/backup.test.ts checks that they stay the same. */
export const SETUP_SCRIPT = `-- Purrventory: the shared list. Paste all of this into your Supabase project's SQL Editor and press Run.
-- Safe to run again: it changes nothing that is already there.
--
-- What it makes: one table no one can read directly, and three functions that open only with your household's secret.
-- The app scrambles every row before sending it, so the table holds no food, names or dates that can be read here.

create schema if not exists purr;
revoke all on schema purr from public, anon, authenticated;

create table if not exists purr.household (
  one boolean primary key default true check (one), -- this project serves one household
  token_hash bytea not null,
  epoch uuid not null default gen_random_uuid()     -- changes if the list is ever wiped, so the phones send it again
);

-- Each phone keeps its own latest copy of a row in its own slot; the phones merge the copies themselves.
create table if not exists purr.slots (
  rid text not null,
  dev text not null,
  seq bigint not null,
  body text not null,
  primary key (rid, dev)
);
create index if not exists slots_seq on purr.slots (seq);
create sequence if not exists purr.seq;

alter table purr.household enable row level security;
alter table purr.slots enable row level security;

create or replace function purr.check_token(p_token text) returns uuid
language plpgsql security definer set search_path = '' as $$
declare e uuid;
begin
  select epoch into e from purr.household where token_hash = sha256(convert_to(p_token, 'UTF8'));
  if e is null then raise exception 'purr: wrong household' using errcode = '28000'; end if;
  return e;
end $$;

-- The first phone calls this once. Afterwards only phones with the same secret get in.
create or replace function public.purr_start(p_token text) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  if p_token is null or length(p_token) <> 64 then raise exception 'purr: bad token' using errcode = '22023'; end if;
  insert into purr.household (token_hash) values (sha256(convert_to(p_token, 'UTF8'))) on conflict do nothing;
  return jsonb_build_object('epoch', purr.check_token(p_token));
end $$;

create or replace function public.purr_push(p_token text, p_dev text, p_rows jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e uuid := purr.check_token(p_token); n int;
begin
  if p_dev !~ '^[0-9a-f]{12}$' or jsonb_typeof(p_rows) <> 'array' or jsonb_array_length(p_rows) > 500 then
    raise exception 'purr: bad request' using errcode = '22023';
  end if;
  -- one push at a time, so a phone reading "everything after 41" can never miss a 40 that lands late
  perform pg_advisory_xact_lock(7077);
  insert into purr.slots (rid, dev, seq, body)
    select r ->> 'rid', p_dev, nextval('purr.seq'), r ->> 'body' from jsonb_array_elements(p_rows) as r
    where length(r ->> 'rid') between 1 and 100 and length(r ->> 'body') between 1 and 200000
    on conflict (rid, dev) do update set seq = excluded.seq, body = excluded.body;
  get diagnostics n = row_count;
  if n <> jsonb_array_length(p_rows) then raise exception 'purr: bad row' using errcode = '22023'; end if;
  return jsonb_build_object('epoch', e);
end $$;

create or replace function public.purr_pull(p_token text, p_dev text, p_after bigint, p_limit int default 500) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare e uuid := purr.check_token(p_token); rows jsonb;
begin
  select coalesce(jsonb_agg(jsonb_build_object('rid', s.rid, 'dev', s.dev, 'seq', s.seq, 'body', s.body) order by s.seq), '[]'::jsonb)
    into rows from (
      select * from purr.slots where seq > p_after and dev <> p_dev order by seq limit least(greatest(p_limit, 1), 1000)
    ) s;
  return jsonb_build_object('epoch', e, 'rows', rows);
end $$;

revoke all on function purr.check_token(text) from public;
revoke all on function public.purr_start(text) from public;
revoke all on function public.purr_push(text, text, jsonb) from public;
revoke all on function public.purr_pull(text, text, bigint, int) from public;
grant execute on function public.purr_start(text), public.purr_push(text, text, jsonb), public.purr_pull(text, text, bigint, int) to anon;

-- tell the API about the new functions at once
notify pgrst, 'reload schema';

-- To wipe the shared copy and start over (both phones keep their own lists), run just this line, then share again:
--   truncate purr.household, purr.slots;
`;
