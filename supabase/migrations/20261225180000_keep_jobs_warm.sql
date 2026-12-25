-- After a quiet while the first search went over anon's statement timeout (7 times on the production home page,
-- 2026-12-23 to 25), and the next ones took 0.2 s. In the plan of a slow one, the first scan of jobs took 2.45 s and
-- a second scan of the same 2,876 pages 16 ms, both without a disk read by Postgres: most likely the small
-- instance had swapped its idle memory out. Timed on 2026-12-25: after 15 to 60 idle minutes the first search took
-- 1.7 to 2.0 s (3 of 3), after 5 minutes 0.4 s (2 of 3; the slow one was 15 minutes after an ingest). So the search
-- runs every 5 minutes: fewer slow first searches, not none.
-- Idempotent, like the other migrations: cron.schedule replaces a job of the same name.

-- A null page_limit reads every job, as /api/jobs/count does.
select cron.schedule('keep-jobs-warm', '*/5 * * * *', $$select count(*) from public.search_jobs(page_limit => null)$$);

-- pg_cron logs every run and never deletes the log: 288 rows a day from the job above.
select cron.schedule(
  'purge-cron-log',
  '47 3 * * *',
  $$delete from cron.job_run_details where start_time < now() - interval '7 days'$$
);
