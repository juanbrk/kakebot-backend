# Tests unitarios (Vitest)

`npm test` (desde `functions/`) corre `vitest run`. CI lo corre en cada push de rama
(`ci.yml`, después de Lint) y `deploy-functions.yml` lo corre antes de deployar: un test roto
bloquea el deploy a producción.

## Qué se testea

| Capa | Qué | Estado |
|---|---|---|
| 1 — lógica pura | `helpers/`, `shared/helpers/` y cualquier función sin Firestore, Telegraf ni red | **Con tests** |
| 2 — services | `services/` contra el emulador de Firestore | Sin tests (fuera de alcance por ahora) |
| 3 — UI del bot | scenes, handlers, keyboards | Sin tests: se validan en QA con botitio_testitoBot |

**Regla para código nuevo:** toda decisión de negocio (umbrales, agrupamientos, cálculos, parseo)
va en una función pura de `helpers/` con su test (en `shared/helpers/` si la web también la necesita, `shared-package.md`). Scenes, handlers y services quedan finos: leen,
llaman al helper y muestran. Si la lógica queda enterrada en un service o una escena, no se puede
testear.

## Dónde y cómo

- **Al lado del archivo que prueba:** `helpers/period.ts` → `helpers/period.test.ts`.
- **Imports explícitos:** `import { describe, expect, it, vi } from "vitest";` — sin globals.
- **Un `describe` por función.** El `it` dice la regla en castellano, no el caso:
  `it("trunca a 2 decimales sin redondear")`, no `it("157.324")`.
- **Mismas convenciones que el código** (ESLint y hooks ya los alcanzan): JSDoc en helpers de test,
  tipos nombrados en vez de inline, objeto como parámetro si hay más de 3.
- **Strings multilínea esperados:** `[...].join("\n")`, no concatenación con `+` (ESLint
  `operator-linebreak`).

## Fechas y huso horario

Producción corre en UTC, el emulador local en ART (UTC-3). Un test que depende de "hoy" tiene que
pasar en los dos.

- Fijar la fecha: `vi.useFakeTimers({ toFake: ["Date"] })` + `vi.setSystemTime(...)`, y
  `vi.useRealTimers()` en `afterEach`.
- Usar **mediodía UTC de un día a mitad de mes** (ej. `2026-12-15T15:00:00Z`): es el mismo día y mes
  en UTC y en ART.
- Vencimientos: `Timestamp.fromDate(buildDueDate(y, m, d))` (`Timestamp` de `firebase-admin/firestore`,
  no requiere `initializeApp`).
- Verificar en los dos husos antes de commitear un test de fechas:
  `TZ=UTC npm test && TZ=America/Argentina/Cordoba npm test`.

## Montos

`toLocaleString("es-AR")` sale de los datos ICU de Node. Para la regla de miles usar montos de 5
dígitos o más (`12.345,67`), que no dependen de cómo agrupe 4 dígitos una versión de Node.

## Build

`tsconfig.json` incluye los tests (el editor, `typecheck-feedback.js` y ESLint los chequean).
`tsconfig.build.json` los excluye: es lo que usan `npm run build`, `build:watch` y el
`tsc --watch` de `npm run go`, así que `lib/` nunca recibe un `*.test.js`. Un script nuevo que
compile para deployar tiene que usar `-p tsconfig.build.json`.

Vitest no chequea tipos y el build excluye los tests, así que `ci.yml` tiene un paso propio
`npm run typecheck` (`tsc --noEmit -p tsconfig.json`): sin él, un fixture desfasado de su
interfaz pasaría en verde.

`vitest.config.mts` limita la búsqueda a `src/**/*.test.ts`. Un `tsc` pelado (sin `-p`) usa
`tsconfig.json` y deja `*.test.js` en `lib/`, que `tsc` nunca limpia; sin ese `include`, Vitest
los correría junto con los de `src/`. La extensión es `.mts` y no `.ts` porque `functions/` es
CommonJS: un `.ts` con `import`/`export` hace que Vite avise que dejará de cargarlo en una versión
futura, y `"type": "module"` no es opción porque rompe el `lib/` deployado.

## ATDD — criterio de aceptación → test

Para un ticket (`/feature`, `/bug`, `/improvement`, `/techdebt`):

1. Cada criterio de aceptación que dependa de lógica pura se escribe como un ejemplo concreto
   (*"Panaderia 238.130,00" guarda 238130*).
2. Ese ejemplo se vuelve un `it(...)` que **falla** antes de escribir el código (rojo).
3. Se escribe lo mínimo para que pase (verde), y después se ordena sin romperlo.
4. El test va en el mismo commit que el código que lo hace pasar.

Los criterios de UI o de Firestore (capas 2 y 3) se siguen validando en QA con botitio_testitoBot.

**Bugs:** primero un test que reproduce el error y falla; después el fix. El test queda como guardia.

**Comportamiento raro que no se arregla en el ticket:** un test fija el comportamiento actual y
su `it` cita la decisión de `memory-decisions.md` que lo registra (ej. `stripLinePrefix` en
`bulk-parse.test.ts`: `(bug latente, decisión 2026-12-07)`). No citar `TICKET.md`: está en el
gitignore y desaparece con el worktree. Cuando se arregle, ese test cambia junto con el código.
