-- Create a table for public profiles linked to auth.users
create table if not exists profiles (
  id uuid references auth.users not null primary key,
  email text,
  full_name text,
  credits int not null default 50 check (credits >= 0),
  tier text not null default 'free' check (tier in ('free', 'hunter', 'authority', 'agency')),
  created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Enable Row Level Security (RLS)
alter table profiles enable row level security;

-- Create policies (users may only access their own profile)
drop policy if exists "Public profiles are viewable by everyone." on profiles;
drop policy if exists "Users can view their own profile." on profiles;
create policy "Users can view their own profile." on profiles
  for select using (auth.uid() = id);

drop policy if exists "Users can insert their own profile." on profiles;
create policy "Users can insert their own profile." on profiles
  for insert with check (auth.uid() = id and credits = 50 and tier = 'free');

drop policy if exists "Users can update own profile." on profiles;
create policy "Users can update own profile." on profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id);

-- Prevent authenticated clients from modifying billing/privilege fields directly
create or replace function public.prevent_profile_privilege_escalation()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  req_role text := coalesce(current_setting('role', true), '');
  allow_credit_deduction boolean := coalesce(current_setting('app.allow_credit_deduction', true), '') = 'on';
begin
  -- Allow server-side service role and direct SQL Editor/admin sessions
  if req_role = 'service_role' or session_user in ('postgres', 'supabase_admin') then
    return new;
  end if;

  if new.credits is distinct from old.credits and not allow_credit_deduction then
    raise exception 'Credits cannot be modified directly.';
  end if;
  if new.tier is distinct from old.tier then
    raise exception 'Subscription tier cannot be modified directly.';
  end if;
  if new.email is distinct from old.email then
    raise exception 'Email cannot be modified directly.';
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_profile_immutable_fields on profiles;
create trigger enforce_profile_immutable_fields
  before update on profiles
  for each row execute procedure public.prevent_profile_privilege_escalation();

-- Function to handle new user signup
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, email, full_name, credits, tier)
  values (
    new.id,
    new.email,
    coalesce(new.raw_user_meta_data->>'full_name', new.raw_user_meta_data->>'name', ''),
    50,
    'free'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

-- Trigger to call handle_new_user on signup
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill profiles for any users who signed up before the trigger existed
insert into public.profiles (id, email, full_name, credits, tier)
select
  u.id,
  u.email,
  coalesce(u.raw_user_meta_data->>'full_name', u.raw_user_meta_data->>'name', ''),
  50,
  'free'
from auth.users u
where not exists (
  select 1 from public.profiles p where p.id = u.id
)
on conflict (id) do nothing;

-- Function to safely decrease credits atomically
create or replace function public.decrease_credits(amount int)
returns boolean
language plpgsql
security definer
set search_path = public
as $$
declare
  current_credits int;
begin
  if auth.uid() is null or amount is null or amount <= 0 then
    return false;
  end if;

  -- Lock row to prevent concurrent double-spend
  select credits into current_credits
  from public.profiles
  where id = auth.uid()
  for update;

  if current_credits is not null and current_credits >= amount then
    -- Permit credit update only for the duration of this transaction
    perform set_config('app.allow_credit_deduction', 'on', true);
    update public.profiles
    set credits = credits - amount
    where id = auth.uid();
    return true;
  else
    return false;
  end if;
end;
$$;
