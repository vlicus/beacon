-- The `duplicate` mark goes. Since 20261222120000_search_country.sql search_jobs hides the same job seen twice
-- country by country, and nothing reads the column; the ingest stops calling mark_duplicates() in the same push.
-- search_jobs returns setof public.jobs through select j.*, which follows the table's columns, so it keeps working
-- without this one. Idempotent, like the other migrations.

drop function if exists public.mark_duplicates();

alter table public.jobs drop column if exists duplicate;

-- PostgREST reads the tables' columns and the functions with its schema cache.
notify pgrst, 'reload schema';
