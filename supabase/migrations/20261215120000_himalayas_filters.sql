-- Himalayas replaces Remotive and Arbeitnow, and jobs gain the columns behind the technology, level,
-- date and salary filters. Idempotent, like the initial migration.

delete from public.jobs where source in ('remotive', 'arbeitnow');
delete from public.scraper_logs where source in ('remotive', 'arbeitnow');

alter table public.jobs
  drop column if exists remote,
  drop column if exists salary,
  -- Ids from src/lib/technologies.ts, found in the title and description at ingest.
  add column if not exists technologies text[] not null default '{}',
  -- JUNIOR | MID | SENIOR | LEAD; empty when the source gives no level.
  add column if not exists levels text[] not null default '{}',
  add column if not exists work_mode text not null default 'UNKNOWN'
    constraint jobs_work_mode_check check (work_mode in ('REMOTE', 'HYBRID', 'ONSITE', 'UNKNOWN')),
  -- Yearly amounts in the job's own currency; salary_eur (top of the range) is only for filtering.
  add column if not exists salary_min integer,
  add column if not exists salary_max integer,
  add column if not exists salary_currency text,
  add column if not exists salary_eur integer;

create index if not exists jobs_technologies_idx on public.jobs using gin (technologies);
create index if not exists jobs_levels_idx on public.jobs using gin (levels);

-- What /api/jobs calls. security invoker: anon's read policy applies. Jobs matching the most technologies
-- come first, then the newest; id breaks ties so offset pages never repeat a job. With tech_ids, a job
-- needs at least one of them.
create or replace function public.search_jobs(
  query text default '',
  tech_ids text[] default '{}',
  level_ids text[] default '{}',
  published_since timestamptz default null,
  min_salary_eur integer default null,
  source_id text default null,
  page_offset integer default 0,
  page_limit integer default 21
) returns setof public.jobs
language sql stable security invoker set search_path = ''
as $$
  select j.* from public.jobs j
  where (query = '' or j.search @@ websearch_to_tsquery('english', query))
    and (cardinality(tech_ids) = 0 or j.technologies && tech_ids)
    and (cardinality(level_ids) = 0 or j.levels && level_ids)
    and (published_since is null or j.published_at >= published_since)
    and (min_salary_eur is null or j.salary_eur >= min_salary_eur)
    and (source_id is null or j.source = source_id)
  order by cardinality(array(select unnest(j.technologies) intersect select unnest(tech_ids))) desc,
    j.published_at desc, j.id desc
  offset page_offset limit page_limit;
$$;

grant execute on function public.search_jobs(text, text[], text[], timestamptz, integer, text, integer, integer)
  to anon, authenticated;
