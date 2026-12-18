---
name: autocommit
description: "Create git commits for this repository without interactive git flows. Use when the user asks to commit changes, auto-commit, generate a commit message or stage edited files. Covers what never goes in a commit here, what a push to main sets off, and when a push calls for a new version (package.json, tag and GitHub release)."
---

# Autocommit

Create a safe commit of the work the user asked for, without interactive git commands.

## Only when asked

Commit and push only when the user asks, and treat them as two separate requests: "commit" does not mean "push". A push to `main` is not a local change:

- **Vercel** deploys production (`beacon-radar-ai.vercel.app`).
- **Supabase**'s GitHub integration applies any new file in `supabase/migrations/` to the production database.

Before pushing, say both in your message if the push contains either.

## Versions

The version follows what users see: `version` in `package.json`, an annotated tag `vX.Y.Z` on `main` and a GitHub release. `git tag` lists the ones already out. Before every push to `main`, say in your message whether it calls for a new version, even when the answer is no:

- A change users can see (a feature, a filter, more jobs) bumps the minor while the version is 0.x; a visible fix bumps the patch. Internal work (scraper tables, workflows, refactors, tests) bumps nothing.
- Work that ships in several pushes takes its version with the last one; the plan or design says which.

When it does, propose the number and ask before going on. With the user's OK: bump `package.json` in the commit that ships the change, push, then add the annotated tag on that commit, push the tag and create the release with `gh release create`, its notes in English for visitors to the repository. A tag starts no workflow and Vercel does not deploy it, but the tag and the release are public.

## Workflow

1. `git status --short` and `git diff --stat`. Read the diff of every file you intend to stage.
2. Leave out what is not part of the request (see the next section). If unrelated changes are mixed in, ask whether to include them.
3. Run the checks: `pnpm test`, `pnpm typecheck` and `pnpm lint`. Add `pnpm build` when the commit closes a phase or touches routes, config or Suspense boundaries. Do not commit on a red check.
4. Stage the intended files by path (`git add <paths>`), never `git add -A`.
5. Write the message to a file and commit with `git commit -F <file>`. PowerShell 5.1 mangles `-m` with a here-string and `-F -`, so use a temp file outside the repo.
6. Report the short hash, the message and anything left uncommitted.

## Never in a commit

- `.env` or any other env file with values. Only `.env.example` is tracked.
- `notas/`. It is git-ignored and holds local notes, summaries and `PENDIENTES.md`.
- `.claude/settings.local.json`.
- New allow rules in `.claude/settings.json`. Approving a command with "don't ask again" often writes the rule there. Point it out, and offer to move general rules to `settings.local.json` and drop one-off ones.
  - If `git status` still flags `settings.json` afterwards, the difference is usually only LF against CRLF.
  - If `git hash-object .claude/settings.json` equals `git rev-parse HEAD:.claude/settings.json`, run `git checkout -- .claude/settings.json`.

`AGENTS.md` is rewritten by `next dev`. If it shows as changed, it goes in the commit, because that keeps the tree clean.

## Message

The history uses sentence case and the imperative, with no type prefix:

```
Add job ingestion from Remotive and Arbeitnow (phase 2)
Fail a source whose jobs are all invalid
```

- The subject names the behaviour that changed, in one logical change. A commit that closes a plan phase says so: `(phase 3)`.
- The body, wrapped at about 72 columns, says why, and any decision a reader of the diff would not guess.
- End with the attribution trailer the session gives (`Co-Authored-By: …`), using the model named there.

## Rules

- Never amend, rebase or force-push unless the user asks.
- Never revert or reformat the user's changes to make a commit cleaner.
- The warnings "LF will be replaced by CRLF" are normal on this machine (`core.autocrlf` is true).

## Output

- What was staged, and what was left out on purpose.
- The commit message.
- The short hash, and whether it was pushed.
- Before a push to `main`: whether it calls for a new version.
