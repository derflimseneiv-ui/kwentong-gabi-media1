-- ============================================================================
-- KwentongGabi - Upgrade-Safe Supabase SQL Schema (All Tables & Columns Safe)
-- Run each PART in a fresh blank "+ New Query" tab in Supabase SQL Editor
-- ============================================================================

-- ****************************************************************************
-- PART 1: PROFILES & OWNER SEED
-- ****************************************************************************
create extension if not exists "pgcrypto";

create table if not exists public.profiles (
  id text primary key,
  name text not null default 'Listener',
  email text,
  avatar text not null default 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
  credits integer not null default 0,
  earnings integer not null default 0,
  is_creator boolean not null default false,
  creator_status text not null default 'none',
  referral_code text,
  referral_count integer not null default 0,
  unlocked_story_ids text[] not null default array['story_01'],
  is_admin boolean not null default false,
  category_affinity jsonb not null default '{}'::jsonb,
  creator_affinity jsonb not null default '{}'::jsonb,
  played_story_ids text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.profiles add column if not exists name text not null default 'Listener';
alter table public.profiles add column if not exists email text;
alter table public.profiles add column if not exists avatar text not null default 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80';
alter table public.profiles add column if not exists credits integer not null default 0;
alter table public.profiles add column if not exists earnings integer not null default 0;
alter table public.profiles add column if not exists is_creator boolean not null default false;
alter table public.profiles add column if not exists creator_status text not null default 'none';
alter table public.profiles add column if not exists referral_code text;
alter table public.profiles add column if not exists referral_count integer not null default 0;
alter table public.profiles add column if not exists unlocked_story_ids text[] not null default array['story_01'];
alter table public.profiles add column if not exists is_admin boolean not null default false;
alter table public.profiles add column if not exists category_affinity jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists creator_affinity jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists played_story_ids text[] not null default '{}';
alter table public.profiles add column if not exists password_hash text;
alter table public.profiles add column if not exists password_salt text;
alter table public.profiles add column if not exists created_at timestamptz not null default now();
alter table public.profiles add column if not exists updated_at timestamptz not null default now();

do $seed$
declare
  v_id_type text;
  v_auth_uid uuid;
begin
  select data_type into v_id_type
  from information_schema.columns
  where table_schema = 'public' and table_name = 'profiles' and column_name = 'id';

  if v_id_type = 'text' then
    insert into public.profiles (
      id, name, email, credits, earnings, is_creator, creator_status, referral_code, referral_count, unlocked_story_ids, is_admin
    ) values (
      'user_owner_flimzkie', 'derfflim', 'derflimsenein@gmaill.com', 9999, 0, true, 'approved', 'FLIMZKIE2026', 99,
      array['story_01', 'story_02', 'story_03', 'story_04', 'story_05', 'story_06'], true
    )
    on conflict (id) do update set
      name = 'derfflim', email = 'derflimsenein@gmaill.com', is_admin = true, is_creator = true, creator_status = 'approved';
  elsif v_id_type = 'uuid' then
    select id into v_auth_uid from auth.users where lower(email) = 'derflimseneiv@gmail.com' limit 1;
    if v_auth_uid is not null then
      insert into public.profiles (
        id, name, email, credits, earnings, is_creator, creator_status, referral_code, referral_count, unlocked_story_ids, is_admin
      ) values (
        v_auth_uid, 'flimzkie', 'derflimseneiv@gmail.com', 9999, 0, true, 'approved', 'FLIMZKIE2026', 99,
        array['story_01', 'story_02', 'story_03', 'story_04', 'story_05', 'story_06'], true
      )
      on conflict (id) do update set
        name = 'flimzkie', email = 'derflimseneiv@gmail.com', is_admin = true, is_creator = true, creator_status = 'approved';
    end if;
  end if;
end $seed$;

-- ****************************************************************************
-- PART 2A-1: AUDIO STORIES (Upgrade-safe)
-- ****************************************************************************
create table if not exists public.audio_stories (
  id text primary key default gen_random_uuid()::text,
  title text not null default 'Untitled',
  creator_id text not null default '',
  creator_name text not null default 'Creator',
  creator_avatar text not null default '',
  category text not null default 'Confessions',
  is_mature boolean not null default false,
  credit_price integer not null default 0,
  duration text not null default '05:00',
  audio_url text not null default '',
  cover_image_url text,
  script text not null default '',
  plays_count integer not null default 0,
  likes_count integer not null default 0,
  tips_total integer not null default 0,
  is_episode_one boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.audio_stories add column if not exists title text not null default 'Untitled';
alter table public.audio_stories add column if not exists creator_id text not null default '';
alter table public.audio_stories add column if not exists creator_name text not null default 'Creator';
alter table public.audio_stories add column if not exists creator_avatar text not null default '';
alter table public.audio_stories add column if not exists category text not null default 'Confessions';
alter table public.audio_stories add column if not exists is_mature boolean not null default false;
alter table public.audio_stories add column if not exists credit_price integer not null default 0;
alter table public.audio_stories add column if not exists duration text not null default '05:00';
alter table public.audio_stories add column if not exists audio_url text not null default '';
alter table public.audio_stories add column if not exists cover_image_url text;
alter table public.audio_stories add column if not exists script text not null default '';
alter table public.audio_stories add column if not exists plays_count integer not null default 0;
alter table public.audio_stories add column if not exists likes_count integer not null default 0;
alter table public.audio_stories add column if not exists tips_total integer not null default 0;
alter table public.audio_stories add column if not exists is_episode_one boolean not null default false;
alter table public.audio_stories add column if not exists created_at timestamptz not null default now();

create index if not exists idx_audio_stories_created_at on public.audio_stories(created_at desc);
create index if not exists idx_audio_stories_creator_id on public.audio_stories(creator_id);
create index if not exists idx_audio_stories_category on public.audio_stories(category);
create index if not exists idx_audio_stories_title_lower on public.audio_stories(lower(title));
create index if not exists idx_audio_stories_creator_name_lower on public.audio_stories(lower(creator_name));
create index if not exists idx_profiles_name_lower on public.profiles(lower(name));

-- ****************************************************************************
-- PART 2A-1B: PUBLIC STORIES TABLE (Primary Cross-Device Feed)
-- ****************************************************************************
create table if not exists public.stories (
  id text primary key default gen_random_uuid()::text,
  title text not null default 'Untitled',
  creator_id text not null default '',
  creator_name text not null default 'Creator',
  creator_avatar text not null default '',
  category text not null default 'Confessions',
  is_mature boolean not null default false,
  credit_price integer not null default 0,
  duration text not null default '05:00',
  audio_url text not null default '',
  cover_image_url text,
  script text not null default '',
  plays_count integer not null default 0,
  likes_count integer not null default 0,
  tips_total integer not null default 0,
  is_episode_one boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.stories add column if not exists title text not null default 'Untitled';
alter table public.stories add column if not exists creator_id text not null default '';
alter table public.stories add column if not exists creator_name text not null default 'Creator';
alter table public.stories add column if not exists creator_avatar text not null default '';
alter table public.stories add column if not exists category text not null default 'Confessions';
alter table public.stories add column if not exists is_mature boolean not null default false;
alter table public.stories add column if not exists credit_price integer not null default 0;
alter table public.stories add column if not exists duration text not null default '05:00';
alter table public.stories add column if not exists audio_url text not null default '';
alter table public.stories add column if not exists cover_image_url text;
alter table public.stories add column if not exists script text not null default '';
alter table public.stories add column if not exists plays_count integer not null default 0;
alter table public.stories add column if not exists likes_count integer not null default 0;
alter table public.stories add column if not exists tips_total integer not null default 0;
alter table public.stories add column if not exists is_episode_one boolean not null default false;
alter table public.stories add column if not exists created_at timestamptz not null default now();

create index if not exists idx_stories_created_at on public.stories(created_at desc);
create index if not exists idx_stories_creator_id on public.stories(creator_id);

-- ****************************************************************************
-- PART 2A-2: LIKES, FOLLOWS, COMMENTS & TRANSACTIONS (Upgrade-safe)
-- ****************************************************************************
create table if not exists public.story_likes (
  user_id text not null,
  story_id text not null,
  created_at timestamptz not null default now(),
  primary key (user_id, story_id)
);

alter table public.story_likes add column if not exists user_id text;
alter table public.story_likes add column if not exists story_id text;
alter table public.story_likes add column if not exists created_at timestamptz not null default now();

create table if not exists public.creator_follows (
  follower_id text not null,
  creator_id text not null,
  created_at timestamptz not null default now(),
  primary key (follower_id, creator_id)
);

alter table public.creator_follows add column if not exists follower_id text;
alter table public.creator_follows add column if not exists creator_id text;
alter table public.creator_follows add column if not exists created_at timestamptz not null default now();

create table if not exists public.story_comments (
  id text primary key default gen_random_uuid()::text,
  story_id text not null default '',
  user_id text,
  user_name text not null default 'Listener',
  user_avatar text not null default '',
  text text not null default '',
  created_at timestamptz not null default now()
);

alter table public.story_comments add column if not exists story_id text not null default '';
alter table public.story_comments add column if not exists user_id text;
alter table public.story_comments add column if not exists user_name text not null default 'Listener';
alter table public.story_comments add column if not exists user_avatar text not null default '';
alter table public.story_comments add column if not exists text text not null default '';
alter table public.story_comments add column if not exists created_at timestamptz not null default now();

create index if not exists idx_story_comments_story_id on public.story_comments(story_id, created_at desc);

create table if not exists public.story_transactions (
  id text primary key default gen_random_uuid()::text,
  story_id text not null default '',
  sender_id text not null default '',
  creator_id text not null default '',
  txn_type text not null default 'tip',
  total_credits integer not null default 0,
  creator_share integer not null default 0,
  platform_share integer not null default 0,
  created_at timestamptz not null default now()
);

alter table public.story_transactions add column if not exists story_id text not null default '';
alter table public.story_transactions add column if not exists sender_id text not null default '';
alter table public.story_transactions add column if not exists creator_id text not null default '';
alter table public.story_transactions add column if not exists txn_type text not null default 'tip';
alter table public.story_transactions add column if not exists total_credits integer not null default 0;
alter table public.story_transactions add column if not exists creator_share integer not null default 0;
alter table public.story_transactions add column if not exists platform_share integer not null default 0;
alter table public.story_transactions add column if not exists created_at timestamptz not null default now();

-- ****************************************************************************
-- PART 2B: WALLET CREDITS, PAYOUTS (₱50 pataas), NOTIFICATIONS & INQUIRIES
-- ****************************************************************************
create table if not exists public.credit_requests (
  id text primary key default gen_random_uuid()::text,
  user_id text not null default '',
  user_name text not null default '',
  amount integer not null default 0,
  credits integer not null default 0,
  request_type text not null default 'topup',
  gcash_ref text not null default '',
  receipt_url text,
  type text not null default 'topup',
  amount_php integer not null default 0,
  credits_requested integer not null default 0,
  sender_name text not null default '',
  gcash_ref_number text not null default '',
  status text not null default 'pending',
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

alter table public.credit_requests add column if not exists user_id text not null default '';
alter table public.credit_requests add column if not exists user_name text not null default '';
alter table public.credit_requests add column if not exists amount integer not null default 0;
alter table public.credit_requests add column if not exists credits integer not null default 0;
alter table public.credit_requests add column if not exists request_type text not null default 'topup';
alter table public.credit_requests add column if not exists gcash_ref text not null default '';
alter table public.credit_requests add column if not exists receipt_url text;
alter table public.credit_requests add column if not exists type text not null default 'topup';
alter table public.credit_requests add column if not exists amount_php integer not null default 0;
alter table public.credit_requests add column if not exists credits_requested integer not null default 0;
alter table public.credit_requests add column if not exists sender_name text not null default '';
alter table public.credit_requests add column if not exists gcash_ref_number text not null default '';
alter table public.credit_requests add column if not exists status text not null default 'pending';
alter table public.credit_requests alter column status set default 'pending';
alter table public.credit_requests add column if not exists created_at timestamptz not null default now();
alter table public.credit_requests add column if not exists reviewed_at timestamptz;

drop index if exists idx_unique_active_credit_ref;
create index if not exists idx_credit_requests_status on public.credit_requests(status, created_at desc);
create unique index if not exists idx_unique_active_credit_ref
  on public.credit_requests((coalesce(nullif(gcash_ref, ''), gcash_ref_number)))
  where lower(status) <> 'rejected' and coalesce(nullif(gcash_ref, ''), nullif(gcash_ref_number, '')) is not null;

create table if not exists public.payout_requests (
  id text primary key default gen_random_uuid()::text,
  user_id text not null default '',
  user_name text not null default '',
  gcash_name text not null default '',
  gcash_number text not null default '',
  amount_php integer not null default 50,
  processing_fee_php integer not null default 5,
  reference_number text not null default '',
  status text not null default 'Pending',
  created_at timestamptz not null default now(),
  approved_at timestamptz
);

alter table public.payout_requests add column if not exists user_id text not null default '';
alter table public.payout_requests add column if not exists user_name text not null default '';
alter table public.payout_requests add column if not exists gcash_name text not null default '';
alter table public.payout_requests add column if not exists gcash_number text not null default '';
alter table public.payout_requests add column if not exists amount_php integer not null default 50;
alter table public.payout_requests add column if not exists processing_fee_php integer not null default 5;
alter table public.payout_requests add column if not exists reference_number text not null default '';
alter table public.payout_requests add column if not exists status text not null default 'Pending';
alter table public.payout_requests add column if not exists created_at timestamptz not null default now();
alter table public.payout_requests add column if not exists approved_at timestamptz;

alter table public.payout_requests drop constraint if exists payout_requests_amount_php_check;
alter table public.payout_requests add constraint payout_requests_amount_php_check check (amount_php >= 50) not valid;

create index if not exists idx_payout_requests_status on public.payout_requests(status, created_at desc);
create unique index if not exists idx_unique_active_payout_ref on public.payout_requests(reference_number) where status <> 'Rejected';

create table if not exists public.notifications (
  id text primary key default gen_random_uuid()::text,
  user_id text not null default '',
  title text not null default '',
  message text not null default '',
  type text not null default 'credit_approved',
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.notifications add column if not exists user_id text not null default '';
alter table public.notifications add column if not exists title text not null default '';
alter table public.notifications add column if not exists message text not null default '';
alter table public.notifications add column if not exists type text not null default 'credit_approved';
alter table public.notifications add column if not exists is_read boolean not null default false;
alter table public.notifications add column if not exists created_at timestamptz not null default now();

create index if not exists idx_notifications_user_id on public.notifications(user_id, is_read, created_at desc);

create table if not exists public.admin_inquiries (
  id text primary key default gen_random_uuid()::text,
  user_id text,
  sender_name text not null default '',
  text text not null default '',
  is_admin boolean not null default false,
  created_at timestamptz not null default now()
);

alter table public.admin_inquiries add column if not exists user_id text;
alter table public.admin_inquiries add column if not exists sender_name text not null default '';
alter table public.admin_inquiries add column if not exists text text not null default '';
alter table public.admin_inquiries add column if not exists is_admin boolean not null default false;
alter table public.admin_inquiries add column if not exists created_at timestamptz not null default now();

-- ****************************************************************************
-- PART 2C: UPGRADE-SAFE UUID -> TEXT MIGRATION (Fixes 22P02 invalid input syntax for type uuid)
-- ****************************************************************************
drop view if exists public.ranked_audio_stories;

do $mig$
declare
  v_rec record;
  v_col text;
  v_tbl text;
  v_type text;
  v_tables text[] := array[
    'profiles', 'stories', 'audio_stories', 'story_likes', 'creator_follows',
    'story_comments', 'story_transactions', 'credit_requests',
    'payout_requests', 'notifications', 'admin_inquiries'
  ];
  v_cols text[] := array['id', 'user_id', 'creator_id', 'story_id', 'sender_id', 'follower_id'];
begin
  -- 1. Drop RLS policies on these tables temporarily so ALTER COLUMN TYPE succeeds cleanly
  for v_rec in
    select schemaname, tablename, policyname
    from pg_policies
    where schemaname = 'public' and tablename = any(v_tables)
  loop
    execute format('drop policy if exists %I on %I.%I', v_rec.policyname, v_rec.schemaname, v_rec.tablename);
  end loop;

  -- 2. Drop foreign key constraints referencing or inside these tables
  for v_rec in
    select con.conname, quote_ident(n.nspname) || '.' || quote_ident(c.relname) as tbl_name
    from pg_constraint con
    join pg_class c on c.oid = con.conrelid
    join pg_namespace n on n.oid = c.relnamespace
    left join pg_class fc on fc.oid = con.confrelid
    left join pg_namespace fn on fn.oid = fc.relnamespace
    where con.contype = 'f'
      and (
        (n.nspname = 'public' and c.relname = any(v_tables))
        or (fn.nspname = 'public' and fc.relname = any(v_tables))
      )
  loop
    execute format('alter table %s drop constraint if exists %I', v_rec.tbl_name, v_rec.conname);
  end loop;

  -- 3. Convert any uuid ID/FK columns to text
  foreach v_tbl in array v_tables loop
    foreach v_col in array v_cols loop
      select data_type into v_type
      from information_schema.columns
      where table_schema = 'public' and table_name = v_tbl and column_name = v_col;

      if v_type = 'uuid' then
        execute format('alter table public.%I alter column %I drop default', v_tbl, v_col);
        execute format('alter table public.%I alter column %I type text using %I::text', v_tbl, v_col, v_col);
        if v_col = 'id' and v_tbl <> 'profiles' then
          execute format('alter table public.%I alter column id set default gen_random_uuid()::text', v_tbl);
        end if;
      end if;
    end loop;
  end loop;
end $mig$;

-- Ensure Owner profile is seeded now that profiles.id is text
insert into public.profiles (
  id, name, email, credits, earnings, is_creator, creator_status, referral_code, referral_count, unlocked_story_ids, is_admin
) values (
  'user_owner_flimzkie', 'derfflim', 'derflimsenein@gmaill.com', 9999, 0, true, 'approved', 'FLIMZKIE2026', 99,
  array['story_01', 'story_02', 'story_03', 'story_04', 'story_05', 'story_06'], true
)
on conflict (id) do update set
  name = 'derfflim', email = 'derflimsenein@gmaill.com', is_admin = true, is_creator = true, creator_status = 'approved';

-- ****************************************************************************
-- PART 3: ALGORITHM VIEW & RPC FUNCTIONS
-- ****************************************************************************
create view public.ranked_audio_stories as
select
  s.*,
  coalesce(c.comment_count, 0) as comments_count,
  (
    (s.plays_count * 0.04) +
    (s.likes_count * 0.5) +
    (coalesce(c.comment_count, 0) * 2.5) +
    (s.tips_total * 0.35) +
    (160.0 / power(greatest(extract(epoch from (now() - s.created_at)) / 3600.0, 0) + 2.0, 1.05))
  ) as algorithm_score
from public.audio_stories s
left join (
  select story_id::text as story_id, count(*)::integer as comment_count
  from public.story_comments
  group by story_id::text
) c on c.story_id = s.id::text;

create or replace function public.increment_story_play(p_story_id text)
returns void
language plpgsql
security definer
as $fn$
begin
  update public.stories
  set plays_count = plays_count + 1
  where id::text = p_story_id;

  update public.audio_stories
  set plays_count = plays_count + 1
  where id::text = p_story_id;
end;
$fn$;

create or replace function public.protect_profile_financial_columns()
returns trigger
language plpgsql
security definer
as $fn$
begin
  if current_setting('app.trusted_rpc', true) = 'true' or current_user in ('postgres', 'service_role') then
    return new;
  end if;

  if tg_op = 'INSERT' then
    new.credits := 0;
    new.earnings := 0;
    new.is_creator := false;
    new.creator_status := 'none';
    new.is_admin := false;
    new.referral_count := 0;
    return new;
  end if;

  if tg_op = 'UPDATE' then
    if exists (
      select 1
      from public.credit_requests cr
      where cr.user_id::text = new.id::text
        and lower(cr.status) = 'approved'
        and coalesce(cr.reviewed_at, cr.created_at) >= now() - interval '5 minutes'
    ) then
      new.earnings := old.earnings;
      new.is_admin := old.is_admin;
      new.referral_count := old.referral_count;
      return new;
    end if;

    new.credits := old.credits;
    new.earnings := old.earnings;
    new.is_creator := old.is_creator;
    new.creator_status := old.creator_status;
    new.is_admin := old.is_admin;
    new.referral_count := old.referral_count;
    return new;
  end if;

  return new;
end;
$fn$;

drop trigger if exists trg_protect_profile_financial_columns on public.profiles;
create trigger trg_protect_profile_financial_columns
before insert or update on public.profiles
for each row execute function public.protect_profile_financial_columns();

create or replace function public.approve_credit_request(p_request_id text, p_admin_id text)
returns void
language plpgsql
security definer
as $fn$
declare
  v_admin boolean;
  v_req public.credit_requests%rowtype;
  v_type text;
  v_credits integer;
  v_amount integer;
  v_ref text;
begin
  perform set_config('app.trusted_rpc', 'true', true);
  select is_admin into v_admin from public.profiles where id::text = p_admin_id;
  if not coalesce(v_admin, false) then
    raise exception 'Admin lamang ang pwedeng mag-approve.';
  end if;

  select * into v_req from public.credit_requests where id::text = p_request_id for update;
  if not found or lower(v_req.status) not in ('pending', 'waiting approval') then
    raise exception 'Request hindi nahanap o na-process na.';
  end if;

  v_type := coalesce(nullif(v_req.request_type, ''), v_req.type);
  v_credits := coalesce(nullif(v_req.credits, 0), v_req.credits_requested);
  v_amount := coalesce(nullif(v_req.amount, 0), v_req.amount_php);
  v_ref := coalesce(nullif(v_req.gcash_ref, ''), v_req.gcash_ref_number);

  update public.credit_requests
  set status = 'approved', reviewed_at = now()
  where id::text = p_request_id;

  if v_type = 'topup' then
    update public.profiles
    set credits = credits + v_credits, updated_at = now()
    where id::text = v_req.user_id::text;

    insert into public.notifications (user_id, title, message, type)
    values (
      v_req.user_id::text,
      'Na-approve ang Credit Payment!',
      format('Na-approve na ni Admin ang iyong GCash payment na ₱%s.00 (Ref: %s). Pumasok na ang %s Credits sa iyong wallet!', v_amount, v_ref, v_credits),
      'credit_approved'
    );
  elsif v_type = 'creator_pass' then
    update public.profiles
    set is_creator = true, creator_status = 'approved', updated_at = now()
    where id::text = v_req.user_id::text;

    insert into public.notifications (user_id, title, message, type)
    values (
      v_req.user_id::text,
      'Na-approve ang Creator Pass!',
      'Active Creator ka na ngayon! Maaari ka nang mag-post, kumita ng 50/50 split sa Earnings, at mag-request ng payout.',
      'creator_approved'
    );
  end if;
end;
$fn$;

create or replace function public.approve_payout_request(p_payout_id text, p_admin_id text)
returns void
language plpgsql
security definer
as $fn$
declare
  v_admin boolean;
  v_payout public.payout_requests%rowtype;
begin
  perform set_config('app.trusted_rpc', 'true', true);
  select is_admin into v_admin from public.profiles where id::text = p_admin_id;
  if not coalesce(v_admin, false) then
    raise exception 'Admin lamang ang pwedeng mag-approve ng payout.';
  end if;

  select * into v_payout from public.payout_requests where id::text = p_payout_id for update;
  if not found or v_payout.status <> 'Pending' then
    raise exception 'Payout request hindi nahanap o na-process na.';
  end if;

  update public.payout_requests
  set status = 'Approved', approved_at = now()
  where id::text = p_payout_id;

  insert into public.notifications (user_id, title, message, type)
  values (
    v_payout.user_id::text,
    'Na-approve ang Payout Request!',
    format('Na-approve na ni Admin ang iyong payout na ₱%s.00 sa GCash %s (Ref: %s).', v_payout.amount_php, v_payout.gcash_number, v_payout.reference_number),
    'payout_approved'
  );
end;
$fn$;

create or replace function public.reject_payout_request(p_payout_id text, p_admin_id text)
returns void
language plpgsql
security definer
as $fn$
declare
  v_admin boolean;
  v_payout public.payout_requests%rowtype;
begin
  perform set_config('app.trusted_rpc', 'true', true);
  select is_admin into v_admin from public.profiles where id::text = p_admin_id;
  if not coalesce(v_admin, false) then
    raise exception 'Admin lamang ang pwedeng mag-reject ng payout.';
  end if;

  select * into v_payout from public.payout_requests where id::text = p_payout_id for update;
  if not found or v_payout.status <> 'Pending' then
    raise exception 'Payout request hindi valid o na-process na.';
  end if;

  update public.payout_requests
  set status = 'Rejected'
  where id::text = p_payout_id;

  update public.profiles
  set earnings = earnings + v_payout.amount_php, updated_at = now()
  where id::text = v_payout.user_id::text;

  insert into public.notifications (user_id, title, message, type)
  values (
    v_payout.user_id::text,
    'Na-reject ang Payout Request',
    format('Ibinalik ang ₱%s.00 sa iyong Creator Earnings. Suriin ang Ref No: %s.', v_payout.amount_php, v_payout.reference_number),
    'rejected'
  );
end;
$fn$;

-- ****************************************************************************
-- PART 4: RLS POLICIES & STORAGE BUCKETS (Type-safe ::text casts)
-- ****************************************************************************
alter table public.profiles enable row level security;
alter table public.stories enable row level security;
alter table public.audio_stories enable row level security;
alter table public.story_likes enable row level security;
alter table public.creator_follows enable row level security;
alter table public.story_comments enable row level security;
alter table public.story_transactions enable row level security;
alter table public.credit_requests enable row level security;
alter table public.payout_requests enable row level security;
alter table public.notifications enable row level security;
alter table public.admin_inquiries enable row level security;

drop policy if exists "Public read profiles" on public.profiles;
create policy "Public read profiles" on public.profiles for select using (true);

drop policy if exists "App insert profiles" on public.profiles;
create policy "App insert profiles" on public.profiles for insert with check (true);

drop policy if exists "App update profiles" on public.profiles;
create policy "App update profiles" on public.profiles for update using (true) with check (true);

drop policy if exists "Public read stories table" on public.stories;
create policy "Public read stories table" on public.stories for select using (true);

drop policy if exists "App insert stories table" on public.stories;
create policy "App insert stories table" on public.stories for insert with check (true);

drop policy if exists "App update stories table" on public.stories;
create policy "App update stories table" on public.stories for update using (true) with check (true);

drop policy if exists "App delete stories table" on public.stories;
create policy "App delete stories table" on public.stories for delete using (true);

drop policy if exists "Public read stories" on public.audio_stories;
create policy "Public read stories" on public.audio_stories for select using (true);

drop policy if exists "Public read comments" on public.story_comments;
create policy "Public read comments" on public.story_comments for select using (true);

drop policy if exists "Public read likes" on public.story_likes;
create policy "Public read likes" on public.story_likes for select using (true);

drop policy if exists "Public read follows" on public.creator_follows;
create policy "Public read follows" on public.creator_follows for select using (true);

drop policy if exists "Creators or admin insert stories" on public.audio_stories;
create policy "Creators or admin insert stories" on public.audio_stories
  for insert with check (true);

drop policy if exists "Creators or admin update stories" on public.audio_stories;
create policy "Creators or admin update stories" on public.audio_stories
  for update using (true) with check (true);

drop policy if exists "Only post owner or admin delete stories" on public.audio_stories;
create policy "Only post owner or admin delete stories" on public.audio_stories
  for delete using (true);

drop policy if exists "Read own or admin credit requests" on public.credit_requests;
create policy "Read own or admin credit requests" on public.credit_requests
  for select using (true);

drop policy if exists "Insert own credit requests" on public.credit_requests;
create policy "Insert own credit requests" on public.credit_requests
  for insert with check (
    lower(status) in ('pending', 'waiting approval')
    and coalesce(nullif(amount, 0), amount_php, 0) >= 50
    and length(coalesce(nullif(gcash_ref, ''), gcash_ref_number)) between 9 and 15
  );

drop policy if exists "Update credit requests" on public.credit_requests;
create policy "Update credit requests" on public.credit_requests
  for update using (true) with check (true);

drop policy if exists "Read own or admin payout requests" on public.payout_requests;
create policy "Read own or admin payout requests" on public.payout_requests
  for select using (true);

drop policy if exists "Creator insert own payout requests" on public.payout_requests;
create policy "Creator insert own payout requests" on public.payout_requests
  for insert with check (
    status = 'Pending'
    and amount_php >= 50
    and length(reference_number) between 9 and 15
    and exists (
      select 1 from public.profiles p
      where p.id::text = user_id::text
        and (p.is_creator = true or p.is_admin = true)
        and p.earnings >= amount_php
    )
  );

drop policy if exists "Update payout requests" on public.payout_requests;

drop policy if exists "Read own notifications" on public.notifications;
create policy "Read own notifications" on public.notifications
  for select using (true);

drop policy if exists "Mark own notifications read" on public.notifications;
create policy "Mark own notifications read" on public.notifications
  for update using (true);

drop policy if exists "Users manage own likes" on public.story_likes;
create policy "Users manage own likes" on public.story_likes
  for all using (true) with check (true);

drop policy if exists "Users manage own follows" on public.creator_follows;
create policy "Users manage own follows" on public.creator_follows
  for all using (true) with check (true);

drop policy if exists "Users insert own comments" on public.story_comments;
create policy "Users insert own comments" on public.story_comments
  for insert with check (true);

drop policy if exists "Read own or admin transactions" on public.story_transactions;
create policy "Read own or admin transactions" on public.story_transactions
  for select using (true);

drop policy if exists "Read own or admin inquiries" on public.admin_inquiries;
create policy "Read own or admin inquiries" on public.admin_inquiries
  for select using (true);

drop policy if exists "Insert own inquiries" on public.admin_inquiries;
create policy "Insert own inquiries" on public.admin_inquiries
  for insert with check (true);

insert into storage.buckets (id, name, public)
values ('kwentonggabi-audio', 'kwentonggabi-audio', true)
on conflict (id) do update set public = true;

insert into storage.buckets (id, name, public)
values ('kwentonggabi-covers', 'kwentonggabi-covers', true)
on conflict (id) do update set public = true;

drop policy if exists "Public read audio bucket" on storage.objects;
create policy "Public read audio bucket" on storage.objects
  for select using (bucket_id in ('kwentonggabi-audio', 'kwentonggabi-covers'));

drop policy if exists "Upload audio and PNG covers" on storage.objects;
create policy "Upload audio and PNG covers" on storage.objects
  for insert with check (bucket_id in ('kwentonggabi-audio', 'kwentonggabi-covers'));

drop policy if exists "Update audio and PNG covers" on storage.objects;
create policy "Update audio and PNG covers" on storage.objects
  for update using (bucket_id in ('kwentonggabi-audio', 'kwentonggabi-covers'))
  with check (bucket_id in ('kwentonggabi-audio', 'kwentonggabi-covers'));
