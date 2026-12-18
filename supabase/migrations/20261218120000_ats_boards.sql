-- Company job boards (ATS), phase B. `boards` lists each company's board on one of eight systems, with how many
-- tech jobs open to Spain it had at the last weekly discovery (scraper/discover.ts). The ingest will read only
-- the boards with eligible jobs, and excluding a company is a change to one row, with no commit or deploy.
-- New columns on jobs hold the countries and provinces a job is open to, and the key that finds the same job
-- on two boards or on a board and Himalayas; mark_duplicates() keeps one visible per key. Nothing reads them
-- yet, so the site does not change. A pg_cron job starts the discovery on Mondays at 01:00 UTC, the same way
-- 20261217120000_ingest_cron.sql starts the ingest. Idempotent, like the other migrations.

create table if not exists public.boards (
  ats text not null,
  slug text not null,
  company text,
  eligible_jobs integer not null default 0,
  checked_at timestamptz,
  excluded boolean not null default false,
  excluded_reason text,
  -- A company that asked to show an excerpt instead of the full description.
  excerpt_only boolean not null default false,
  primary key (ats, slug)
);

-- Only the scraper reads and writes it, with the secret key. RLS without policies, and the revokes, keep
-- anon and authenticated out at both levels.
alter table public.boards enable row level security;
revoke all on public.boards from anon, authenticated;
grant select, insert, update, delete on public.boards to service_role;

-- Jobgether reposts other companies' jobs: an aggregator, not an employer.
insert into public.boards (ats, slug, excluded, excluded_reason)
values ('lever', 'jobgether', true, 'agregador')
on conflict (ats, slug) do nothing;

alter table public.jobs add column if not exists countries text[] not null default '{}';
alter table public.jobs add column if not exists provinces text[] not null default '{}';
alter table public.jobs add column if not exists match_key text;
alter table public.jobs add column if not exists duplicate boolean not null default false;

create index if not exists jobs_countries_idx on public.jobs using gin (countries);
create index if not exists jobs_provinces_idx on public.jobs using gin (provinces);
create index if not exists jobs_match_key_idx on public.jobs (match_key);

-- Within each match_key, the first row stays visible and the rest become duplicates: a company's own board
-- before Himalayas, since it links straight to the company and gives the work mode and province; then the
-- oldest. Only rows whose mark changes are written.
create or replace function public.mark_duplicates() returns void
language sql security definer set search_path = ''
as $$
  with ranked as (
    select
      id,
      row_number() over (partition by match_key order by (source = 'himalayas'), first_seen_at, id) > 1 as is_duplicate
    from public.jobs
    where match_key is not null
  )
  update public.jobs as job
  set duplicate = ranked.is_duplicate
  from ranked
  where job.id = ranked.id and job.duplicate <> ranked.is_duplicate;

  update public.jobs
  set duplicate = false
  where match_key is null and duplicate;
$$;

-- As refresh_search_words: Supabase grants new functions to anon and authenticated by name.
revoke execute on function public.mark_duplicates() from public, anon, authenticated;
grant execute on function public.mark_duplicates() to service_role;

-- The extensions and the Vault token come from 20261217120000_ingest_cron.sql.
select cron.schedule(
  'dispatch-discover',
  '0 1 * * 1',
  $$
  select net.http_post(
    url := 'https://api.github.com/repos/vlicus/beacon/actions/workflows/discover.yml/dispatches',
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'github_dispatch_token'),
      'Content-Type', 'application/json',
      -- GitHub's API turns away requests without one.
      'User-Agent', 'beacon-discover-cron',
      'X-GitHub-Api-Version', '2022-11-28'
    ),
    timeout_milliseconds := 10000
  );
  $$
);
