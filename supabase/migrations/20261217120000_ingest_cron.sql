-- Starts the ingest workflow (.github/workflows/ingest.yml) at 06:23 and 18:23 UTC through GitHub's
-- workflow_dispatch API. GitHub's own schedule started those runs hours late or skipped them.
-- The token is a fine-grained one for vlicus/beacon with "Actions: Read and write", kept in Vault as
-- 'github_dispatch_token' and never in this file: the repository is public. Each call's answer stays in
-- net._http_response for 6 hours; a 2xx status means GitHub accepted it. Idempotent, like the other migrations:
-- cron.schedule replaces a job of the same name.

-- As the Supabase Cron and pg_net docs enable them.
create extension if not exists pg_cron with schema pg_catalog;
grant usage on schema cron to postgres;
grant all privileges on all tables in schema cron to postgres;
create extension if not exists pg_net with schema extensions;

select cron.schedule(
  'dispatch-ingest',
  '23 6,18 * * *',
  $$
  select net.http_post(
    url := 'https://api.github.com/repos/vlicus/beacon/actions/workflows/ingest.yml/dispatches',
    body := '{"ref": "main"}'::jsonb,
    headers := jsonb_build_object(
      'Accept', 'application/vnd.github+json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'github_dispatch_token'),
      'Content-Type', 'application/json',
      -- GitHub's API turns away requests without one.
      'User-Agent', 'beacon-ingest-cron',
      'X-GitHub-Api-Version', '2022-11-28'
    ),
    timeout_milliseconds := 10000
  );
  $$
);
