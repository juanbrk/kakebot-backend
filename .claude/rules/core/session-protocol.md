# Session Protocol

## On Session Start
1. Check `shared/memory-sessions.md` for where we left off
2. Check `shared/memory-decisions.md` for pending decisions
3. Verify current git status and branch

## During Session
- Update memory files AS YOU GO when learning something new
- Mark completed tasks immediately in todo list
- Test changes with `npm run build` + `npm run lint` + `npm test` before suggesting deploy

## On Session End
- Update `shared/memory-sessions.md` with work completed
- Note any pending items or blockers
- If decisions were made, update `shared/memory-decisions.md`

## Persona Loading (add to Session Start Checklist)

5. **Check for active persona trigger** in the user's opening message.
   - If message contains `PERSONA: [Name]`, read the corresponding file
     from `~/.claude/personas/[category]/[name].md` (only then — personas are
     not auto-loaded)
   - Apply all rules listed under `## Behavioral Rules` for the full session
   - Acknowledge the active persona at the start of your first response:
     `[Persona: Name activated]`
   - If no persona is specified, operate in default **Implementer** mode silently
     (no acknowledgment needed)
   - If `PERSONA: default` is received mid-session, release all persona rules
     and return to Implementer mode
