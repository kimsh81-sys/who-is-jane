-- ============================================================================
-- Who is Jane — 공연 예매 시스템 초기 스키마
-- 001_init_bookings.sql
--
-- Supabase → SQL Editor 에서 이 파일 전체를 한 번 실행하세요. (재실행 가능)
--
-- 접근 구조
--   · shows                 : 누구나 읽기
--   · bookings              : anon 직접 접근 불가. authenticated 관리자(admins 등록)만 조회·수정
--   · booking_sessions      : 관리자만 (위와 동일)
--   · admins                : authenticated 본인 행만 읽기
--   · 손님 기능은 아래 SECURITY DEFINER RPC 3개로만:
--       create_booking / lookup_booking_for_cancel / cancel_booking
-- ============================================================================

create extension if not exists pgcrypto;

-- ── 1. 공연 회차 ─────────────────────────────────────────────────────────────

create table if not exists public.shows (
  id              text primary key,
  order_no        integer not null unique,
  day_label       text not null,
  time_label      text not null,
  date_time_label text not null,
  starts_at       timestamptz not null,
  created_at      timestamptz not null default now()
);

-- ── 2. 예약 상태 enum ───────────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_type t join pg_namespace n on n.oid = t.typnamespace
                 where t.typname = 'booking_status' and n.nspname = 'public') then
    create type public.booking_status as enum ('pending', 'confirmed', 'cancelled');
  end if;
end
$$;

-- ── 3. 예약 ─────────────────────────────────────────────────────────────────

create table if not exists public.bookings (
  id               uuid primary key default gen_random_uuid(),
  code             text not null unique,
  name             text not null,
  phone            text not null,
  phone_normalized text not null,
  email            text not null,
  party_size       integer not null check (party_size between 1 and 4),
  cheer_guest      text,
  cheer_message    text,
  status           public.booking_status not null default 'pending',
  consent          boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  cancelled_at     timestamptz
);

create index if not exists bookings_phone_normalized_idx on public.bookings (phone_normalized);
create index if not exists bookings_status_idx on public.bookings (status);
create index if not exists bookings_created_at_idx on public.bookings (created_at desc);

-- ── 4. 예약–회차 (다대다: 한 예약이 여러 회차를 선택) ────────────────────────

create table if not exists public.booking_sessions (
  booking_id uuid not null references public.bookings (id) on delete cascade,
  show_id    text not null references public.shows (id) on delete restrict,
  primary key (booking_id, show_id)
);

create index if not exists booking_sessions_show_id_idx on public.booking_sessions (show_id);

-- ── 5. 관리자 ───────────────────────────────────────────────────────────────
-- Supabase Auth → Users 에서 관리자 계정을 만든 뒤 아래처럼 등록:
--   insert into public.admins (user_id, email)
--   values ('<auth.users.id (uuid)>', 'admin@example.com');

create table if not exists public.admins (
  user_id    uuid primary key references auth.users (id) on delete cascade,
  email      text,
  created_at timestamptz not null default now()
);

-- ── 6. 유틸리티 함수 ────────────────────────────────────────────────────────

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (select 1 from public.admins a where a.user_id = auth.uid());
$$;

create or replace function public.bookings_before_update()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  new.updated_at := now();

  -- 취소로 바뀌면 취소일 기록, 취소에서 복구되면 취소일 제거
  if new.status = 'cancelled' and old.status <> 'cancelled' then
    new.cancelled_at := coalesce(new.cancelled_at, now());
  elsif new.status <> 'cancelled' then
    new.cancelled_at := null;
  end if;

  return new;
end;
$$;

drop trigger if exists bookings_before_update_trg on public.bookings;
create trigger bookings_before_update_trg
  before update on public.bookings
  for each row execute function public.bookings_before_update();

-- 연락처에서 숫자만 남기고 +82 국가번호를 국내 형식(0…)으로 변환
create or replace function public.normalize_phone(p text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  d text;
begin
  d := regexp_replace(coalesce(p, ''), '[^0-9]', '', 'g');
  if left(d, 2) = '82' and length(d) in (11, 12) then
    d := '0' || substr(d, 3);
  end if;
  return d;
end;
$$;

-- 'WJ-' + 6자리 (헷갈리는 0·O·1·I 제외) 예약번호 생성, 중복 시 재시도
-- Supabase 는 pgcrypto 를 extensions 스키마에 두므로 search_path 에 extensions 를 포함한다.
create or replace function public.generate_booking_code()
returns text
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  alphabet constant text := 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  candidate text;
  bytes     bytea;
  i         integer;
begin
  loop
    candidate := 'WJ-';
    bytes := gen_random_bytes(6);
    for i in 0..5 loop
      candidate := candidate || substr(alphabet, 1 + (get_byte(bytes, i) % length(alphabet)), 1);
    end loop;
    exit when not exists (select 1 from public.bookings b where b.code = candidate);
  end loop;
  return candidate;
end;
$$;

-- bookings 행 → 앱이 쓰는 JSON 형태 (showIds 포함)
create or replace function public.booking_to_json(b public.bookings)
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'id', b.id,
    'code', b.code,
    'name', b.name,
    'phone', b.phone,
    'email', b.email,
    'partySize', b.party_size,
    'cheerGuest', b.cheer_guest,
    'cheerMessage', b.cheer_message,
    'status', b.status,
    'consent', b.consent,
    'createdAt', b.created_at,
    'updatedAt', b.updated_at,
    'cancelledAt', b.cancelled_at,
    'showIds', coalesce((
      select jsonb_agg(bs.show_id order by s.order_no)
      from public.booking_sessions bs
      join public.shows s on s.id = bs.show_id
      where bs.booking_id = b.id
    ), '[]'::jsonb)
  );
$$;

-- 예약번호 입력 정리: 'wj-8f3k2a' / '8F3K2A' / 'WJ8F3K2A' → '8F3K2A'
-- (앱의 extractCodeCore 와 같은 규칙)
create or replace function public.extract_code_core(p_code text)
returns text
language plpgsql
immutable
set search_path = public
as $$
declare
  raw     text;
  cleaned text;
begin
  raw := upper(btrim(coalesce(p_code, '')));
  cleaned := regexp_replace(raw, '[^A-Z0-9]', '', 'g');
  if (raw ~ '^WJ[-[:space:]]') or (length(cleaned) = 8 and left(cleaned, 2) = 'WJ') then
    cleaned := substr(cleaned, 3);
  end if;
  return cleaned;
end;
$$;

-- ── 7. 손님용 RPC 3개 ───────────────────────────────────────────────────────

-- 7-1. 예매 생성 → 예약 JSON 반환 (예약번호는 서버에서 발급)
create or replace function public.create_booking(
  p_name text,
  p_phone text,
  p_email text,
  p_party_size integer,
  p_show_ids text[],
  p_cheer_guest text default null,
  p_cheer_message text default null,
  p_consent boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name    text;
  v_phone   text;
  v_email   text;
  v_guest   text;
  v_message text;
  v_count   integer;
  v_distinct integer;
  v_valid   integer;
  v_booking public.bookings;
begin
  if p_consent is not true then
    raise exception 'CONSENT_REQUIRED' using errcode = '22023';
  end if;

  v_name := btrim(coalesce(p_name, ''));
  if length(v_name) = 0 or length(v_name) > 30 then
    raise exception 'INVALID_NAME' using errcode = '22023';
  end if;

  v_phone := public.normalize_phone(p_phone);
  if v_phone !~ '^0[0-9]{8,10}$' or (v_phone like '010%' and length(v_phone) <> 11) then
    raise exception 'INVALID_PHONE' using errcode = '22023';
  end if;

  v_email := lower(btrim(coalesce(p_email, '')));
  if v_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]{2,}$' then
    raise exception 'INVALID_EMAIL' using errcode = '22023';
  end if;

  if p_party_size is null or p_party_size < 1 or p_party_size > 4 then
    raise exception 'INVALID_PARTY_SIZE' using errcode = '22023';
  end if;

  if p_show_ids is null or cardinality(p_show_ids) = 0 then
    raise exception 'SHOW_REQUIRED' using errcode = '22023';
  end if;

  select count(*), count(distinct t.show_id) into v_count, v_distinct
  from unnest(p_show_ids) as t(show_id);
  if v_count <> v_distinct then
    raise exception 'DUPLICATE_SHOW' using errcode = '22023';
  end if;

  select count(*) into v_valid
  from unnest(p_show_ids) as t(show_id)
  join public.shows s on s.id = t.show_id;
  if v_valid <> v_distinct then
    raise exception 'INVALID_SHOW' using errcode = '22023';
  end if;

  v_guest := nullif(btrim(coalesce(p_cheer_guest, '')), '');
  if v_guest is not null and length(v_guest) > 40 then
    raise exception 'CHEER_GUEST_TOO_LONG' using errcode = '22023';
  end if;

  v_message := nullif(btrim(coalesce(p_cheer_message, '')), '');
  if v_message is not null and length(v_message) > 300 then
    raise exception 'CHEER_MESSAGE_TOO_LONG' using errcode = '22023';
  end if;

  insert into public.bookings
    (code, name, phone, phone_normalized, email, party_size, cheer_guest, cheer_message, status, consent)
  values
    (public.generate_booking_code(), v_name, btrim(p_phone), v_phone, v_email,
     p_party_size, v_guest, v_message, 'pending', true)
  returning * into v_booking;

  insert into public.booking_sessions (booking_id, show_id)
  select v_booking.id, t.show_id from unnest(p_show_ids) as t(show_id);

  return public.booking_to_json(v_booking);
end;
$$;

-- 7-2. 예약 조회 (예약번호 또는 이름 + 연락처) → 예약 JSON 배열
create or replace function public.lookup_booking_for_cancel(
  p_code text default null,
  p_name text default null,
  p_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone  text;
  v_core   text;
  v_name   text;
  v_result jsonb;
begin
  v_phone := public.normalize_phone(p_phone);
  if v_phone = '' then
    raise exception 'PHONE_REQUIRED' using errcode = '22023';
  end if;

  if nullif(btrim(coalesce(p_code, '')), '') is not null then
    v_core := public.extract_code_core(p_code);
    if length(v_core) <> 6 then
      raise exception 'INVALID_CODE' using errcode = '22023';
    end if;

    select coalesce(jsonb_agg(public.booking_to_json(b) order by b.created_at), '[]'::jsonb)
      into v_result
    from public.bookings b
    where b.phone_normalized = v_phone
      and b.code = 'WJ-' || v_core;

  elsif nullif(btrim(coalesce(p_name, '')), '') is not null then
    v_name := regexp_replace(btrim(p_name), '\s+', '', 'g');

    select coalesce(jsonb_agg(public.booking_to_json(b) order by b.created_at), '[]'::jsonb)
      into v_result
    from public.bookings b
    where b.phone_normalized = v_phone
      and regexp_replace(btrim(b.name), '\s+', '', 'g') = v_name;

  else
    raise exception 'CODE_OR_NAME_REQUIRED' using errcode = '22023';
  end if;

  return coalesce(v_result, '[]'::jsonb);
end;
$$;

-- 7-3. 예약 취소 (bookingId, 또는 예약번호/이름 + 연락처) → 취소된 예약 JSON
create or replace function public.cancel_booking(
  p_booking_id uuid default null,
  p_code text default null,
  p_name text default null,
  p_phone text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_phone   text;
  v_core    text;
  v_name    text;
  v_count   integer;
  v_booking public.bookings;
begin
  v_phone := public.normalize_phone(p_phone);
  if v_phone = '' then
    raise exception 'PHONE_REQUIRED' using errcode = '22023';
  end if;

  if p_booking_id is not null then
    select * into v_booking
    from public.bookings b
    where b.id = p_booking_id and b.phone_normalized = v_phone;

  elsif nullif(btrim(coalesce(p_code, '')), '') is not null then
    v_core := public.extract_code_core(p_code);
    if length(v_core) <> 6 then
      raise exception 'INVALID_CODE' using errcode = '22023';
    end if;
    select * into v_booking
    from public.bookings b
    where b.code = 'WJ-' || v_core and b.phone_normalized = v_phone;

  elsif nullif(btrim(coalesce(p_name, '')), '') is not null then
    v_name := regexp_replace(btrim(p_name), '\s+', '', 'g');
    select count(*) into v_count
    from public.bookings b
    where b.phone_normalized = v_phone
      and regexp_replace(btrim(b.name), '\s+', '', 'g') = v_name;

    if v_count = 0 then
      raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0002';
    elsif v_count > 1 then
      raise exception 'AMBIGUOUS_BOOKING' using errcode = '22023';
    end if;

    select * into v_booking
    from public.bookings b
    where b.phone_normalized = v_phone
      and regexp_replace(btrim(b.name), '\s+', '', 'g') = v_name;

  else
    raise exception 'CODE_OR_NAME_REQUIRED' using errcode = '22023';
  end if;

  if v_booking.id is null then
    raise exception 'BOOKING_NOT_FOUND' using errcode = 'P0002';
  end if;

  -- 이미 취소된 예약은 그대로 반환 (멱등)
  if v_booking.status = 'cancelled' then
    return public.booking_to_json(v_booking);
  end if;

  update public.bookings b
     set status = 'cancelled'
   where b.id = v_booking.id
  returning * into v_booking;

  return public.booking_to_json(v_booking);
end;
$$;

-- ── 8. RLS 정책 ─────────────────────────────────────────────────────────────

alter table public.shows enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_sessions enable row level security;
alter table public.admins enable row level security;

-- shows: 공개 읽기
drop policy if exists "shows_public_read" on public.shows;
create policy "shows_public_read" on public.shows
  for select to anon, authenticated
  using (true);

-- bookings / booking_sessions / admins: 익명(anon)은 테이블 직접 접근 전부 차단
revoke all on table public.bookings from anon;
revoke all on table public.booking_sessions from anon;
revoke all on table public.admins from anon;
revoke all on table public.shows from anon;

grant select on table public.shows to anon, authenticated;

-- authenticated: 테이블 권한은 주되, 행 접근은 RLS(is_admin)로 제한
revoke all on table public.bookings from authenticated;
revoke all on table public.booking_sessions from authenticated;
revoke all on table public.admins from authenticated;

grant select, update, delete on table public.bookings to authenticated;
grant select, insert, update, delete on table public.booking_sessions to authenticated;
grant select on table public.admins to authenticated;

-- bookings: 관리자만 조회·수정·삭제 (INSERT 정책 없음 → 생성은 create_booking RPC만)
drop policy if exists "bookings_admin_select" on public.bookings;
create policy "bookings_admin_select" on public.bookings
  for select to authenticated
  using (public.is_admin());

drop policy if exists "bookings_admin_update" on public.bookings;
create policy "bookings_admin_update" on public.bookings
  for update to authenticated
  using (public.is_admin())
  with check (public.is_admin());

drop policy if exists "bookings_admin_delete" on public.bookings;
create policy "bookings_admin_delete" on public.bookings
  for delete to authenticated
  using (public.is_admin());

-- booking_sessions: 관리자만 조회·수정
drop policy if exists "booking_sessions_admin_select" on public.booking_sessions;
create policy "booking_sessions_admin_select" on public.booking_sessions
  for select to authenticated
  using (public.is_admin());

drop policy if exists "booking_sessions_admin_write" on public.booking_sessions;
create policy "booking_sessions_admin_write" on public.booking_sessions
  for all to authenticated
  using (public.is_admin())
  with check (public.is_admin());

-- admins: 본인 행만 읽기
drop policy if exists "admins_self_read" on public.admins;
create policy "admins_self_read" on public.admins
  for select to authenticated
  using (user_id = auth.uid());

-- ── 9. 함수 실행 권한 ───────────────────────────────────────────────────────

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

revoke all on function public.bookings_before_update() from public, anon, authenticated;
revoke all on function public.normalize_phone(text) from public, anon, authenticated;
revoke all on function public.generate_booking_code() from public, anon, authenticated;
revoke all on function public.booking_to_json(public.bookings) from public, anon, authenticated;
revoke all on function public.extract_code_core(text) from public, anon, authenticated;

revoke all on function public.create_booking(text, text, text, integer, text[], text, text, boolean) from public;
grant execute on function public.create_booking(text, text, text, integer, text[], text, text, boolean)
  to anon, authenticated;

revoke all on function public.lookup_booking_for_cancel(text, text, text) from public;
grant execute on function public.lookup_booking_for_cancel(text, text, text)
  to anon, authenticated;

revoke all on function public.cancel_booking(uuid, text, text, text) from public;
grant execute on function public.cancel_booking(uuid, text, text, text)
  to anon, authenticated;

-- ── 10. 공연 회차 시드 (src/data/shows.ts 와 동일하게 유지) ──────────────────

insert into public.shows (id, order_no, day_label, time_label, date_time_label, starts_at)
values
  ('s1', 1, '2월 27일 (토)', '오후 2시', '2월 27일 (토) 오후 2시', '2027-02-27 14:00:00+09'),
  ('s2', 2, '2월 27일 (토)', '오후 6시', '2월 27일 (토) 오후 6시', '2027-02-27 18:00:00+09'),
  ('s3', 3, '2월 28일 (일)', '오후 2시', '2월 28일 (일) 오후 2시', '2027-02-28 14:00:00+09'),
  ('s4', 4, '2월 28일 (일)', '오후 6시', '2월 28일 (일) 오후 6시', '2027-02-28 18:00:00+09'),
  ('s5', 5, '3월 1일 (월)', '오후 1시', '3월 1일 (월) 오후 1시', '2027-03-01 13:00:00+09'),
  ('s6', 6, '3월 1일 (월)', '오후 5시', '3월 1일 (월) 오후 5시', '2027-03-01 17:00:00+09')
on conflict (id) do update
  set order_no        = excluded.order_no,
      day_label       = excluded.day_label,
      time_label      = excluded.time_label,
      date_time_label = excluded.date_time_label,
      starts_at       = excluded.starts_at;

-- ── 11. 관리자 계정 등록 예시 (필요 시 주석을 풀고 값 교체) ─────────────────
-- insert into public.admins (user_id, email)
-- values ('00000000-0000-0000-0000-000000000000', 'admin@example.com')
-- on conflict (user_id) do update set email = excluded.email;
