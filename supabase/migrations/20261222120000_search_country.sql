-- Latin America. search_jobs gains country_code: the list shows the jobs open to that country, and outside Spain
-- only the remote ones. It is published before the code that sends country_code: it defaults to 'ES', so the call
-- that code makes today still works, and in Spain every row passes the country rule as it does today.
--
-- The same job seen twice (on a company board and on Himalayas, or once per country on Himalayas) is now hidden per
-- country instead of by the `duplicate` mark: of the rows with the same match_key that are open to the country, the
-- first one shows, in mark_duplicates()'s order (a company's own board before Himalayas, then the oldest, then id).
-- In Spain that is the row the mark keeps today; a company that posts a job once per country shows each country its
-- own copy. mark_duplicates() and the column stay until the code that calls it is gone. Idempotent, like the other
-- migrations.

-- The signature changes, so the old function goes first: create or replace would add an overload instead.
drop function if exists public.search_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], integer, integer);

-- What /api/jobs calls. security invoker: anon's read policy applies. A job is open to a country when it names it
-- or names none (worldwide). Jobs matching the most technologies come first, then, in Spain with province_ids, the
-- jobs in those provinces, then the newest; id breaks ties so offset pages never repeat a job. With tech_ids, a job
-- needs at least one of them. In Spain a province also shows the remote jobs, which are open to every province,
-- and UNKNOWN is in no mode, so picking a mode hides the jobs that do not say theirs. Outside Spain every job shown
-- is remote, so mode_ids and province_ids are ignored.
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
as $$
  select j.* from public.jobs j
  where (cardinality(j.countries) = 0 or country_code = any(j.countries))
    and (country_code = 'ES' or j.work_mode = 'REMOTE')
    and not exists (
      select 1 from public.jobs o
      where o.match_key = j.match_key and o.id <> j.id
        and (cardinality(o.countries) = 0 or country_code = any(o.countries))
        and (country_code = 'ES' or o.work_mode = 'REMOTE')
        and ((o.source = 'himalayas'), o.first_seen_at, o.id) < ((j.source = 'himalayas'), j.first_seen_at, j.id)
    )
    and (query = '' or j.search @@ websearch_to_tsquery('english', query))
    and (cardinality(tech_ids) = 0 or j.technologies && tech_ids)
    and (cardinality(level_ids) = 0 or j.levels && level_ids)
    and (published_since is null or j.published_at >= published_since)
    and (min_salary_eur is null or j.salary_eur >= min_salary_eur)
    and (source_id is null or j.source = source_id)
    and (country_code <> 'ES' or cardinality(mode_ids) = 0 or j.work_mode = any(mode_ids))
    and (country_code <> 'ES' or cardinality(province_ids) = 0 or j.provinces && province_ids or j.work_mode = 'REMOTE')
  order by cardinality(array(select unnest(j.technologies) intersect select unnest(tech_ids))) desc,
    -- False for every row without province_ids, or outside Spain, so the order stays as it was.
    (country_code = 'ES' and j.provinces && province_ids) desc,
    j.published_at desc, j.id desc
  offset page_offset limit page_limit;
$$;

grant execute on function public.search_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], text, integer, integer)
  to anon, authenticated;
