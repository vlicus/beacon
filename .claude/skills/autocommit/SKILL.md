---
name: autocommit
description: "Create git commits automatically for the current repository. Use when the user asks to commit changes, auto-commit, generate a commit message, stage edited files, or create a safe commit without interactive git flows."
---

# Autocommit Skill

Create a safe git commit for the current workspace without using interactive git commands.

## Use When

- The user asks to commit current changes.
- The user says `autocommit`, `commit this`, `commit my changes`, or `create a commit`.
- The user wants a commit message generated from the current diff.

## Workflow

1. Inspect the current git status and changed files.
2. Review the diff for the files relevant to the user request.
3. Ignore unrelated changes you did not make unless the user explicitly asks to include them.
4. Stage only the intended files.
5. Write a concise commit message that reflects the actual change.
6. Create a non-interactive commit.
7. Report the commit hash and summary back to the user.

## Rules

- Never use interactive git flows.
- Never amend an existing commit unless the user explicitly asks.
- Never stage unrelated files by default.
- Never revert user changes to make the commit cleaner.
- If the worktree contains mixed unrelated changes, ask whether to scope the commit or include all changes.
- Prefer conventional, descriptive commit messages when the repository already uses them; otherwise keep messages short and factual.

## Suggested Commands

```bash
git status --short
git diff --stat
git add <intended-files>
git commit -m "<message>"
git rev-parse --short HEAD
```

## Commit Message Guidance

- Use the imperative mood.
- Mention the primary behavior change, not implementation trivia.
- Keep the subject line focused on one logical change.

## Output

Return:

- The staged scope.
- The final commit message.
- The resulting short commit hash.
- Any files intentionally left uncommitted.
