-- The free instance pushes the jobs out of memory every few minutes, even with keep-jobs-warm running: 19 of its
-- first 36 runs took 1.1 to 2.0 s instead of 0.2 s. Some searches went over the 3 s anon gets, and the home page
-- arrived without jobs. 8 s lets a slow one finish. As in refresh_search_words, a timeout set on the function
-- holds only for its own call. A migration that drops or replaces search_jobs has to set it again. Idempotent.

alter function public.search_jobs(text, text[], text[], timestamptz, integer, text, text[], text[], text, integer, integer)
  set statement_timeout = '8s';

-- PostgREST reads a function's settings with its schema cache.
notify pgrst, 'reload schema';
