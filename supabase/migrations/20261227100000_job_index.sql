-- With 15 searches at once, search_jobs went over its 8 s (load test of 2026-12-26: 13 of 120 requests failed, others
-- took 12 s). Each search read the whole jobs table, some 2,900 pages, and worked out again which jobs are repeated.
-- job_index holds only what the filters read, with the repeats already settled for each country, and the ingest
-- refreshes it. A search now reads that small table, and from jobs only the rows it shows. Same results as before.
-- Idempotent, like the other migrations.

create table if not exists public.job_index (
  id uuid primary key references public.jobs (id) on delete cascade,
  source text not null,
  -- The countries whose list shows the job: open to it, remote outside Spain, and the first of its repeats there.
  shown_in text[] not null,
  provinces text[] not null,
  technologies text[] not null,
  levels text[] not null,
  work_mode text not null,
  salary_eur integer,
  published_at timestamptz not null
);

-- Read by anyone, like jobs; only the ingest writes.
alter table public.job_index enable row level security;
drop policy if exists "The job index is readable by everyone" on public.job_index;
create policy "The job index is readable by everyone"
  on public.job_index for select to anon, authenticated using (true);
revoke all on public.job_index from anon, authenticated;
grant select on public.job_index to anon, authenticated;
grant select, insert, update, delete on public.job_index to service_role;

-- The ingest calls it at the end. Until then a new job is not listed. It writes only the rows that changed.
-- The countries are Spain and LATIN_AMERICA (src/lib/countries.ts): a new one there needs a new version of this function.
-- A job is open to a country when it names it or names none (worldwide). Of the rows with the same match_key open to a
-- country the first shows: a company's own board before Himalayas, then the oldest, then id.
create or replace function public.refresh_job_index() returns void
language sql security invoker set search_path = ''
set statement_timeout = '60s'
as $$
  with open_to as (
    select j.id, c.code, row_number() over (
      -- A row with no match_key repeats no other.
      partition by c.code, coalesce(j.match_key, j.id::text)
      order by (j.source = 'himalayas'), j.first_seen_at, j.id
    ) as place
    from public.jobs j
    cross join unnest(array[
      'ES', 'AR', 'BO', 'CL', 'CO', 'CR', 'CU', 'DO', 'EC', 'SV', 'GT', 'HN', 'MX', 'NI', 'PA', 'PY', 'PE', 'UY', 'VE'
    ]) as c(code)
    where (cardinality(j.countries) = 0 or c.code = any(j.countries))
      and (c.code = 'ES' or j.work_mode = 'REMOTE')
  ), shown as (
    select id, array_agg(code order by code) as shown_in from open_to where place = 1 group by id
  ), gone as (
    delete from public.job_index i where not exists (select 1 from shown s where s.id = i.id)
  )
  insert into public.job_index as i (id, source, shown_in, provinces, technologies, levels, work_mode, salary_eur, published_at)
  select j.id, j.source, s.shown_in, j.provinces, j.technologies, j.levels, j.work_mode, j.salary_eur, j.published_at
  from shown s join public.jobs j on j.id = s.id
  on conflict (id) do update set
    source = excluded.source,
    shown_in = excluded.shown_in,
    provinces = excluded.provinces,
    technologies = excluded.technologies,
    levels = excluded.levels,
    work_mode = excluded.work_mode,
    salary_eur = excluded.salary_eur,
    published_at = excluded.published_at
  where (i.source, i.shown_in, i.provinces, i.technologies, i.levels, i.work_mode, i.salary_eur, i.published_at)
    is distinct from (
      excluded.source, excluded.shown_in, excluded.provinces, excluded.technologies, excluded.levels, excluded.work_mode,
      excluded.salary_eur, excluded.published_at
    );
$$;

revoke execute on function public.refresh_job_index() from public, anon, authenticated;
grant execute on function public.refresh_job_index() to service_role;

-- The jobs whose text matches, always through jobs_search_idx. Left to choose, the planner reads every row for a common
-- word, which unpacks the text of every job: 38,000 pages instead of 1,100, and 118 ms instead of 5, with 10,000 test jobs.
create or replace function public.text_matches(query text) returns table (id uuid)
language sql stable security invoker set search_path = ''
set enable_seqscan = off
as $$
  select j.id from public.jobs j where j.search @@ websearch_to_tsquery('english', query);
$$;

-- The ids the filters match, in the list's order. search_jobs and count_jobs share it, so the two always agree. Jobs
-- matching the most technologies come first, then, in Spain with province_ids, the jobs in those provinces, then the
-- newest; id breaks ties so offset pages never repeat a job. With tech_ids, a job needs at least one of them. In Spain a
-- province also shows the remote jobs, which are open to every province, and UNKNOWN is in no mode, so picking a mode
-- hides the jobs that do not say theirs. Outside Spain every job shown is remote, so mode_ids and province_ids are ignored.
create or replace function public.match_jobs(
  query text,
  tech_ids text[],
  level_ids text[],
  published_since timestamptz,
  min_salary_eur integer,
  source_id text,
  mode_ids text[],
  province_ids text[],
  country_code text,
  page_offset integer,
  page_limit integer
) returns table (id uuid, place bigint)
language sql stable security invoker set search_path = ''
-- A page of the list: the planner then reads those jobs by id.
rows 21
as $$
  select m.id, row_number() over () from (
    select i.id from public.job_index i
    where country_code = any(i.shown_in)
      and (query = '' or i.id in (select t.id from public.text_matches(query) t))
      and (cardinality(tech_ids) = 0 or i.technologies && tech_ids)
      and (cardinality(level_ids) = 0 or i.levels && level_ids)
      and (published_since is null or i.published_at >= published_since)
      and (min_salary_eur is null or i.salary_eur >= min_salary_eur)
      and (source_id is null or i.source = source_id)
      and (country_code <> 'ES' or cardinality(mode_ids) = 0 or i.work_mode = any(mode_ids))
      and (country_code <> 'ES' or cardinality(province_ids) = 0 or i.provinces && province_ids or i.work_mode = 'REMOTE')
    order by cardinality(array(select unnest(i.technologies) intersect select unnest(tech_ids))) desc,
      (country_code = 'ES' and i.provinces && province_ids) desc,
      i.published_at desc, i.id desc
    offset page_offset limit page_limit
  ) m;
$$;

-- What /api/jobs calls, with the arguments it already had.
create or replace function public.search_jobs(
  query text default '',
  tech_ids text[] default '{}',
  level_ids text[] default '{}',
  published_since timestamptz default null,
  min_salary_eur integer default null,
  source_id text default null,
  mode_ids text[] default '{}',
  province_ids text[] default '{}',
  country_code text default 'ES',
  page_offset integer default 0,
  page_limit integer default 21
) returns setof public.jobs
language sql stable security invoker set search_path = ''
set statement_timeout = '8s'
as $$
  select j.*
  from public.match_jobs(
    query, tech_ids, level_ids, published_since, min_salary_eur, source_id, mode_ids, province_ids, country_code,
    page_offset, page_limit
  ) m
  join public.jobs j on j.id = m.id
  order by m.place;
$$;

-- What /api/jobs/count calls: the same filters, without reading the jobs.
create or replace function public.count_jobs(
  query text default '',
  tech_ids text[] default '{}',
  level_ids text[] default '{}',
  published_since timestamptz default null,
  min_salary_eur integer default null,
  source_id text default null,
  mode_ids text[] default '{}',
  province_ids text[] default '{}',
  country_code text default 'ES'
) returns integer
language sql stable security invoker set search_path = ''
set statement_timeout = '8s'
as $$
  select count(*)::integer
  from public.match_jobs(
    query, tech_ids, level_ids, published_since, min_salary_eur, source_id, mode_ids, province_ids, country_code, 0, null
  );
$$;

grant execute on function public.text_matches(text) to anon, authenticated;
grant execute on function public.match_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], text, integer, integer)
  to anon, authenticated;
grant execute on function public.count_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], text)
  to anon, authenticated;

-- Filled now, so the search has its jobs before the next ingest.
select public.refresh_job_index();
analyze public.job_index;

-- PostgREST reads the functions and their settings with its schema cache.
notify pgrst, 'reload schema';
