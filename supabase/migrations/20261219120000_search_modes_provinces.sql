-- Company job boards (ATS), phase D. search_jobs gains the work mode and province filters and leaves out the
-- rows mark_duplicates() marked, so the list never shows a job twice. It is published before the code that
-- sends the new filters: both default to '{}', so the call that code makes today still works. Idempotent,
-- like the other migrations.

-- The signature changes, so the old function goes first: create or replace would add an overload instead.
drop function if exists public.search_jobs(text, text[], text[], timestamptz, integer, text, integer, integer);

-- What /api/jobs calls. security invoker: anon's read policy applies. Jobs matching the most technologies
-- come first, then the newest; id breaks ties so offset pages never repeat a job. With tech_ids, a job
-- needs at least one of them. A province also shows the remote jobs, which are open to every province;
-- UNKNOWN is in no mode, so picking a mode hides the jobs that do not say theirs.
create or replace function public.search_jobs(
  query text default '',
  tech_ids text[] default '{}',
  level_ids text[] default '{}',
  published_since timestamptz default null,
  min_salary_eur integer default null,
  source_id text default null,
  mode_ids text[] default '{}',
  province_ids text[] default '{}',
  page_offset integer default 0,
  page_limit integer default 21
) returns setof public.jobs
language sql stable security invoker set search_path = ''
as $$
  select j.* from public.jobs j
  where not j.duplicate
    and (query = '' or j.search @@ websearch_to_tsquery('english', query))
    and (cardinality(tech_ids) = 0 or j.technologies && tech_ids)
    and (cardinality(level_ids) = 0 or j.levels && level_ids)
    and (published_since is null or j.published_at >= published_since)
    and (min_salary_eur is null or j.salary_eur >= min_salary_eur)
    and (source_id is null or j.source = source_id)
    and (cardinality(mode_ids) = 0 or j.work_mode = any(mode_ids))
    and (cardinality(province_ids) = 0 or j.provinces && province_ids or j.work_mode = 'REMOTE')
  order by cardinality(array(select unnest(j.technologies) intersect select unnest(tech_ids))) desc,
    j.published_at desc, j.id desc
  offset page_offset limit page_limit;
$$;

grant execute on function public.search_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], integer, integer)
  to anon, authenticated;
