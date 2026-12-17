# KakeBot Backend

Household finance management via Telegram bot, powered by Firebase Functions.

## Quick Reference

- **Stack**: TypeScript, Firebase Functions, Firestore, Telegraf
- **Entry point**: `functions/src/index.ts` → exports `bot` Cloud Function
- **Bot logic**: `functions/src/bot/telegram.ts`
- **Types**: `functions/src/types/` (un archivo por entidad; ver `shared/types-architecture.md`); shapes de Firestore compartidas con la web en `functions/src/shared/` (ver `shared/shared-package.md`)
- **Deploy region**: `us-central1` (NOT southamerica-east1)
- **Firebase project**: `kakebot-972c2`

## Commands

```bash
cd functions
npm run build          # Compile TypeScript
npm run lint           # ESLint check
npm test               # Unit tests (Vitest) — ver shared/testing.md
npm run build:shared   # Arma el paquete @juanbrk/kakebot-shared en dist-shared/ — ver shared/shared-package.md
npm run go             # Menú interactivo: Test (polling/emuladores) o Prod (deploy) — ver shared/workflow.md
```

`npm run deploy:test`, `npm run deploy:prod`, `npm run env:*` y `npm run serve` no existen — todo pasa por `npm run go` (`scripts/go.sh`).

## Before Answering

Before you answer, list what you'd need to know that I haven't told you.

## Rules (auto-loaded from .claude/rules/)

| File | What it covers |
|------|---------------|
| `core/hard-walls.md` | Never-violate constraints (security, deploy, git, code) |
| `core/user-profile.md` | User context, identity |
| `core/user-preferences.md` | Ticket templates (feature, bug, improvement) |
| `core/session-protocol.md` | Start/end behavior, memory updates |
| `shared/workflow.md` | Dev → test → deploy pipeline |
| `shared/conventions.md` | Code style, project patterns |
| `shared/testing.md` | Unit tests (Vitest): what gets tested, dates/timezones, ATDD from acceptance criteria |
| `shared/wizard-scenes.md` | WizardScene migration & creation standard (gold: tax.scene) |
| `shared/code-docs.md` | Documentation philosophy, naming conventions |
| `shared/guard-conditions.md` | Guard clauses, named preconditions pattern |
| `shared/firestore-indexes.md` | Composite index creation & verification for Firestore |
| `shared/session-data-reuse.md` | Avoid redundant Firestore reads; cache in session, use Promise.all |
| `shared/environment-secrets.md` | Syncing `.env` changes to Google Cloud Secrets before deploy |
| `shared/types-architecture.md` | Types per entity: file structure, migration rules, pending items |
| `shared/shared-package.md` | `functions/src/shared/`: what's shared with the web, purity, how the bot imports it |
| `shared/reports-menu.md` | Reports menu structure, breadcrumbs, how to add new reports |
| `shared/decisions-index.md` | Active decisions, one line each (detail in `.claude/memory/memory-decisions.md`) |

## History (not auto-loaded — read on demand)

| File | What it covers |
|------|---------------|
| `.claude/memory/memory-decisions.md` | Full decision log, with rationale |
| `.claude/memory/memory-sessions.md` | Rolling summary of recent work |
| `.claude/docs/wizard-scenes-rationale.md` | Code examples and deep dives for `wizard-scenes.md` |

## Auto-Update Memory (MANDATORY)

**Update memory files AS YOU GO, not at the end.** When you learn something new, update immediately.

| Trigger | Action |
|---------|--------|
| User shares a fact about themselves | → Update `core/user-profile.md` |
| User states a preference | → Update `core/user-profile.md` |
| A decision is made | → Full entry in `.claude/memory/memory-decisions.md` with date **+ one line in `shared/decisions-index.md`** (delete the line of any decision it supersedes) |
| Completing substantive work | → Add to `.claude/memory/memory-sessions.md` |
| Fix or workaround discovered | → Update relevant rule file |

**Skip:** Quick factual questions, trivial tasks with no new info.

**DO NOT ASK. Just update the files when you learn something.**

## Personas

Global, read on demand: `~/.claude/commands/{implementer,investigator,planner,inventor}.md` (default: Implementer, silent). Invoke with `/name` or `PERSONA: Name`. Never copy them into `.claude/rules/`.

**Review:** `/audit-pr` reviews against `.claude/review-checklist.md` — update it when a rule that hooks can't enforce is added or changes.

## Memory Management (/mem-consolidate)

Custom command to consolidate memory files — prevents session log and decisions log from
growing unbounded, which degrades Claude's performance over time.

**On-demand:** `/mem-consolidate` (run at any time)

**Auto-advisory** runs on every message you send (`UserPromptSubmit`, diffing git
HEAD against the last-seen commit) when:
- 10+ commits since last consolidation, OR
- `memory-sessions.md` exceeds 300 lines or 30KB

**What it consolidates:**
- `.claude/memory/memory-sessions.md` — keeps 5 most recent sessions in full, collapses older ones
- `.claude/memory/memory-decisions.md` — removes superseded decisions, fixes relative dates
- `.claude/rules/shared/decisions-index.md` — kept in sync with the decisions that survive
- `.claude/memory/MEMORY.md` — verifies facts are current
- `~/.claude/projects/.../memory/MEMORY.md` — removes duplicates of CLAUDE.md content

**State file:** `.claude/dream-state.json` — tracks commit count and last consolidation timestamp.
**Adjust thresholds:** Edit `.claude/dream-state.json` → `thresholds`.
**Disable auto-advisory:** Set `"commits": 999999`.
