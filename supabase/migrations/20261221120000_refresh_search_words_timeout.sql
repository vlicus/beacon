-- refresh_search_words reads every word of every job. With the company boards (phase C) the jobs' text went
-- from about 14 MB to 26 MB, and the refresh from about 2 s to 7-9 s: past the 8 s the API gives a request,
-- so the ingest of 2026-12-21 ended red with the word list stale. A timeout set on the function holds only
-- for its own call (PostgREST hoists it into that request's transaction); every other request keeps 8 s.
-- Only the ingest can run it (service_role), twice a day. Idempotent, like the other migrations.

alter function public.refresh_search_words() set statement_timeout = '60s';

-- PostgREST reads a function's settings with its schema cache.
notify pgrst, 'reload schema';
