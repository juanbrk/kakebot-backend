# Review checklist — KakeBot

Lo lee `/audit-pr` (global). Cubre solo lo que los hooks no ven: los hooks corren sobre las
ediciones de Claude, no sobre lo que Juan escribe a mano, y varios chequeos son semánticos.
Reglas completas en `.claude/rules/`; cada ítem nombra su fuente.

Severidad: **B** = rompe producción, pierde datos o viola un hard wall · **M** = viola una regla
escrita o deja un flujo trabado · **m** = mejora menor.

## Mechanical checks

| Check | Command | Falla = |
|---|---|---|
| Build | `cd functions && npm run build` | B |
| Lint | `cd functions && npm run lint` | B si hay errores; los warnings solo si suben del baseline (118 al 2026-12-17) |
| Tipos de los tests | `cd functions && npm run typecheck` | B — Lint, Vitest y el build no ven los tipos de `*.test.ts` |
| Tests | `cd functions && npm test` | B — CI bloquea el deploy si uno falla |
| Paquete compartido | `cd functions && npm run build:shared` | B — CI falla; si `src/shared/` importa algo de afuera o usa un global de Node, la web no puede instalarlo |

## Review

### Firestore — índices (`firestore-indexes.md`)
- Toda query nueva o modificada con 2+ `where()` sobre campos distintos, o `where()` + `orderBy()`
  sobre otro campo, tiene su entrada en `firestore.indexes.json` en el mismo diff. Sin ella la
  query falla en prod y el bot responde vacío → **B**.
- Preferir filtrar por `telegramUserId` y ordenar en JS antes que sumar un índice.
- `admin.firestore()` nunca a nivel de módulo: siempre vía `getDb()`.
- Todo create de un documento de negocio guarda `familyId` y `createdByUserId` desde un `WriteActor`
  (`getWriteActor(ctx)`). Sin ellos el documento no aparece cuando las lecturas pasen a familia → **B**.

### Secrets y deploy (`hard-walls.md`, `environment-secrets.md`)
- Si el diff agrega o lee una variable de entorno nueva: está en `scripts/.pending-secrets` y el
  reporte recuerda actualizar el GitHub Repository Secret. Sin eso la variable no llega a prod → **B**.
- Ningún valor sensible hardcodeado (IDs de usuario, tokens, bucket) → **B**.
- `process.env` directo **es lo correcto** en este repo. `functions.config()` está prohibido → **B**.

### Estructura (`hard-walls.md` §Code, `conventions.md`)
- Nada de lógica en `bot/telegram.ts`: solo registra.
- Handler nuevo en `bot/handlers/`, operación Firestore en `services/`, función pura en `helpers/`,
  teclado en `bot/keyboards/`, tipo nuevo en `types/[entidad].types.ts` (nunca en `types/index.ts`);
  shape de un documento de Firestore en `shared/types/` (`shared-package.md`).
- Helper nuevo: confirmar que no duplica uno de la tabla de helpers de `conventions.md`.
- Cambio en un archivo de `src/shared/` que no sea test, sin subir `version` en
  `functions/package.shared.json`: `publish-shared.yml` queda verde pero no publica y la web nunca
  recibe el cambio → **M** (`shared-package.md` §Publicación).
- Sin `await import()` dentro de funciones.

### Escenas — lo que `check-wizard-scene.js` no ve (`wizard-scenes.md` §16)
- Cada step que muestra un teclado tiene su `stepGuardX` a continuación (no un guard inline).
- Todo handler de `scene.action` empieza con `await ctx.answerCbQuery()`.
- Ninguna función muestra teclado o pide archivo y llama `scene.leave()` en la misma ejecución
  (§10.3): el siguiente input cae al handler global → **M**.
- Mensaje final antes de `leave()`; I/O en try/catch con `log.error(..., { module, userId })`;
  el catch no llama `leave()`.
- Cero `buildBreadcrumb` dentro de un `*.scene.ts`.
- `repromptCurrentStep` tiene un `case` por cada step que espera input.
- Ruta nueva de entrada a `card-stmt`/`service`/`tax` desde texto (no callback): neutraliza el
  teclado anterior (§9.5).
- Teclado con opción condicional: funnel único al builder + el action handler re-valida contra el
  state (§8.5).

### Mensajes (`conventions.md`, `wizard-scenes.md` §9)
- Texto de usuario interpolado en un mensaje con `parse_mode: "HTML"` va con `escapeHtml()` **en la
  interpolación**, nunca en la variable (la misma variable alimenta botones). El hook solo avisa.
  Sin escape, un `<` o `&` rompe la pantalla y la entidad queda inmanejable → **M**.
- No pre-escapar lo que se pasa a `buildBreadcrumb`, `buildNameListText`, `buildStatusReportText`,
  `buildExpensePromptText` (escapan adentro): sale `&amp;` en pantalla.
- Sin escape en mensajes sin `parse_mode`.
- Input de usuario pasa por `normalizeUserText()` y su tope de largo antes de persistir.
- Confirmación después de un write (Firestore/GCS) usa `editOrReply`, no `replyOrEdit`: si el edit
  falla, `replyOrEdit` se traga la confirmación de algo ya guardado → **M**.
- Edit seguido de `selectStep`/`next`: si el edit puede fallar, el wizard queda esperando un
  teclado que nunca llegó.

### UI (`user-preferences.md`, `keyboards.md`)
- Botones: negativo a la izquierda, positivo a la derecha. Sin emojis en labels (salvo el `✅` de
  pagado en meses de historial). Prompts de acción en `<b>`.
- Historiales del más nuevo al más viejo; pickers de creación del más viejo al más nuevo.
- Mensaje de contexto antes de entregar un archivo/reporte (`Acá tenés ...`).

### Decisiones vigentes (`rules/shared/decisions-index.md`)
- El diff no contradice ninguna línea del índice. Si la contradice a propósito, el diff trae la
  entrada nueva en `.claude/memory/memory-decisions.md` y actualiza el índice.

### Docs
- Toda función nueva o modificada tiene JSDoc (`@param {Tipo}`, `@return`, no `@returns`).
- Comentarios solo para reglas de negocio no obvias o workarounds; sin código comentado.
- Si el diff cambia una convención, el `rules/` correspondiente se actualiza en el mismo diff.

### Lo que bloquean los hooks, solo en ediciones de Claude
Los hooks no corren sobre código escrito a mano, así que estos ítems se revisan igual. Si el
diff es todo de Claude, el hook ya los frenó y no hace falta mirarlos de nuevo.
- `ctx.editMessageText` pelado en `bot/handlers/` o `bot/scenes/` (`check-raw-edit-message.js`):
  tira ante cualquier fallo; después de un write se pierde la confirmación → **M**.
- Estructura de escena (`check-wizard-scene.js`): `SCENE_ID` con sufijo `-wizard`, `CANCEL_REGEX`
  canónico, `scene.hears(CANCEL_REGEX, ...)` y `scene.on("photo"/"document")` registrados. Sin
  ellos el usuario queda atrapado en la escena → **M**.
- Caracteres de árbol (`├─`, `└─`) en listas (`check-list-bullets.js`) → **m**.
- Tipos inline en parámetros, destructuring en el cuerpo (`check-param-patterns.js`) o más de 3
  parámetros posicionales (`check-session-params.js`) → **m**.

## Do not review

Ya lo cubren `tsc` y ESLint, que corren sobre todo el código en los mechanical checks de arriba:
- Errores de tipos.
- Estilo: comillas, indentación, largo de línea, espaciado.
