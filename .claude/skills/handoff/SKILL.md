---
name: handoff
description: "Use when the user types /handoff, asks for a summary to continue in another conversation, or is about to /clear. Writes a short notas/handoff.md that the next session loads by itself."
---

# Handoff

Write `notas/handoff.md` so the next conversation picks up the work with no pasted summary. A SessionStart hook in `.claude/settings.local.json` prints this file into every new session and after `/clear`.

## Rules

- Run `git status --short` and `git log --oneline -3` first, so the state below is real.
- Overwrite the file, never append. 20 lines at most, in Spanish like the rest of `notas/`.
- Pointers, not narrative: paths, commit hashes, commands. Leave out anything git, memory, `notas/PENDIENTES.md` or the code already holds.
- A lasting decision or preference goes to memory, not here.
- Nothing in progress (all committed, no next step)? Write only `# Handoff — <fecha>` and `Sin trabajo en curso; ver notas/PENDIENTES.md.`
- In the chat, answer with one line: "Handoff listo: abre una conversación nueva o usa /clear." Don't repeat the file.

## Template

```markdown
# Handoff — YYYY-MM-DD

**Tarea:** <una línea>
**Estado:** <hecho / a medias / bloqueado>; último commit `<hash>`
**Sin commitear:** <archivos, o "nada">
**Archivos clave:** <rutas>
**Decisiones no obvias:** <solo lo que no está en git ni en la memoria>
**Siguiente paso:** <acción concreta>
```
