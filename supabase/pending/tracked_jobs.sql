-- The jobs a signed-in reader opened, and whether they applied. The account (Supabase Auth, Google) is optional
-- and exists only for this. Row level security keeps each reader to their own rows. Idempotent, like the others.

create table if not exists public.tracked_jobs (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  -- The job's stable key. No foreign key to jobs: its rows go when a job closes, and the tracking stays.
  source text not null check (char_length(source) <= 40),
  external_id text not null check (char_length(external_id) <= 500),
  -- A copy, for the same reason. The longest on 2026-12-23: 99, 55 and 174 characters.
  title text not null check (char_length(title) <= 300),
  company text not null check (char_length(company) <= 200),
  url text not null check (url like 'https://%' and char_length(url) <= 2000),
  status text not null default 'OPENED' check (status in ('OPENED', 'APPLIED', 'ARCHIVED')),
  created_at timestamptz not null default now(),
  -- When the status last changed.
  updated_at timestamptz not null default now(),
  primary key (user_id, source, external_id)
);

alter table public.tracked_jobs enable row level security;

-- Supabase's default privileges give anon and authenticated everything on a new table.
revoke all on public.tracked_jobs from anon, authenticated;
grant select, insert, delete on public.tracked_jobs to authenticated;
grant update (status, updated_at) on public.tracked_jobs to authenticated;

-- (select auth.uid()) runs once per query, not once per row.
drop policy if exists "Readers see their own tracked jobs" on public.tracked_jobs;
create policy "Readers see their own tracked jobs"
  on public.tracked_jobs for select to authenticated using ((select auth.uid()) = user_id);
drop policy if exists "Readers add their own tracked jobs" on public.tracked_jobs;
create policy "Readers add their own tracked jobs"
  on public.tracked_jobs for insert to authenticated with check ((select auth.uid()) = user_id);
drop policy if exists "Readers change their own tracked jobs" on public.tracked_jobs;
create policy "Readers change their own tracked jobs"
  on public.tracked_jobs for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
drop policy if exists "Readers delete their own tracked jobs" on public.tracked_jobs;
create policy "Readers delete their own tracked jobs"
  on public.tracked_jobs for delete to authenticated using ((select auth.uid()) = user_id);

-- One account can't fill the free plan's 500 MB. After the insert, not before: a job already there, which
-- `on conflict do nothing` skips, must not hit the limit.
create or replace function public.limit_tracked_jobs() returns trigger
language plpgsql security invoker set search_path = ''
as $$
begin
  if (select count(*) from public.tracked_jobs where user_id = new.user_id) > 2000 then
    raise exception 'tracked_jobs_limit';
  end if;
  return null;
end;
$$;
revoke execute on function public.limit_tracked_jobs() from public, anon, authenticated;

drop trigger if exists tracked_jobs_limit on public.tracked_jobs;
create trigger tracked_jobs_limit after insert on public.tracked_jobs
  for each row execute function public.limit_tracked_jobs();

-- Deletes the caller's account, and their tracked jobs with it. Security definer, so the web server needs no
-- secret key: it can only ever delete the account whose session calls it.
create or replace function public.delete_own_account() returns void
language sql security definer set search_path = ''
as $$
  delete from auth.users where id = auth.uid();
$$;
revoke execute on function public.delete_own_account() from public, anon;
grant execute on function public.delete_own_account() to authenticated;

-- Only /api/jobs calls it, as anon.
revoke execute on function public.correct_search(text) from authenticated;

-- PostgREST reads the tables and functions with its schema cache.
notify pgrst, 'reload schema';
