-- Beacon: initial schema.
-- The Supabase GitHub integration applies it on push to main. It is idempotent, so it also
-- succeeds if the same SQL was already run by hand in the SQL editor.

-- Jobs ingested by the scraper (GitHub Actions, secret key). The app only reads them.
create table if not exists public.jobs (
  id uuid primary key default gen_random_uuid(),
  -- Text, not an enum: adding a source needs no migration.
  source text not null,
  external_id text not null,
  title text not null,
  company text not null,
  location text,
  remote boolean not null default false,
  -- The original posting, for the attribution link.
  url text not null,
  -- Plain text: the scraper strips HTML.
  description text not null default '',
  tags text[] not null default '{}',
  salary text,
  -- When a source gives no date, the scraper uses the run time.
  published_at timestamptz not null,
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  -- Tags are left out: array_to_string is not IMMUTABLE, so a generated column cannot use it.
  search tsvector generated always as (
    to_tsvector('english', title || ' ' || company || ' ' || description)
  ) stored,
  -- Two sources can use the same id.
  unique (source, external_id)
);

create index if not exists jobs_search_idx on public.jobs using gin (search);
-- id breaks ties: without it, offset pages can repeat or skip jobs published at the same instant.
create index if not exists jobs_published_idx on public.jobs (published_at desc, id desc);

-- One row per source and scraper run, for the sources status panel.
create table if not exists public.scraper_logs (
  id bigint generated always as identity primary key,
  source text not null,
  started_at timestamptz not null,
  duration_ms integer not null,
  status text not null check (status in ('success', 'error')),
  jobs_found integer not null default 0,
  jobs_upserted integer not null default 0,
  jobs_invalid integer not null default 0,
  error text
);

create index if not exists scraper_logs_source_started_idx
  on public.scraper_logs (source, started_at desc);

-- Anyone may read. Only the secret key (service_role, which bypasses RLS) may write.
alter table public.jobs enable row level security;
alter table public.scraper_logs enable row level security;

drop policy if exists "Jobs are readable by everyone" on public.jobs;
create policy "Jobs are readable by everyone"
  on public.jobs for select to anon, authenticated using (true);
drop policy if exists "Scraper logs are readable by everyone" on public.scraper_logs;
create policy "Scraper logs are readable by everyone"
  on public.scraper_logs for select to anon, authenticated using (true);

-- Without write policies RLS already blocks writes; the revokes block them at the privilege level too.
revoke insert, update, delete, truncate on public.jobs, public.scraper_logs from anon, authenticated;
grant select on public.jobs, public.scraper_logs to anon, authenticated;
grant select, insert, update, delete on public.jobs, public.scraper_logs to service_role;
