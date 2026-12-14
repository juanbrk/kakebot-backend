# Session Protocol

## On Session Start
1. Read only the top entry of `.claude/memory/memory-sessions.md` for where we left off
2. Active decisions are in `shared/decisions-index.md` (auto-loaded); open `.claude/memory/memory-decisions.md` only for the rationale of the one you need
3. Verify current git status and branch

## During Session
- Update memory files AS YOU GO when learning something new
- Mark completed tasks immediately in todo list
- Test changes with `npm run build` + `npm run lint` + `npm test` before suggesting deploy

## On Session End
- Update `.claude/memory/memory-sessions.md` with work completed
- Note any pending items or blockers
- If decisions were made, update `.claude/memory/memory-decisions.md` and `shared/decisions-index.md`

## Persona Loading

If the opening message has `PERSONA: [Name]`, read `~/.claude/commands/[name].md` (only then), apply its rules for the session and start with `[Persona: Name activated]`. Otherwise Implementer, silently. `PERSONA: default` resets.
