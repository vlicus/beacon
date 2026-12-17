# Beacon

Remote tech jobs you can apply to from Spain, with filters that live in the URL.

**Live:** [beacon-radar-ai.vercel.app](https://beacon-radar-ai.vercel.app), in English and Spanish.

Beacon lists tech jobs from [Himalayas](https://himalayas.app) that are open to applicants in Spain, worldwide-remote ones included. You filter by technology, seniority, posting date and minimum salary. Every filter is part of the URL, so a search can be bookmarked, shared, or written by someone else.

That last part is what the **Use Beacon with your AI** page (`/ai`) is for. It gives you a text to paste into your own AI chat (Claude, ChatGPT, Gemini…) along with your CV, and the AI answers with a Beacon link that has your filters set. Beacon itself never calls an AI and never sees your CV.

## Source and attribution

Every job comes from the Himalayas public API (`/jobs/api/search?country=ES`), limited to its Developer, Data Science and Hardware Engineer categories plus jobs with no category. Beacon follows its terms:

- **Apply** opens the job's `applicationLink` unchanged. It points to the job on himalayas.app, so it is also the visible "via Himalayas" attribution.
- There is no `JobPosting` structured data, and jobs are not passed on to other aggregators.
- Jobs are never sent to an AI.
- Closed and expired jobs go away: each run walks the whole feed, and a job not seen for two days is deleted. A run in which the source fails deletes nothing, so a broken feed cannot empty the list.
- The scraper stays within the free key's limits: about one request a second, and fewer than 800 requests a day against a limit of 10,000.

## How it works

```
Supabase pg_cron, 06:23 and 18:23 UTC ──▶ GitHub Actions
  pnpm ingest ──▶ Himalayas API (country=ES, ~380 pages)
      │  finds technologies, maps seniority to a level, converts salaries to EUR
      ▼
Supabase Postgres: jobs, scraper_logs        written with the secret key, by the scraper only
      ▲
      │  read-only through RLS (publishable key)
/api/jobs, /api/sources                      Next.js Route Handlers, cached by the CDN for 5 minutes
      ▲
      │  the same filters always give the same query string
Browser: /?tech=react,typescript&level=SENIOR      filter form and an infinite job list
```

The AI page sits beside it:

```
/ai ──copy the text──▶ your AI chat, with your CV ──▶ /?tech=…&level=…&salary=… ──▶ Beacon
```

- **Technologies** are found without AI, by matching the title and description against a fixed dictionary ([`src/lib/technologies.ts`](src/lib/technologies.ts)). Himalayas tags are categories, not technologies.
- **Level** comes from the Himalayas seniority: Entry-level is `JUNIOR`, Mid-level `MID`, Senior `SENIOR`, and Manager, Director or Executive `LEAD`.
- **Salary** is shown in its own currency. A yearly figure in EUR, at fixed rates, is used only by the minimum-salary filter.
- **Search** (`q`) is Postgres full-text search over the title, company and description. When it finds nothing, Beacon suggests a spelling correction built from the words in the jobs (`pg_trgm`), but only if the corrected search finds jobs. Each ingest refreshes that word list.
- **The first page of jobs** is rendered on the server, so it is in the HTML that people and search engines get. The next pages come from `/api/jobs` as you scroll.
- **Search engines** get the Spanish page, a sitemap, `robots.txt`, canonical URLs and link previews. A filtered URL names `/` as its canonical page.

### URL parameters

| Parameter | Values | Example |
|---|---|---|
| `q` | Free text, up to 100 characters | `q=platform` |
| `tech` | Ids from the technology dictionary | `tech=react,typescript` |
| `level` | `JUNIOR`, `MID`, `SENIOR`, `LEAD` | `level=SENIOR,LEAD` |
| `since` | `DAY`, `WEEK`, `MONTH` | `since=WEEK` |
| `salary` | Minimum yearly salary in EUR | `salary=50000` |
| `source` | A source id; today only `himalayas` | `source=himalayas` |

Lists are comma-separated, or repeat the key (`tech=react&tech=typescript`), and values ignore case. Unknown parameters and values are dropped rather than rejected, so a link written by hand or by an AI still shows jobs. ChatGPT, for example, adds `utm_source=chatgpt.com` to the links it gives: Beacon ignores it, and it leaves the URL as soon as you change a filter.

## Run it locally

You need Node.js 26 (the version CI and Vercel use), pnpm, a Supabase project and a free Himalayas API key.

1. Install the dependencies:

   ```sh
   pnpm install
   ```

2. Create the tables: run the SQL files in [`supabase/migrations/`](supabase/migrations/) in order, from the Supabase SQL editor or with the Supabase CLI (`supabase link`, then `supabase db push`).

3. Copy [`.env.example`](.env.example) to `.env` and fill it in:

   | Variable | Used by | In production |
   |---|---|---|
   | `SUPABASE_URL` | The web app and the scraper | Vercel and GitHub Actions secrets |
   | `SUPABASE_PUBLISHABLE_KEY` | The web app, read-only through RLS | Vercel |
   | `SUPABASE_SECRET_KEY` | The scraper only; it bypasses RLS | GitHub Actions secrets, never Vercel |
   | `HIMALAYAS_SECRET_KEY` | The scraper only | GitHub Actions secrets |

4. Load the jobs. A full pass takes about 7 minutes:

   ```sh
   pnpm ingest
   ```

5. Start the app and open http://localhost:3000. URLs carry no language: the app shows your browser's language, or Spanish if it is neither, until you pick one in the header, which a cookie remembers:

   ```sh
   pnpm dev
   ```

## Tests

```sh
pnpm test                # unit tests (node:test through tsx), no network or database needed
pnpm typecheck           # types (tsc --noEmit)
pnpm lint
```

The tests cover the technology dictionary, salary normalisation, the Himalayas adapter, the job query, the URL filters, the job card's formatting, the language redirect, the `Render` component and the AI prompt.

## Deployment

- **Vercel** deploys `main` through its Git integration.
- **Supabase**'s GitHub integration applies new files in `supabase/migrations/` on every push to `main`.
- **GitHub Actions** runs the ingest ([`.github/workflows/ingest.yml`](.github/workflows/ingest.yml)). Supabase pg_cron starts it twice a day through GitHub's API, with a token kept in Supabase Vault as `github_dispatch_token`. It can also be started by hand.

## Stack

Next.js 16 (App Router, Cache Components), React 19, next-intl, next-themes, TanStack Query, ofetch, Tailwind CSS 4 with shadcn/ui on Base UI, Zod, Supabase (Postgres, pg_trgm, pg_cron), GitHub Actions, Vercel and Vercel Analytics.

## License

[MIT](LICENSE).
