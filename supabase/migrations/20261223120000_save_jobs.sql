-- The ingest saves its jobs through this function instead of a plain upsert. The upsert rewrote every row on
-- every run, with its description, its search vector and an entry per word in the search index, although
-- almost no job changes between runs (none of 93 sampled on 2026-12-23). With Latin America that is ~7,600
-- rows twice a day: the runs of 2026-12-22 18:23 and 2026-12-23 06:23 UTC went over the API's 8 s, the second
-- one on its first batch of 250. Idempotent, like the other migrations.

-- Room in each page for a row's next version. An update that changes no indexed column, like last_seen_at's,
-- then leaves the 9 indexes alone. It holds for pages written from now on, so the first runs gain less.
alter table public.jobs set (fillfactor = 45);

-- `batch` is an array of JobInput (src/lib/schemas/job.ts): a new field there needs a new version of this function.
create or replace function public.save_jobs(batch jsonb, seen_at timestamptz) returns void
language sql security invoker set search_path = ''
-- Like refresh_search_words: a slow database delays the ingest instead of failing it.
set statement_timeout = '60s'
as $$
  -- The jobs that came back the same only move their last_seen_at.
  update public.jobs j set last_seen_at = seen_at
  from jsonb_populate_recordset(null::public.jobs, batch) b
  where j.source = b.source and j.external_id = b.external_id
    and (
      j.title, j.company, j.location, j.countries, j.provinces, j.match_key, j.url, j.description, j.tags,
      j.technologies, j.levels, j.work_mode, j.salary_min, j.salary_max, j.salary_currency, j.salary_eur, j.published_at
    ) is not distinct from (
      b.title, b.company, b.location, b.countries, b.provinces, b.match_key, b.url, b.description, b.tags,
      b.technologies, b.levels, b.work_mode, b.salary_min, b.salary_max, b.salary_currency, b.salary_eur, b.published_at
    );

  -- The rest are new or changed. first_seen_at is left out, so an update keeps the first sighting.
  insert into public.jobs (
    source, external_id, title, company, location, countries, provinces, match_key, url, description, tags,
    technologies, levels, work_mode, salary_min, salary_max, salary_currency, salary_eur, published_at, last_seen_at
  )
  select
    b.source, b.external_id, b.title, b.company, b.location, b.countries, b.provinces, b.match_key, b.url, b.description, b.tags,
    b.technologies, b.levels, b.work_mode, b.salary_min, b.salary_max, b.salary_currency, b.salary_eur, b.published_at, seen_at
  from jsonb_populate_recordset(null::public.jobs, batch) b
  where not exists (
    select 1 from public.jobs j
    where j.source = b.source and j.external_id = b.external_id and j.last_seen_at = seen_at
  )
  on conflict (source, external_id) do update set
    title = excluded.title,
    company = excluded.company,
    location = excluded.location,
    countries = excluded.countries,
    provinces = excluded.provinces,
    match_key = excluded.match_key,
    url = excluded.url,
    description = excluded.description,
    tags = excluded.tags,
    technologies = excluded.technologies,
    levels = excluded.levels,
    work_mode = excluded.work_mode,
    salary_min = excluded.salary_min,
    salary_max = excluded.salary_max,
    salary_currency = excluded.salary_currency,
    salary_eur = excluded.salary_eur,
    published_at = excluded.published_at,
    last_seen_at = excluded.last_seen_at;
$$;

-- Supabase's default privileges grant every new function to anon and authenticated by name.
revoke execute on function public.save_jobs(jsonb, timestamptz) from public, anon, authenticated;
grant execute on function public.save_jobs(jsonb, timestamptz) to service_role;

-- PostgREST reads the functions and their settings with its schema cache.
notify pgrst, 'reload schema';
