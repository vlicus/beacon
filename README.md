# Beacon

Tech jobs you can apply to from Spain and Latin America, remote everywhere and also hybrid and on-site in Spain, with filters that live in the URL.

**Live:** [beacon-radar-ai.vercel.app](https://beacon-radar-ai.vercel.app), in Spanish, English and Catalan.

Beacon lists tech jobs open to applicants in Spain and Latin America from two kinds of source: [Himalayas](https://himalayas.app), and the job boards of hundreds of companies on eight hiring systems (Ashby, Greenhouse, SmartRecruiters, Teamtailor, Workable, Recruitee, Lever and BambooHR). You filter by country, technology, work mode, province, seniority, posting date and minimum salary; outside Spain every job is remote. Every filter is part of the URL, so a search can be bookmarked, shared, or written by someone else.

That last part is what the **Use Beacon with your AI** page (`/ai`) is for. It gives you a text to paste into your own AI chat (Claude, ChatGPT, Gemini…) along with your CV, and the AI answers with a Beacon link that has your filters set. Beacon itself never calls an AI and never sees your CV.

## Tracking your applications

The jobs you open move from the list to the tracking page (`/seguimiento`), where you say whether you applied. The ones you applied to go to `/aplicadas`, and the ones you put aside to `/archivadas`. In English these pages are `/tracking`, `/applied` and `/archived`, and in Catalan `/seguiment`, `/aplicades` and `/arxivades`: every page's URL is in the reader's language. All of it stays in your browser: there is no account, and Beacon never receives it. The [Privacy page](https://beacon-radar-ai.vercel.app/privacidad) (`/privacidad`) says what is kept and how to delete it.

A short tour explains all this on the home page. New readers are offered it once, and the footer's Tour link (`/?tour=1`) starts it again.

Optional accounts, to have the tracking on every device, are written but turned off (`NEXT_PUBLIC_ACCOUNTS`). Their table is in [`supabase/pending/`](supabase/pending/), outside the migrations that a push applies. With them on, the browser still never talks to Supabase: sign-in goes through Beacon's own routes, which answer 404 while they are off, and the session is in `HttpOnly` cookies encrypted with AES-256-GCM.

## Sources and attribution

The [Sources page](https://beacon-radar-ai.vercel.app/fuentes) (`/fuentes`) tells visitors where the jobs come from, shows when each source last updated, and explains how a company can have its jobs taken down.

### Himalayas

Jobs come from the Himalayas public API: one search for Spain (`/jobs/api/search?country=ES`), which also brings the jobs open worldwide, then one for each of the 18 Latin American countries without them (`country=MX&exclude_worldwide=true`). They are limited to its Developer, Data Science and Hardware Engineer categories plus jobs with no category. Beacon follows its terms:

- **Apply** opens the job's `applicationLink` unchanged. It points to the job on himalayas.app, so it is also the visible "via Himalayas" attribution.
- There is no `JobPosting` structured data, and jobs are not passed on to other aggregators.
- Jobs are never sent to an AI.
- The scraper stays within the free key's limits: about one request a second, and about 5,500 requests a day (two runs of about 2,750) against a limit of 10,000.

### Company job boards

Companies publish their jobs through hiring systems (ATS) with public job board APIs that need no key. Beacon reads the boards of eight of them:

- **Which companies:** the [StoreSignal ATS job boards directory](https://github.com/storesignalhq/ats-job-boards), licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Beacon filters it: every Monday it goes through the whole list and keeps, in the `boards` table, the companies with tech jobs open to Spain. The ingest reads only those (about 600).
- **Terms:** each system's terms of use were read before Beacon started reading it, in December 2026, and none sets a request limit. If a system asks Beacon to stop, it stops.
- **Politeness:** at most one request a second to each system, honouring `Retry-After`. Requests identify themselves as `Beacon (+https://beacon-radar-ai.vercel.app/fuentes)`.
- **What is kept:** the title, company, description, places, work mode, salary when the system gives one, and the link to the job, unchanged. Recruiters' contact fields are never stored, and Ashby jobs marked as unlisted (`isListed: false`) are skipped.
- **Each job** names its company and links to the original with "via {system}". No logos.
- **Taking jobs down:** a company that writes to `samu.cobas.beacon@gmail.com` gets its jobs removed (`boards.excluded`) or shown as an excerpt of about 500 characters (`boards.excerpt_only`).
- Aggregators that repost other companies' jobs (Jobgether) are excluded.

### Every source

- Closed and expired jobs go away: each run reads every job of each source, and a job not seen for two days is deleted. Only a source whose run went well cleans up, so a broken feed cannot empty the list. A hiring system fails its run when more than 20 % of its boards fail, or when none of them gives a job.
- The same job is shown once. A job on two boards of the same company, on a company board and on Himalayas, or posted once per country, shares a key built from the company and the normalised title; the search shows one per key among the jobs open to the reader's country, the company's own board first.

## How it works

```
Supabase pg_cron, Mondays 01:00 UTC ──▶ GitHub Actions
  pnpm discover ──▶ StoreSignal's list (CSV) ──▶ every company on the 8 systems, at most 1 request/s per system
      │  counts each company's jobs that are tech and open to Spain; stops starting companies after 4 hours
      ▼
Supabase Postgres: boards                    the companies with such jobs; excluded and excerpt_only set by hand

Supabase pg_cron, 06:23 and 18:23 UTC ──▶ GitHub Actions
  pnpm ingest ──▶ Himalayas API + the boards in `boards`, every source at once, each at its own pace
      │  finds technologies, work mode, provinces and level, converts salaries to EUR
      ▼
Supabase Postgres: jobs, scraper_logs        then per-source cleanup, refresh_job_index(), refresh_search_words()
      ▲
      │  read-only through RLS (publishable key)
/api/jobs, /api/sources                      Next.js Route Handlers, cached by the CDN for 5 minutes
      ▲
      │  the same filters always give the same query string
Browser: /?tech=react&mode=hybrid&province=madrid      filter form and an infinite job list
```

The AI page sits beside it:

```
/ai ──copy the text──▶ your AI chat, with your CV ──▶ /?tech=…&level=…&mode=…&province=… ──▶ Beacon
```

- **Technologies** are found without AI, by matching the title and description against a fixed dictionary ([`src/lib/technologies.ts`](src/lib/technologies.ts)). Himalayas tags are categories, not technologies.
- **Which board jobs count** comes from rules in [`scraper/ats/rules.ts`](scraper/ats/rules.ts), without AI: a tech title, and a place in Spain or a remote job open to Spain, Europe or the world. Jobs only for Latin America or Brazil are left out for now.
- **Work mode** is `REMOTE`, `HYBRID`, `ONSITE` or `UNKNOWN`: first what the system says, then the title and places, then the description. When nothing says it, it stays `UNKNOWN` rather than guess, and the job card says so.
- **Province** comes from the job's places: city names in Spanish, English and the co-official languages, and postal codes, whose first two digits are the province's INE code ([`src/lib/provinces.ts`](src/lib/provinces.ts)).
- **Level** comes from the Himalayas seniority (Entry-level is `JUNIOR`, Mid-level `MID`, Senior `SENIOR`, and Manager, Director or Executive `LEAD`), and for board jobs from the words in the title.
- **Salary** is shown in its own currency. A yearly figure in EUR, at fixed rates, is used only by the minimum-salary filter.
- **Search** (`q`) is Postgres full-text search over the title, company and description. When it finds nothing, Beacon suggests a spelling correction built from the words in the jobs (`pg_trgm`), but only if the corrected search finds jobs. Each ingest refreshes that word list.
- **The first page of jobs** is rendered on the server, so it is in the HTML that people and search engines get. The next pages come from `/api/jobs` as you scroll.
- **Search engines** get the Spanish page, a sitemap, `robots.txt`, canonical URLs and link previews. A filtered URL names `/` as its canonical page.

### URL parameters

| Parameter  | Values                                                                                                            | Example                 |
| ---------- | ----------------------------------------------------------------------------------------------------------------- | ----------------------- |
| `q`        | Free text, up to 100 characters                                                                                   | `q=platform`            |
| `tech`     | Ids from the technology dictionary                                                                                | `tech=react,typescript` |
| `level`    | `JUNIOR`, `MID`, `SENIOR`, `LEAD`                                                                                 | `level=SENIOR,LEAD`     |
| `mode`     | `REMOTE`, `HYBRID`, `ONSITE`. Jobs that don't state their work mode are left out once you pick one                | `mode=hybrid,onsite`    |
| `province` | Province ids from [`src/lib/provinces.ts`](src/lib/provinces.ts). Remote jobs show too, after the province's own  | `province=madrid`       |
| `since`    | `DAY`, `WEEK`, `MONTH`                                                                                            | `since=WEEK`            |
| `salary`   | Minimum yearly salary in EUR                                                                                      | `salary=50000`          |
| `source`   | `himalayas`, `ashby`, `greenhouse`, `smartrecruiters`, `teamtailor`, `workable`, `recruitee`, `lever`, `bamboohr` | `source=greenhouse`     |

Lists are comma-separated, or repeat the key (`tech=react&tech=typescript`), and values ignore case. Unknown parameters and values are dropped rather than rejected, so a link written by hand or by an AI still shows jobs. ChatGPT, for example, adds `utm_source=chatgpt.com` to the links it gives: Beacon ignores it, and it leaves the URL as soon as you change a filter.

## Run it locally

You need Node.js 26 (the version CI and Vercel use), pnpm, a Supabase project and a free Himalayas API key.

1. Install the dependencies:

   ```sh
   pnpm install
   ```

2. Create the tables: run the SQL files in [`supabase/migrations/`](supabase/migrations/) in order, from the Supabase SQL editor or with the Supabase CLI (`supabase link`, then `supabase db push`).

3. Copy [`.env.example`](.env.example) to `.env` and fill it in:

   | Variable                   | Used by                            | In production                        |
   | -------------------------- | ---------------------------------- | ------------------------------------ |
   | `SUPABASE_URL`             | The web app and the scraper        | Vercel and GitHub Actions secrets    |
   | `SUPABASE_PUBLISHABLE_KEY` | The web app, read-only through RLS | Vercel                               |
   | `SESSION_SECRET`           | The web app, only with accounts on | Not set while accounts are off       |
   | `PANEL_PASSWORD`           | The web app, optional              | Vercel                               |
   | `ANALYTICS_TOKEN`          | The web app, optional              | Vercel                               |
   | `SUPABASE_SECRET_KEY`      | The scraper only; it bypasses RLS  | GitHub Actions secrets, never Vercel |
   | `HIMALAYAS_SECRET_KEY`     | The scraper only                   | GitHub Actions secrets               |

   `PANEL_PASSWORD` and `ANALYTICS_TOKEN` turn on `/panel`, the owner's private page of visits, read from Vercel Web Analytics. The project it reads is in `src/lib/server/analytics.ts`. A link with `?ref=<name>` is counted apart there.

   Leave `NEXT_PUBLIC_ACCOUNTS` empty. Turning the accounts on also needs `supabase/pending/tracked_jobs.sql` applied and the Google provider in Supabase (Authentication) with your own OAuth client, and `http://localhost:3000/**` among the redirect URLs.

4. Find the company boards. A full pass reads about 25,000 boards and stops starting new ones after 4 hours; `--ats` and `--limit` make a short one, and `--dry-run` writes nothing:

   ```sh
   pnpm discover --ats=greenhouse,lever --limit=200
   ```

5. Load the jobs. Himalayas takes just over an hour, and the company boards run alongside, up to 20 minutes per system; `--dry-run=jobs.jsonl` writes nothing to the database and saves the jobs to a file to read by hand:

   ```sh
   pnpm ingest
   ```

   To try a fix in minutes, `--quick=<source>` reads and saves only one source, and of Himalayas only Spain. It deletes no jobs and leaves no log. The workflow offers the same choice when it is started by hand.

6. Start the app and open http://localhost:3000. URLs carry no language: the app is in Spanish until you pick another language in the header, which a cookie remembers:

   ```sh
   pnpm dev
   ```

## Tests

```sh
pnpm test                # unit tests (node:test through tsx), no network or database needed
pnpm typecheck           # types (tsc --noEmit)
pnpm lint
```

The tests cover the technology dictionary, salary normalisation, the Himalayas adapter, the readers of the eight hiring systems (with saved responses), the rules for tech titles, work mode, places and level, the weekly discovery, the ingest runner, the job query, the URL filters, the job card's formatting, the language redirect, the session's encryption and limits, the tracking routes, the footer, the tour's steps and offer, the `Render` component and the AI prompt.

## Deployment

- **Vercel** deploys `main` through its Git integration.
- **Supabase**'s GitHub integration applies new files in `supabase/migrations/` on every push to `main`.
- **GitHub Actions** runs the ingest ([`.github/workflows/ingest.yml`](.github/workflows/ingest.yml)) and the weekly discovery ([`.github/workflows/discover.yml`](.github/workflows/discover.yml)). Supabase pg_cron starts them through GitHub's API, with a token kept in Supabase Vault as `github_dispatch_token`: the ingest at 06:23 and 18:23 UTC, the discovery on Mondays at 01:00 UTC. Both can also be started by hand.

## Stack

Next.js 16 (App Router, Cache Components), React 19, next-intl, next-themes, TanStack Query, ofetch, Tailwind CSS 4 with shadcn/ui on Base UI, Zod, Supabase (Postgres, pg_trgm, pg_cron), GitHub Actions, Vercel and Vercel Analytics.

## License

[MIT](LICENSE). The list of company job boards is StoreSignal's, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
