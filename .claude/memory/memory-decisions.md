# Decisions Log

## 2026-12-18 – 2026-12-24: Familias T1 + T2 — propiedad opcional, acceso por `users`, todo falla cerrado

`familyId`/`createdByUserId` son opcionales (`FamilyOwnedFields`) porque los documentos viejos no los tienen hasta el backfill; los creates reciben un `WriteActor` tomado del contexto (`ctx.kakebotUser`, `ctx.family`) y fallan sin él, para no escribir nunca sin familia. El acceso (`app_config/access`) solo abre con `"open"`, y el webhook sin secreto rechaza todo: ante la duda se cierra, y `set-webhook.sh` es el único que lo registra para que el CI no quede verde con un registro fallido. La migración (`tsx`, `functions/scripts-ts/`) exige `--confirm-backup` en prod y se verifica contra un golden en el mismo huso. `categories` es global y se migra entera, válido solo con un usuario: **resolver antes de T3** (su id sale del nombre). Diseño en `kakebot-frontend/_bmad-output/initiative-web-dashboard/arch-epic-backend-v1/`.

## 2026-12-17 – 2026-12-18: Código compartido con la web en `functions/src/shared/`, fechas como `FirestoreTimestamp` estructural, campos faltantes opcionales

Las shapes de documentos de Firestore y los helpers de plata viven en `functions/src/shared/`: el bot los importa como fuente (un workspace afuera de `functions/` no llega al deploy) y CI los publica como `@juanbrk/kakebot-shared` para la web. Las fechas usan una interfaz propia (`seconds`, `nanoseconds`, `toDate`, `toMillis`) que cumplen los Timestamps de firebase-admin y del SDK web sin casts, en vez de tipos genéricos por SDK. Los Params, el estado de escenas y las uniones de pantalla (`StatementCurrency`) quedan en el bot; `"usd" | "ars"` pasa a llamarse `UsdPaymentCurrency`. Salida CommonJS: Vite y Vitest la consumen, y ESM obligaría a poner `.js` en cada import. Los inputs/outputs de Functions callable se difieren porque no existe ninguna; la primera los agrega en `shared/callable/`. Publicación: `publish-shared.yml` en push a `main` con filtro de paths, con el `GITHUB_TOKEN` del job, y publica solo si la versión no existe — el chequeo compara la salida de `npm view` porque con npm 11 el exit code es 1 tanto si falta la versión como si falta el paquete o falla la auth. Bump manual en el mismo PR, sin changesets: un solo consumidor no justifica la herramienta, y el olvido lo cubren el warning del job y un ítem **M** del review-checklist. La web fija versión exacta (sin `^`) y lee el token de una variable de entorno. `Income.currency` (hallazgo T1 de `/technician-check`) pasa a opcional: los ingresos anteriores al campo no lo tienen (sin backfill, decisión 2026-08-24) y la web, que castea `doc.data()` al tipo, habría sumado mal sin aviso de TypeScript; toda lectura pasa por `readIncomeCurrency` (`shared/helpers/`, `"ars"` si falta), que usan el bot y la web. Regla general: un campo que falta en documentos viejos va opcional, nunca obligatorio con JSDoc.

## 2026-12-11 – 2026-12-12: `/audit-pr` lee el checklist del proyecto; 4 personas; historial fuera de `rules/`

`/audit-pr` global es un esqueleto que revisa contra `.claude/review-checklist.md` de cada repo; sin checklist avisa y corta en vez de inventar uno. El de kakebot cubre solo lo que los hooks no ven, porque los hooks corren sobre las ediciones de Claude y no sobre lo que Juan escribe a mano. El ruteo a TICKET.md vive solo en `~/.claude/shared/ticket-md.md`. Personas: Implementer, Investigator (absorbe Technician), Planner (absorbe Strategist), Inventor, con fuente única en `~/.claude/commands/`. `memory-*.md` pasan a `.claude/memory/` y el rationale de escenas a `.claude/docs/`; en `rules/` queda `decisions-index.md`, que se mantiene a mano junto con cada decisión (riesgo de drift aceptado, mitigado en `/commit`, `/compact-current` y `/mem-consolidate`). geoto-application (`~/Documents/GeoAutomation/`) es el proyecto React y el de medición a la vez: ya tenía `/audit-pr` propio (no se migra) y recibe Surveyor con citas `file#symbol`.
## 2026-12-07 – 2026-12-11: Tests unitarios con Vitest — solo helpers puros, gate en GitHub Actions, ATDD

- **`"1.500"` = 1,50** (decisión de Juan): un punto sin coma siempre es decimal, como ya decía `conventions.md`. Un test lo fija; sin cambio de código.
- **Los tests no se excluyen en `tsconfig.json`** sino en un `tsconfig.build.json` aparte (build, `build:watch`, `tsc --watch` de `go.sh`). Excluirlos del `tsconfig.json` los dejaría sin typecheck (Vitest no tipa) y rompería ESLint ("file not included in project").
- **Ese typecheck tiene que correr en CI** (`npm run typecheck`, `/technician-check` T2): solo el editor lo hacía, y Lint, Vitest y el build no ven los tipos de los tests. **`vitest.config.mts` limita a `src/`** (T1; `.mts` porque `functions/` es CommonJS): un `tsc` pelado deja `*.test.js` viejos en `lib/` y el default de Vitest 5 los correría.
- **Gate solo en GitHub Actions** (`ci.yml` + `deploy-functions.yml`); el predeploy de `firebase.json` no corre tests.
- **Alcance:** capa 1 (lógica pura). Services contra el emulador y scenes/handlers quedan sin tests. Por eso la regla nueva es sacar toda decisión de negocio a `helpers/` para poder testearla.
- **Reglas en `shared/testing.md`**, archivo propio y no una sección de `conventions.md`, porque incluye un proceso (ATDD: criterio de aceptación → test rojo → código), no solo estilo. Los cambios a los skills globales (`/feature`, `/technician-check`, etc.) y un hook de `vitest related` van en un ticket de automatización aparte: esos skills los usan todos los repos.
- **Node 22 fijado en `.nvmrc`** (igual que `engines` y CI): nvm instala los paquetes globales por versión, y con el default en 24 no existía el CLI de Firebase.
- **Bug latente documentado, no arreglado:** `stripLinePrefix` borra un monto al inicio de una línea bulk (`"100 Pan"` falla). Un test de `bulk-parse.test.ts` fija el comportamiento actual.

## 2026-10-19: El detalle del reporte mensual deja de listar cada venta de USD

La sección `VENTA DE USD` del detalle queda solo con su encabezado (total USD → total ARS): con muchas ventas en el mes, las líneas individuales tapaban el resto del mensaje. Ver ventas una por una queda para un acceso propio, en un ticket aparte. Riesgo aceptado (TICKET.md T1): ese desglose era la única forma de ver en el bot cada venta, y `usd_sales` no se puede listar, editar ni borrar — una venta mal cargada infla el "Resultado del mes" sin pista visible, así que el acceso nuevo es un control de datos, no una comodidad.

## 2026-09-28 – 2026-10-01: Selector de mes al adjuntar factura/comprobante enviado directo — criterio y un único selector vigente

Decisión de Juan, contra el ticket original (meses pasados): tras elegir el servicio en `invoice.scene.ts` se muestra siempre el selector (sin adjunto silencioso), mes actual + 2, filtrado a meses sin cuota o cuya cuota no tiene el archivo del flujo (Factura → `invoiceUrl`, Comprobante → `receiptUrl`); sin meses → aviso y salir; mes sin cuota → steps día → monto de la propia escena, sin saltar a `service.scene` (se perdería el archivo pendiente).

Invariante de QA: un único selector vigente. Cada selector guarda su `monthPickerMessageId`; `handleMonthSelected` solo actúa si el botón es de ese mensaje, cualquier otro se edita a "Este selector ya no está vigente." (reemplaza la reconversión de C2.8, que fallaba cuando el estado ya tenía meses). Los guards de texto/archivo (`stepGuardMonth`, case `MONTH_GUARD_STEP`) ya no reenvían el teclado, solo señalan el selector de arriba: excepción documentada a `wizard-scenes.md §3`, vive solo en esta escena. D4/D4-último (adjuntar por otra vía con el selector abierto) son irreproducibles dentro de una `WizardScene`. Bug de `mime_type` (imagen enviada como documento rechazada como "no PDF") diferido a propósito en TICKET.md D4. Plan C1–C3 en TICKET.md.

## 2026-09-23: Navegación Año → Mes en historiales — orden descendente, paginación dentro del año

Decisión de Juan, contra la regla vigente "Chronological Keyboard Order — Always Ascending":
- Los historiales (resúmenes de tarjeta, cuotas de servicio, historial de impuesto, Reportes →
  Anteriores) muestran años y meses del más nuevo al más viejo.
- Los pickers de creación (mes actual + 2) siguen ascendentes: ofrecen períodos a crear, y el
  próximo a vencer va primero.
- Se mantiene la paginación de 6 por página dentro del año.
- El picker de la escena `tax-receipt` queda fuera de alcance.

Diseño:
- El callback de entrada existente hace de selector de años. Solo aparece con >1 año de datos
  reales; con 1 año se saltea.
- Hay un `*_y:{id}:{year}` nuevo por dominio.
- El back del detalle deriva el año del mes del ítem ya leído, sin codificarlo en el callback.
- (2026-09-25, QA de tarjetas) La acción de crear ("Añadir Resumen") va en la pantalla de entrada:
  el selector de años si hay >1 año, la lista de meses si hay uno solo. Dentro de un año no se
  repite, porque solo se puede crear para el período actual. `buildYearSelectorKeyboard` suma
  `actionRows` opcionales para eso.
- (2026-09-28, QA de impuestos) Impuestos es la excepción: "Nueva cuota" sale de todo el historial
  (selector de años y listas de meses) y queda solo en el estado vacío. Las cuotas nuevas solo van
  a meses venideros, así que crearlas mirando años pasados no tiene sentido; la vista del impuesto
  ya ofrece "Nueva cuota".
- (2026-09-28, `/audit-pr`) El ✅ de pagado en los botones de mes de tarjetas e impuestos es la única
  excepción a "sin emojis en botones": es estado, no decoración (documentado en `keyboards.md` y
  `user-preferences.md`). El selector de años comparte con la lista de meses solo la grilla
  (`buildTwoColumnRows`), no la paginación, porque paginar años sigue diferido.

Plan de commits en TICKET.md (C1–C7).
## 2026-09-28: Personas se leen on demand desde el global; revisión con subagente `reviewer`

⚠️ La parte de personas fue superada el 2026-12-12 (entrada de arriba): ya no existe `~/.claude/personas/`. El subagente `reviewer` sigue vigente.

- `.claude/rules/personas/` se eliminó: se cargaba en cada sesión (~18 KB) aunque no se usara,
  y ya había divergido de `~/.claude/personas/` (le faltaban `surveyor` y una regla de
  `implementer`). Fuente única: el global, que se lee solo cuando aparece `PERSONA:`.
- Subagentes globales read-only en `~/.claude/agents/`: `investigator` (root cause con contexto
  aislado) y `reviewer` (ojos frescos). El motivo es que el hilo que escribió el código comparte
  sus puntos ciegos.
- `reviewer` corre los pasos 2-3 de `/technician-check` y el paso 2 (Artisan) de `/audit-pr`. El
  hilo principal reconcilia los hallazgos contra lo decidido en el chat (puede pasarlos a `avoid`
  con motivo, nunca descartarlos) y es el único que escribe `TICKET.md` y tildea checkpoints.
- El cambio en `/audit-pr` es opcional y se puede revertir solo: su chequeo es de convenciones
  escritas, así que gana menos con ojos frescos y cuesta más tokens. Backups en `~/.claude/backups/*.pre-reviewer`.

## 2026-09-14: El bot migra a `parse_mode: "HTML"` — escapar en Markdown legacy no alcanza

Markdown legacy consume el `\` solo fuera de una entidad — dentro de `*negrita*` la barra queda
visible. Hay 67 interpolaciones de usuario dentro de entidades + `buildBreadcrumb` (itálica), y HTML
renderiza los tres casos sin barra. Superficie acotada (solo bold/italic, cero links/code), costo
real menor al estimado. La migración mecánica sola ya elimina el bug; el escaping posterior cubre
`& < >`. Bug vivo asociado: slug de categoría con `_` producía `*COMIDA_RAPIDA*` — resuelto en
lectura con lookup del nombre real. Regla: `escapeHtml` en la interpolación `${...}`, nunca en la
variable (la misma local alimenta botones/filenames que son texto plano).


## 2026-09-09: Botón "Marcar como pagado" en detalle de tarjeta reutiliza el callback existente, sin replicar el patrón de servicios

El botón se agrega en `buildCardDetailKeyboard` cuando hay un resumen del mes en curso impago,
emitiendo el mismo `card_stmt_pay:<statementId>` que ya usa el detalle del resumen — sin callback,
handler ni query nuevos. A diferencia de servicios (`svc_pay_from:`, decisión 2026-07-02, "cada entry
point vuelve a su origen"), acá no hace falta distinguir el origen: el flujo de pago de tarjeta no
vuelve a ninguna pantalla, termina en un resumen de texto plano sin teclado. El riesgo de doble pago
(`handleMarkStatementAsPaid` no valida `isPaid`) queda diferido en TICKET.md (D1) — preexistente y
compartido con la vía original desde Resúmenes.

Posición: fila 2, debajo de la fila de navegación y encima de "← Volver a tarjetas"
(`/technician-check` T1) — el pago se ejecuta al toque, sin confirmación, y los resúmenes de tarjeta
no tienen unmark, así que la fila superior, donde el dedo va por costumbre, queda reservada a lo
reversible. Es el **mismo lugar relativo** que en `buildServiceActionKeyboard`
(`keyboards/service.ts:105-118`): fila 2, inmediatamente después de la primera fila de navegación;
servicios solo intercala una fila más ("Cuotas"/"Modificar") antes de su "← Volver".

## 2026-09-07: El "Resultado del mes" incorpora la venta de USD — revierte la neutralidad del 2026-08-28

Se revierte **solo** la parte "la venta de USD es neutra para el balance" de la decisión del
2026-08-28/31 (abajo): `balanceResult` pasa de `incomesTotalARS - egresosTotal` a sumarle
`totalARSFromSales`. El motivo es que venta e ingreso viven en meses distintos — un ingreso en USD
puede entrar en Enero y liquidarse en Marzo a otra cotización — así que la neutralidad hacía que un
mes vivido con dólares guardados apareciera como un mes sin ingreso. Lo liquidado se muestra en una
sección par `*VENTA DE USD*` entre INGRESOS y EGRESOS (mismo label que ya usaba la sección del
detalle), y la línea italic `_Financiado con venta de USD_` que colgaba de "Resultado del mes"
desaparece: era esa misma información sin peso en el cálculo.

**Lo que NO se revirtió**: los sufijos bimonetarios de INGRESOS/EGRESOS/Resultado del mes, el helper
`buildUsdSuffix` y el piso `MIN_USD_SOLD_FOR_RELIABLE_RATE` siguen vigentes tal cual. `incomesTotalARS`
e `incomesTotalUSD` tampoco se tocaron: leen solo `incomes`, nunca `usd_sales`, así que el ingreso
original se sigue contando una sola vez, en el mes y la moneda en que se registró.

**Trampa que se evitó, y es lo no obvio del cambio**: la línea `*VENTA DE USD*` **no** se arma con
`buildUsdSuffix`, aunque `buildUsdSuffix(totalARSFromSales, 0, true)` produzca exactamente el texto
buscado (el paréntesis TCM se reduce algebraicamente a `totalUSDSold`). Ese helper esconde su
paréntesis por debajo de `MIN_USD_SOLD_FOR_RELIABLE_RATE`, piso que existe para lecturas *inferidas*
a través del TCM. Acá `totalUSDSold` y `averageSaleRate` son hechos medidos directamente sobre las
ventas del mes, no inferencias: el piso no aplica, y aplicarlo dejaría a un mes de venta chica con
una línea sin ningún dato en dólares. Se arma a mano y se gatea solo con `sales.length > 0`. El
`/audit-pr` encontró el corolario: los JSDoc de `MIN_USD_SOLD_FOR_RELIABLE_RATE` y de
`calculateWeightedAverageSaleRate` afirmaban que el piso gatea **toda** lectura derivada del TCM, y
esta línea es justo la excepción — ahora dicen "inferida" y nombran la excepción, para que el
próximo que agregue un sitio de cotización no la lea al revés.

**Decisiones de UX confirmadas con el usuario**: si en el mismo mes entra un ingreso en USD y además
se venden dólares, el sufijo nativo (`+ U$S x`) **no** descuenta lo vendido — sin FIFO, sin lotes,
sin stock de dólares, como pide el ticket; el costo aceptado es que en ese caso puntual la lectura
en ARS y la nativa en USD se superponen parcialmente. Y el paréntesis en USD de "Resultado del mes"
queda como estaba: convierte el resultado completo (venta incluida) al TCM del mes. En un mes 100%
financiado por venta ese número reconstruye exactamente los USD vendidos — es correcto, no un bug.

**Aplicado en**: `services/report.service.ts`, únicamente dentro del bloque `--- Balance message ---`,
más el comentario de los agregados y los dos JSDoc del piso. Ningún otro archivo de código, ningún
tipo nuevo, ninguna query nueva.

## 2026-09-04: El deploy de índices en CI usa `firebase.ci.json` (sin `rules`), no un grant de IAM

`firebase-tools` compila `firestore.rules` aunque se le pase `--only firestore:indexes`
(`prepare.js` ignora el flag `context.firestoreRules` que él mismo calcula; `deploy.js` y
`release.js` sí lo respetan, así que las rules nunca se deployaron desde ahí). Esa compilación
requiere `firebaserules.rulesets.test`, permiso que `roles/firebase.sdkAdminServiceAgent` — el rol
del SA del WIF — no incluye: 403 y el workflow muerto sin deployar nada. Se eligió una config de CI
sin `rules` (`firebase.ci.json` + `--config`) en vez de grantear el permiso al SA: queda dentro del
repo, con permisos mínimos, e inmune a que el CLI cambie ese comportamiento. `firebase.json` no se
toca — el emulador y el deploy manual siguen leyendo las rules. Si algún día se deployan rules desde
CI, ahí sí corresponde el grant. `firestore.rules` es vestigial (declara `users`/`families`/
`transactions`; el bot escribe con Admin SDK, que saltea las rules) — documentado en
`firestore-indexes.md` para que nadie "limpie" el archivo duplicado. De paso, el filtro `paths`
del workflow suma `firebase.ci.json`, `firebase.json` y el propio `.yml`: el job se revalida al
tocar su propia config —o el archivo del que esa config es copia—, en vez de que una config rota
quede latente hasta el próximo cambio de índices: meses después, y en un merge donde importa. Eso
atrapa una config de CI **rota o ausente**, no una divergencia: nadie compara los dos archivos, así
que una diferencia que deje `firebase.ci.json` válido (setting nuevo, `location` distinta, segundo
bloque de database) deploya en verde. Chequearla de verdad pide una assertion en `ci.yml`.

## 2026-08-28 – 2026-08-31: Venta de USD — `/ventausd`, y sufijo bimonetario del balance (diseño final)

- **Decisión**: venta de USD registrada vía comando standalone `/ventausd` (simétrico a `/ingreso`), colección propia `usd_sales`. INGRESOS, EGRESOS y `*Resultado del mes*` muestran cada uno, de forma independiente, un sufijo que **concatena** (nunca reemplaza) su monto en ARS convertido al TCM del mes con su propio monto nativo en USD — helper compartido `buildUsdSuffix(arsValue, nativeValue, includeRate)`; solo Resultado del mes agrega la cotización. ⚠️ La neutralidad de la venta para el balance **fue revertida el 2026-09-07** (entrada de arriba); todo lo demás de esta entrada sigue vigente.
- **Motivo**: tres rondas de QA manual corrigieron el diseño intermedio (paréntesis mutuamente excluyente con el monto nativo) al final — son dos lecturas independientes, no alternativas. `MIN_USD_SOLD_FOR_COST_OF_LIVING` renombrado a `MIN_USD_SOLD_FOR_RELIABLE_RATE` (piso de USD 500 ya no gobierna solo una lectura).
- **Riesgos aceptados** (`/technician-check`, 2026-09-02): `usd_sales` es write-only (sin listar/editar/borrar); frontera de mes por huso horario (`Timestamp.now()` UTC vs proceso) — ambos preexistentes/compartidos con otras colecciones, documentados en `TICKET.md`.
- **Aplicado en**: `bot/scenes/usd-sale.scene.ts`, `services/usd-sale.service.ts`, `services/report.service.ts` (`buildUsdSuffix`, `tarjetasPendingUSD`→`tarjetasTotalUSD`), índice compuesto `usd_sales` en `firestore.indexes.json`.

## 2026-08-26: Ingresos agrupados por motivo — resuelto en lectura, con `Map` y ordenado por `createdAt`

El agrupamiento de la sección INGRESOS se resuelve en lectura, sin persistir un campo normalizado en `incomes` ni migrar datos: la clave es `reason.toLowerCase().trim()` + `currency`, así que dos monedas con el mismo motivo son dos líneas y ARS/USD nunca se suman. Se acumula con `Map` y no con `Record` porque un objeto de JS hoistea las claves *integer-like* al frente de `Object.values`, y un motivo numérico (ej. `"2024"`) saltaría al principio rompiendo el orden por primera aparición. Se ordena por `createdAt` antes de agrupar, no por el orden que devuelve Firestore: en meses retroactivos todos los ingresos comparten `date` (`buildBackdatedTimestamp`) y el desempate cae a doc ID, así que el motivo mostrado por grupo salía del documento equivocado. La función quedó privada y con su interfaz local a `report.service.ts` (mismo criterio que `ServiceWithInstallment` en `payment-method-report.service.ts`) por tener un único consumidor — es el único sitio del bot que lista ingresos. Los totales del header dual y del balance no se tocaron: se calculan antes del bloque de detalle sobre el array crudo, así que quedan idénticos por construcción y no por cuidado manual. Su nombre incluye la moneda (`groupIncomesByReasonAndCurrency`) porque la moneda-en-la-clave es el invariante que impide sumar ARS con USD, y un nombre lo protege mejor que un párrafo de JSDoc.

**Gotcha heredado, ampliado por la auditoría**: el bloque de gastos vecino agrupa con `Record` y elige su `displayName` según el orden de Firestore, así que arrastra **los dos** latentes que este ticket evitó — el de claves *integer-like* y el del desempate por doc ID en meses retroactivos (el mismo bug que acá se corrigió como T1). Diferido como ticket aparte.

## 2026-08-24: Ingreso en USD sin conversión, y sin backfill de `currency` en producción

El registro de ingresos suma moneda (ARS/USD) al wizard existente, modelada como un campo `currency` único por documento (no un par `amountARS`/`amountUSD` como `CardStatement`) — cada ingreso ocurre en una sola moneda, a diferencia de un resumen de tarjeta que puede tener ambas. La conversión/venta de USD a ARS queda explícitamente fuera de alcance, para una etapa futura. Decisión explícita del usuario: no correr un backfill contra la colección `incomes` de producción para los documentos anteriores a este feature (sin campo `currency`) — `getMonthlyIncomes` ya los normaliza a `"ars"` en la lectura, así que no hace falta migrar datos; retomar si algún código nuevo llega a leer `incomes` sin pasar por ese normalizador. Nota para cuando se agregue una tercera moneda: `incomesTotalARS` (`report.service.ts`) filtra por `currency !== "usd"` en vez de `=== "ars"`, así que cualquier moneda nueva caería silenciosamente en el balde ARS — revisar ese filtro en ese momento.

## 2026-08-21: "Estado de impuestos" vive en su propio submenú "Impuestos", separado de "Servicios"

QA determinó que el nuevo reporte no debía convivir en Reportes → Servicios (como preveía el ticket original), sino en un submenú nuevo "Impuestos" paralelo a Balances/Pagos/Servicios — coherente con que Servicios e Impuestos ya son dominios separados en el resto del bot; breadcrumb y "← Volver" se ajustaron a `rep_impuestos`. El agrupamiento por estado de cuota (5 secciones, umbral de 7 días, formato de línea) se extrajo a `helpers/status-report.ts` (`buildStatusReportText`) en vez de clonar la lógica de "Estado de servicios", para que ambos reportes no puedan divergir. Los scripts de seed/restore usados para poblar el QA se borraron al cerrar el QA, mismo criterio que en ramas anteriores — no se versionan.

## 2026-08-04: "Resumen" en el doc-router registra un resumen nuevo, no adjunta a uno existente

El alcance se corrigió durante el diseño: en vez de adjuntar el PDF a un resumen existente, la opción "Resumen" del clasificador de documentos inicia el registro de un resumen **nuevo** — pregunta la tarjeta y entra al flujo de creación de siempre ya poblado (escena liviana nueva en vez de ampliar la escena de resúmenes existente), evitando tocar el archivo más grande del proyecto. Dos ajustes de QA quedaron aplicados a los dos flujos que comparten el selector de mes de resúmenes (el nuevo y "Añadir Resumen" desde el menú de tarjeta): se sacó el botón "Cancelar" (única salida: escribir "cancelar"), y los 3 botones de clasificación de documento pasan a una sola fila. Sin cambios en servicios ni índices de Firestore — ninguna query nueva.

## 2026-08-01: Al eliminar el selector de meses muerto, no se renombra el que queda

Con `buildTaxMonthKeyboard` (muerta) fuera, se decidió **no** renombrar `buildFilteredTaxMonthKeyboard` a ocupar el nombre libre: el prefijo `Filtered` describe lo que la función hace —filtra los meses que ya tienen cuota— y no meramente la distingue de la borrada, así que sobrevive por sí solo. Además el rename habría invalidado el criterio de aceptación del ticket (`grep buildTaxMonthKeyboard` → 0) y sumado 5 call sites de `tax.scene.ts` a un diff que de otro modo cabe en un archivo. Gotcha del cambio: `MONTH_NAMES` se importaba en `keyboards/tax.ts` **solo** para la función muerta, así que borrarla sin sanear el import deja un import sin uso — el ticket original no lo contemplaba.

## 2026-07-31: Convención TICKET.md instalada — decisiones de la implementación

Se decidió inglés como idioma del esquema de TICKET.md para este repo pese a que el patrón `kakebot-*` por defecto resuelve a español, por acuerdo explícito con Juan. La exclusión que desmarca `pr-audit` queda acotada a `.claude/rules/` (documentación) y no a todo `.claude/`, para que editar los propios hooks o `settings.json` siga invalidando una revisión de PR obsoleta. `commit-dream-check.js` pasó de `PostToolUse`/`Bash` (evento que nunca dispara porque Claude no corre `git commit`) a `UserPromptSubmit` con diff de SHA contra `dream-state.json`. De paso, `settings.example.json` dejó de usar el ritual `$PWD` + `sed` y pasó a ser un mirror byte-idéntico con `$CLAUDE_PROJECT_DIR`, evitando que el propio archivo de ejemplo cayera en el mismo bug de rutas que la convención buscaba prevenir.

## 2026-07-29: Merge de `main` a la rama de comprobantes de impuesto — criterio de resolución y QA post-merge

- **Conflictos**: solo `memory-decisions.md` y `memory-sessions.md`, ambos por "los dos lados agregaron entradas al principio". Criterio: **conservar todo**, bloque de main arriba (su entrada de "Estado de servicios" referencia a la de "Listado de entidades" como "el día anterior", así que ese orden relativo es obligatorio) y las de la rama abajo. Ningún archivo de código conflictuó.
- **Verificación semántica más allá del build**: main refactorizó `handlers/tax.ts` y `keyboards/tax.ts` a fondo (eliminó "Mis impuestos"), así que se cruzaron los callbacks estáticos de `keyboards/tax.ts` contra los handlers registrados — todos resuelven; `menu_mis_impuestos`/`tax_list` no quedaron referenciados. Los 8 callbacks `taxr_*` de la escena nueva intactos.
- **Punto de contacto real** entre las dos ramas: el fix de `getMonthLabel` de esta rama (`"Abril2026"` → `"Abril 2026"`) afecta 4 pantallas de impuestos, dos de ellas en el archivo que main refactorizó. Se verificaron las 4 en QA (ancho de botones en desktop y celular), no solo el compilado.
- **QA post-merge cerrada**: matriz de 33 casos en 4 bloques (feature de la rama / features de main / cruce del merge / estados vacíos). Todo OK excepto la sección "Pendientes" del reporte Estado de servicios, **inalcanzable por calendario** — el reporte solo trae cuotas del mes en curso y clasifica ahí las que vencen después de hoy+7 días; corriendo el 29 de julio es imposible. Decisión explícita del usuario: dejarla sin cubrir (comparte render y orden con "Próximos a vencer", que sí se validó) en vez de sembrar datos inconsistentes que ensuciarían otras pantallas.
- **Hallazgo lateral (H-05 en `TICKET.md`, ✅ resuelto el 2026-08-01 en `techDebt/remove-buildtaxmonthkeyboard-dead-code`)**: `buildTaxMonthKeyboard` (`keyboards/tax.ts:163`) es código muerto — los 4 selectores de mes usan `buildFilteredTaxMonthKeyboard`. Preexistente; armaba la etiqueta a mano con espacio, así que ya divergía de `getMonthLabel` antes del fix. Fuera de alcance, candidato a `/techdebt`.
- **Tooling de QA descartable**: el dataset de la matriz se sembró con scripts de seed/restore contra el emulador, borrados al cerrar el QA (mismo criterio que el `seed-qa-taxes.js` de la rama anterior — cumplen su propósito y no se versionan). Si hace falta rehacerlos, el patrón de seguridad que valió la pena fue: sondeo TCP al puerto del emulador antes de cualquier escritura, borrado de `GOOGLE_APPLICATION_CREDENTIALS`/`FIREBASE_CONFIG` del entorno para que no pueda escribir en producción, operaciones scopeadas por `telegramUserId`, y snapshot del estado previo que se escribe una sola vez y nunca se pisa al re-sembrar.

## 2026-07-29: "Listar servicios" migrado a Reportes → Servicios → "Estado de servicios"

- **Decisión**: el listado agrupado por estado de pago (Vencidos / Próximos a vencer / Pagados / Pendientes / Sin cuota), eliminado el día anterior junto con el submenú "Mis servicios" (ver entrada de decisión inmediatamente debajo), se recupera como reporte nuevo en `Reportes → Servicios → Estado de servicios` (`menu_service_status`), mirroreando el patrón standalone de "Métodos de pago" (`service-status-report.service.ts` + `.ts` handler, registro en `telegram.ts`).
- **Interactividad**: se mantiene de solo lectura (sin click-through a detalle por servicio), confirmado explícitamente por el usuario — coherente con que el detalle vive en la pantalla de cada servicio.
- **Bullet del submenú**: el nuevo bullet iguala el formato del bullet existente de "Métodos de pago" (negrita + `:`) en vez del formato documentado en `reports-menu.md` (`• Nombre — descripción`, texto plano) — decisión explícita del usuario para mantener las dos líneas del submenú visualmente iguales; el drift respecto a la convención documentada queda así, sin resolver.
- **Fix de wording durante la migración**: el texto original usaba "venció dd/mm" tanto para cuotas vencidas como para "Próximos a vencer"/"Pendientes"; se corrigió a "vence dd/mm" para las no vencidas — no es un cambio de comportamiento pedido, sino una corrección de claridad menor hecha al reconstruir la función desde cero.
- **Bug encontrado en QA**: `buildSection` ordenaba todas las secciones por `dueDate` incluso "Sin cuota" (`currentInstallment: null`), causando `TypeError: Cannot read properties of null`. Corregido con un parámetro `sortByDueDate` opt-in por sección.
- **Aplicado en**: `services/service-status-report.service.ts` (nuevo), `bot/handlers/service-status-report.ts` (nuevo), `bot/telegram.ts`, `bot/handlers/report-history.ts` (bullet + botón del submenú Servicios, y bullet del menú padre Reportes actualizado de "método de pago" a "estado y método de pago"), `reports-menu.md`. Build + lint limpios en todo momento; QA validado en botitio_testitoBot.
- **Auditoría post-implementación (`/audit-pr`)**: único hallazgo mayor — `buildSection` tomaba 4 parámetros posicionales, violando la convención de parámetros-objeto para funciones con más de 3 — corregido con `BuildSectionParams` local al archivo (mismo patrón que la interfaz local ya usada en `payment-method-report.service.ts`). Sin cambio de comportamiento; QA re-confirmada.

## 2026-07-29: Listado de entidades en el submenú raíz de Impuestos, Servicios y Tarjetas

- **Decisión**: cada submenú raíz muestra ahora, en un helper compartido (`buildNameListText`, con tope de 15 nombres), los nombres de las entidades registradas; se eliminan las pantallas intermedias "Mis impuestos"/"Mis servicios" y sus acciones útiles suben al raíz — el índice responde "¿existe?", el detalle vive en la pantalla de cada entidad.
- **Excepción**: "Ver como listado" de Tarjetas se conserva por decisión explícita del usuario, contra el criterio de aceptación original del ticket.
- **Auditoría técnica post-QA**: corrigió el tope de nombres recién mencionado y un crash preexistente (no introducido por esta feature) al invocar `/impuestos` como comando de texto; dejó deliberadamente afuera el escaping de Markdown en nombres de entidad (problema transversal al bot, candidato a ticket propio).
- **Aplicado en**: helpers, keyboards y handlers de impuestos/servicios/tarjetas. Build + lint limpios en todo momento.

## 2026-07-27: Comprobantes de impuesto desde el envío directo de archivo — paso de entidad en el doc-router + escena dedicada

- **Diseño**: al elegir "Comprobante" en el doc-router se agrega un paso nuevo — ¿a qué entidad pertenece? (Servicios/Impuestos) — en vez del tercer botón que pedía el ticket original; Impuestos entra a una escena nueva (`tax-receipt.scene.ts`) porque las dos escenas existentes eran service-céntrica o ya tenían un heurístico frágil que hubiera chocado. Los selectores muestran solo impuestos con cuotas pendientes y cuotas no pagadas, confirmando siempre ambos pasos aunque haya un solo candidato; una sola query cubre los dos selectores sin índice nuevo.
- **De paso** se corrigieron dos problemas de tooling (el hook de escenas bloqueaba editar flujos 100% teclado; los hooks de Claude Code solo corrían en el checkout de main, no en otros worktrees) y un bug heredado de formato de fecha.
- **QA cerrada**: dos hallazgos menores aceptados sin fix por ser bajo riesgo con un único usuario (UI obsoleta que podría re-marcar una cuota; falta de escaping de Markdown rompiendo un nombre de impuesto con `_`); una variante más severa del segundo (crash sin capturar, en un archivo fuera de esta rama) se derivó a un ticket propio en Trello.
- **Hallazgo de arquitectura** documentado en `wizard-scenes.md §7.3`: `scene.enter()` corre el composer de la escena antes que el step runner sobre el mismo update — causó un bug intermedio (aviso de reemplazo de archivo disparando también en la entrada) ya corregido.
- Build + lint limpios (125 warnings = baseline). QA cerrada.

## 2026-07-23: Desmarcar cuota de impuesto pagada — patrón "unmark", borrado en GCS, y decisión Conservar/Borrar en WizardScene

- **Feature**: botón "Marcar como no pagada" (renombrado de "Desmarcar como pagado" por QA) en el detalle de cuota de impuesto revierte `isPaid`/`paidAt`, acción inmediata sin confirmación (convención: yes/no solo para borrados irreversibles). Si la cuota tenía comprobante, sub-flujo Conservar/Borrar (borra también en GCS); "Marcar como pagado" saltea el prompt de adjuntar si la cuota ya tiene `receiptUrl` (espeja `service.ts`).
- **Primer patrón "unmark" del proyecto y primer borrado en GCS**: `unmarkTaxInstallmentAsPaid`/`clearTaxReceiptUrl` (tax.service.ts) y `deleteFromUrl` (storage.service.ts, simétrico a `downloadFromUrl`).
- **Reversa de diseño post-QA**: el sub-flujo Conservar/Borrar pasó de callbacks planos a vivir dentro de `taxScene` (`unpayDecision` en `TaxWizardState`, step `UNPAY_DECISION_STEP`) porque sin scene el texto libre caía al parser de gastos y los botones quedaban clickeables para siempre. Corregido de paso un choque de forma de estado con la entrada "solo comprobante" (`isReceiptOnlyEntry` necesitaba excluir `unpayDecision`).
- **Wording (2 rondas de QA)**: mensajes de contexto separados antes/después de la decisión; el mensaje final indica si se conservó o borró el comprobante; "Marcar como pagado" avisa explícitamente cuando ya había un comprobante cargado.
- **Refactor**: `renderTaxInstallmentDetail` perdió el parámetro `afterWrite` (sin más callers write-then-edit); nuevo helper compartido `buildTaxInstallmentDetailPayload` (keyboards/tax.ts) reutilizado por handler y escena; `buildBreadcrumb` deliberadamente fuera de `tax.scene.ts` (regla wizard-scenes.md §8.1). Duplicación entre `handleUnpayKeepReceipt`/`handleUnpayDeleteReceipt` extraída a `resolveUnpayDecision` (nombre ajustado desde la sugerencia original por el prefijo sancionado del hook `check-wizard-scene.js`).
- **Commit inicial de la rama incompleto**: quedó sin exportar `unmarkTaxInstallmentAsPaid`/`clearTaxReceiptUrl` (`tax.service.ts`) pese a que `handlers/tax.ts` y `tax.scene.ts` ya las importaban — el build no compilaba a partir de ese commit en soledad. Corregido en el commit siguiente, junto con el refactor de `resolveUnpayDecision`.
- **Aplicado en**: `types/telegraf-context.types.ts`, `keyboards/tax.ts`, `handlers/tax.ts`, `scenes/tax.scene.ts`, `tax.service.ts`, `storage.service.ts`. Alcance: solo detalle de Historial de impuestos. Build + lint limpios en todo momento.

## 2026-07-23: Auditoría post-QA de la rama — logging de fallos de edición, fix de `editOrReply`, corrección de drift de documentación, y follow-ups C+D resueltos

- **Bug + fix**: el fallback de `editOrReply` reenviaba el mismo payload que Telegram acababa de rechazar (garantizado a fallar igual ante Markdown malformado o teclado sobredimensionado) y ese `reply` no estaba en ningún try/catch — convertía un fallo recuperable de edición en excepción no atrapada **después** de un write ya commiteado. Reproducido en QA (`service.scene.ts:424`, servicio `Agua_Corriente`): write ok, edit falló, fallback falló idéntico, wizard trabado sin confirmación. **Fix**: nuevo helper privado `replyAfterFailedEdit` — reintenta el reply tal cual, si vuelve a fallar reintenta sin `parse_mode` (perder formato > perder el mensaje), y si eso también falla hace `log.error` y se rinde; nunca tira. Firma pública de `editOrReply` intacta (~16 call-sites sin cambios).
- **`replyOrEdit` deja de tragar en silencio**: ahora discrimina el motivo del fallo igual que `editOrReply` (reusa `getTelegramErrorText`) — solo `"message is not modified"` se ignora; cualquier otro motivo emite `log.warn` con `module`/`userId`/`reason`. Sin fallback a `ctx.reply` (esa sigue siendo la diferencia con `editOrReply`). Motivo: el catch vacío original volvía invisibles todos los fallos reales de edición en los 88 sitios migrados, sin rastro en logs.
- **Scope**: los demás hallazgos de la auditoría quedan fuera de esta rama, como follow-ups (detalle completo también en `TICKET.md`, gitignoreado — se resume acá para sobrevivir al borrado del worktree):
  - **A — Edit silencioso + cursor avanzado deja el wizard trabado.** ~14 sitios donde `replyOrEdit` renderiza un teclado y a continuación se hace `selectStep`/`next` (`card-stmt.scene.ts` 1015/1028/1050/1075/1117/1144, `service.scene.ts` 517/543, `invoice.scene.ts` 403/426/473, `categorize.scene.ts` 285/369, `tax.scene.ts` 437, `card-create.scene.ts` 159). Si el edit falla, el cursor avanza sobre un teclado que nunca se entregó y la única salida es escribir `cancelar`. Requiere decisión de diseño; priorizar con los datos del `log.warn` nuevo.
  - **B — Ampliar la superficie de enforcement.** `check-raw-edit-message.js` matchea solo `.editMessageText(` en `bot/handlers/` y `bot/scenes/`. Falta: cubrir `ctx.editMessageReplyMarkup` (uso vivo sin try/catch en `categorize.scene.ts:257`, `handleCatPg`); cubrir `bot/keyboards/`, `bot/middleware/`, `services/`; y resolver primero la laguna de prefijos de §2.2 (bloquea lo anterior).
  - **C — ✅ Resuelto (2026-07-23).** De los 3 helpers de render compartidos involucrados, solo uno tenía un único llamador (el caso a arreglar) y se migró directo a `editOrReply`; los otros dos son compartidos con navegación cosmética pura, así que se les agregó un parámetro booleano que switchea entre `replyOrEdit` (default, sin cambios para la navegación) y `editOrReply` (solo en los call-sites de escritura). Investigación previa (`PERSONA: Investigator`) confirmó el radio de impacto exacto antes de tocar código — el ticket original subestimaba que 2 de los 3 helpers tienen llamadores puramente cosméticos, no solo el caso write-then-render.
  - **D (menor) — ✅ Resuelto (documentado, 2026-07-23).** La premisa "hoy siempre se entra por callback" se verificó contra el código (el dispatcher central de texto libre no entra a esas escenas) y se documentó como invariante de hecho en `wizard-scenes.md`, con nota puntual en el sitio de código que la asume.
  - **E — No hay escaping de Markdown en ningún punto del bot** (causa raíz sistémica, reproducida en QA). Texto de usuario interpolado crudo con `parse_mode: "Markdown"` en `service.name`, `tax.name`, descripciones, categorías, banco de tarjeta — un `_`/`*`/`` ` ``/`[` sin cerrar rompe la pantalla, y como renombrar/eliminar cuelgan de esa misma pantalla, el registro queda inmanejable desde el bot. Requiere validar o escapar en el **input** (no solo el render) + helper `escapeMarkdown`/MarkdownV2 + migración de datos existentes.
  - **Bloqueo relacionado**: `check-wizard-scene.js` rechaza edición de `categorize.scene.ts` por dos funciones preexistentes (`loadUncategorizedGroups`, `skipCurrentItem`) sin prefijo sancionado — el reglamento §2.2 no contempla helpers compartidos que *ejecutan* una acción. Resolver esa laguna es prerequisito del ticket B.
- **Docs**: `workflow.md`/`hard-walls.md`/`CLAUDE.md` describían un flujo de deploy con scripts npm inexistentes (`deploy:test`, `deploy:prod`, `env:*`, `serve`); corregidos para reflejar el flujo real (`npm run go` + `scripts/switch-env.sh`). Detectado en una retrospectiva tras sugerir un deploy real innecesario para QA. Se formalizó también un checklist de sincronización de hooks entre worktree y repo principal en `hooks-error-log.md` (ya había recurrido 2 veces sin procedimiento).

## 2026-07-16: Regla de tres vías para ediciones de mensaje — `ctx.editMessageText` pelado prohibido en handlers y scenes

- **Decisión**: los 88 edits cosméticos restantes (15 archivos en `bot/handlers/` y `bot/scenes/`) migrados a `replyOrEdit`; regla de tres vías cerrada: write-then-edit → `editOrReply`; edit cosmético en callback → `replyOrEdit`; `ctx.editMessageText` pelado → prohibido. Exploración previa confirmó 88/88 cosméticos (cero write-then-edit pendientes).
- **Enforcement**: nuevo hook PreToolUse `check-raw-edit-message.js` bloquea `.editMessageText(` en `bot/handlers/` y `bot/scenes/`. Registrado en `settings.json` + `settings.example.json` + `hooks-error-log.md`.
- **Docs**: `wizard-scenes.md §9` reescrito (tabla de tres vías; §9.2 ya no prescribe el edit pelado; §9.3 documenta la semántica traga-todo de `replyOrEdit`; checklist §16 y tabla §12 actualizados); `conventions.md` (tabla de helpers, regla de tres vías, ejemplo Breadcrumb).
- **Excepción única**: loop de categorización (`services/category.service.ts`, `ctx.telegram.editMessageText` low-level por `chatId`/`messageId`, corre sin callback) — fuera de los paths guardeados.
- **Cambio de comportamiento deliberado** en `invoice.scene.ts`: un edit de progreso fallido ya no aborta el upload (antes el throw caía al catch del handler antes de subir el archivo).
- **Fuera de scope (candidato /techdebt)**: 3 paths write→`replyOrEdit` vía helpers de render compartidos con callers read-only (`service.ts` `showInstallmentDetail`/`showServiceActionView`, `tax.ts` `showTaxActionView`).

## 2026-07-15: Helper `editOrReply` (write-then-edit) + eliminación del subsistema de "cuota duplicada" (código inalcanzable)

- **Decisión**: nuevo helper `editOrReply` (superset resiliente de `replyOrEdit`, intacto) aplicado a los 16 sitios donde un write se confirma editando un mensaje, para que un fallo de edición no aborte el flujo tras persistir el dato. Los ~91 edits cosméticos restantes no se migran (sin write previo, ya cubierto por `wizard-scenes.md §9.4`).
- **Decisión**: se elimina por completo el subsistema de "cuota duplicada" en `service.scene.ts` (`if (existing)` en `stepHandleAmount`, `handleSkipDuplicate`, `handleReplaceDuplicate`, `buildDuplicateKeyboard`, `replaceInstallment`, campo `partialAmount` de `ServiceWizardState`) — investigación confirmó que es código inalcanzable: todo entry point al flujo `installment` ya filtra meses con cuota existente desde la decisión del 2026-05-21, así que `stepHandleAmount` nunca recibe un `selectedMonth` con cuota previa.
- **Motivo**: la auditoría de edits cosméticos encontró un caso oculto de bug (reemplazo de cuota duplicada) y lo arregló primero (commit `d89134a`); una investigación posterior determinó que la rama arreglada nunca se ejecuta en producción, por lo que el fix quedó superado por la eliminación completa (commit `b4a16c6`). El fix inicial no era incorrecto, solo innecesario.
- **No se toca**: `getInstallment` (`service.service.ts`) — sigue en uso por `invoice.scene.ts` y `handlers/service.ts`.
- **Aside**: el loop de categorización queda afuera del helper `editOrReply` (usa `ctx.telegram.editMessageText` de bajo nivel, incompatible) — follow-up en `/techdebt`.
- **Aplicado en**: `helpers/telegram.ts`, `bot/scenes/service.scene.ts`, `bot/keyboards/service.ts`, `services/service.service.ts`, `types/telegraf-context.types.ts`. Build + lint limpios en ambos cambios.

## 2026-07-13: "Marcar como pagado" de impuesto entra a la escena para validar el comprobante

- **Decisión**: `handleMarkAsPaid` (`tax.ts`), compartido por el botón directo del submenú y por Historial de cuotas, ahora entra a `TAX_SCENE_ID` al mostrar el prompt Omitir/Adjuntar en vez de un `ctx.reply()` suelto.
- **Motivo**: sin escena activa, texto libre en esa ventana caía en el parser global de gastos. Mismo patrón ya usado por `handleAttachReceipt` (`wizard-scenes.md §10.3`).

## 2026-07-10–11: Vencimiento por cuota reemplaza el "día estimado" del impuesto

- **Decisión**: se elimina `estimatedDueDay` de `Tax`; cada cuota pide su propio día de vencimiento (Mes → Monto → Día → ¿Pagada?) y "Cambiar vencimiento" pasa al detalle de la cuota (`tax_edit_due:{installmentId}`), validado contra su mes. El detalle del impuesto y la sección IMPUESTOS del reporte mensual muestran el vencimiento por cuota, igual que SERVICIOS/TARJETAS.
- **Motivo**: cada cuota puede vencer un día distinto al estimado; mantener `estimatedDueDay` como referencia resultó redundante. Los reportes ya usaban `dueDate` por cuota, no el campo eliminado.
- **Aplicado en**: `tax.scene.ts`, `tax.service.ts`, `keyboards/tax.ts` (nuevo helper `formatDueDateDayMonth` en `helpers/format.ts`), `handlers/tax.ts`, `report.service.ts`.

## 2026-07-03: Marcar resumen de tarjeta como pagado edita mensajes en lugar de crear nuevos

- **Decisión**: en el flujo de pago de resumen (`card-stmt.scene.ts` `stepInit` case `pay`), la confirmación y la pregunta de moneda editan el mensaje de opciones original (`ctx.editMessageText`, no reply nuevo). En la rama USD se edita primero a un contexto sin botones ("Estás por marcar como pagado el resumen · _mes · tarjeta_") y luego un `ctx.reply` nuevo lleva la pregunta de moneda + teclado; "Adjuntar" separa contexto (edita) e instrucciones (reply).
- **Motivo**: cumplir "nunca dos mensajes con botones activos"; espeja `service.ts` `handleMarkAsPaid`. Caso 1 (solo ARS) sin cambios.
- **Aplicado en**: `card.ts` (`handleMarkStatementAsPaid`: eliminado pre-edit) + `card-stmt.scene.ts` (`stepInit` case `pay` ARS/USD, `handlePayAttachARS`/`handlePayAttachUSD`).
## 2026-07-03: Vencimientos de hoy — buckets robustos y fechas ancladas a mediodía UTC

Los buckets de Próximos Vencimientos pasaron a ser ventanas de día contiguas (en vez de igualdad exacta a medianoche), para tolerar cualquier hora del día. Las fechas de vencimiento (servicio/impuesto/tarjeta) ahora se construyen con un helper `buildDueDate` anclado a mediodía UTC en vez de medianoche implícita del proceso, para que el día mostrado no dependa del huso horario del servidor. Aparte, se renombraron dos funciones internas (`showInstallmentDetailInScene`, `attachFile`) por exigencia de naming del hook de scenes.

## 2026-07-02: Sección "Vencen hoy" separada en lugar de fold-in al bucket "Próximos 3 días"

Las cuotas con `dueDate` de hoy se muestran en una sección dedicada "Vencen hoy" (bucket con límite inferior inclusivo) en vez de sumarse al bucket "Próximos 3 días" como pedía el TICKET.md original, por preferencia explícita del usuario de distinguir visualmente lo urgente. Aplicado en `groupIntoBuckets`/`BUCKETS` (`services/upcoming-dues.service.ts`); solo el primer bucket usa límite inclusivo para no duplicar ítems.

## 2026-07-02: Omitir comprobante ya adjunto al marcar cuota como pagada — retorno al origen, no a un destino único

- **Decisión**: si la cuota ya tiene `receiptUrl`, se omite la escena de comprobante y cada entry point vuelve a su propia pantalla de origen (`svc_pay` → detalle de la cuota vía `showInstallmentDetail`; `svc_pay_from` → menú de acciones del servicio vía `showServiceActionView`), en vez de forzar ambos a un único "menú de servicio" genérico como sugería el ticket original.
- **Motivo**: cada botón vive en una vista distinta; devolver al usuario a su origen es más consistente con la UX existente (patrón ya usado en `handleBackToServiceAction`) y evita perder contexto de navegación.
- **Aplicado en**: `handleMarkAsPaid` y `handleMarkAsPaidFromService` (`bot/handlers/service.ts`). TICKET.md actualizado para reflejar esta implementación real.

## 2026-06-14: Firebase CI/CD auth — WIF keyless en lugar de JSON key

- **Decisión**: Usar Workload Identity Federation (WIF) con `google-github-actions/auth@v2` en lugar de JSON service account key almacenado en GitHub Secrets.
- **Motivo**: WIF emite credenciales efímeras por job (minutos de vida); el JSON key es permanente hasta rotarlo manualmente, con mayor riesgo de exfiltración. Google lo recomienda explícitamente como alternativa a `FIREBASE_TOKEN` y al JSON key approach.
- **Aplicado en**: `deploy-functions.yml` y `deploy-indexes.yml` — parámetro `workload_identity_provider` + `service_account`. Pool ID `githuhb-actions`, provider ID `github-actions-oidc`, SA `firebase-adminsdk-fbsvc@kakebot-972c2.iam.gserviceaccount.com`. Project number: `603370624252`.
- **Update**: provider path almacenado como secret `WIF_PROVIDER` — valor completo: `projects/603370624252/locations/global/workloadIdentityPools/githuhb-actions/providers/github-actions-oidc`. IAM binding `roles/iam.workloadIdentityUser` agregado al SA manualmente vía gcloud.

## 2026-06-04: WizardScene §10.3 — escena no debe hacer leave() con teclado activo

- **Regla**: si el último output de un step o action handler es un teclado inline (o prompt de archivo que espera foto), el scene debe permanecer activo (`selectStep(GUARD_STEP)` o entrando al scene desde afuera). Llamar `scene.leave()` antes de recibir la respuesta del usuario hace que el próximo input caiga al handler global.
- **Aplicado en**: `service.scene.ts` — `handleMarkAsPaid`/`handleMarkAsPaidFromService` entran al scene directamente en lugar de mostrar el prompt de comprobante suelto y salir.
- **Documentado en**: `shared/wizard-scenes.md §10.3` (commit 4a)

## 2026-05-29: Oleada B (factura + comprobante + categorización) — diagnóstico y decisiones de diseño

Investigación previa a la migración de la oleada más grande. Hallazgos y decisiones:

### Decisiones tomadas
- **invoice + comprobante = UNA escena (`invoice.scene.ts`) con dos rutas** vía `entryArgs { flow: "invoice" | "receipt" }`. Son código gemelo (picker → mes → día → monto → adjuntar; comprobante además marca cuota pagada). `stepInit` ramifica según `flow` y según si hay servicios. Cumple literalmente el ticket.
- **Categorización SÍ se migra a WizardScene**, pese a que el modelo de cursor casi no aplica (es un loop con edición in-place de un único mensaje, no pasos lineales). Será ~2 steps con la lógica en `scene.action` + un text-guard. Es el punto más frágil de la oleada.

### Hechos verificados (trazado de consumidores)
- `pendingFileId`/`pendingFileType` solo los consumen el bridge (`doc-router.scene`), `invoice.ts`, `receipt-direct.ts` y `photo.ts` (los 4 dentro de la oleada) → **eliminables al terminar**. `isNewService` y `attach*ToInstallment` ídem (solo `text.ts` + sus archivos).
- **RIESGO CRÍTICO**: `getMonthLabel` se exporta desde `invoice.ts:198` y lo importa `service.ts:45`. Borrar `invoice.ts` rompe `service.ts`. **Mover `getMonthLabel` a `helpers/format.ts` ANTES de borrar el handler.**
- Categorización está totalmente desacoplada del bridge (se entra por `/categorizar` y `menu_categorizar`, nunca por foto). Eliminar `pendingFile*` no depende de ella → su migración es ortogonal a invoice/comp.
- Bug preexistente: `invoice_awaiting_service/month` y `comp_awaiting_service/month` no tienen text-guard en `text.ts`; escribir durante esos teclados cae al parser de gastos. La migración a `stepGuardX` lo corrige.
- Categorización depende de 8 campos de `Session` exclusivos (`pendingDescs`, `currentDesc`, `currentDisplayName`, `currentTotalAmount`, `currentPage`, `messageId`, `chatId`, `sessionExpenses`); `finishCategorizingFlow` re-consulta Firestore al terminar para reiniciar el loop.
- Sub-types a eliminar al final (orden del reglamento §16): `InvoiceSessionState`, `ReceiptSessionState`, `CategorySessionState`.

## 2026-05-28: Reglamento de WizardScenes — estandarización para migración masiva

Reglamento dedicado en `shared/wizard-scenes.md` + hook estructural `check-wizard-scene.js`. Establece el estándar único para crear y migrar `Scenes.WizardScene` de Telegraf, antes de iniciar las migraciones masivas de los 9 flujos pendientes (servicios, tarjetas, facturas, comprobantes, gastos, bulk, categorización, doc router, reporte retroactivo).

### Decisiones tomadas
- **Gold standard estructural**: `tax.scene.ts` es el baseline (logging, cursor guards explícitos, multi-entry con `entryArgs`, naming con prefijo `step*`/`handle*`). `income.scene.ts` quedó como deuda técnica → refactorizado en esta misma sesión para cumplir.
- **Naming de steps**: prefijo `step*` obligatorio (`stepInit`, `stepHandleX`, `stepGuardX`). Action handlers: `handle*`. Esto distingue visualmente roles dentro del archivo.
- **Cursor guards en función separada**: cada step que termina mostrando teclado tiene un `stepGuardX` dedicado a continuación. Prohibido el patrón inline `if (state.field) { reprompt; return; }` (deuda técnica de income.scene corregida).
- **Breadcrumbs prohibidos dentro de steps del scene**: una vez que el usuario entra al wizard, ya se comprometió al flujo; mostrar la jerarquía en cada paso es ruido visual sin valor de navegación. Breadcrumbs son para árboles de decisión antes del commit, no dentro de él.
- **Excepción permitida**: el handler externo que invoca `ctx.scene.enter(...)` puede usar `editMessageText` con breadcrumb + mensaje de contexto justo antes de entrar (cierre del menú + apertura del flujo). Aplicado en `handleAddTax`, `handleRegisterInstallment`.
- **Enforcement**: hook PreToolUse `check-wizard-scene.js` valida estructura mínima (imports obligatorios, SCENE_ID exportado con sufijo `-wizard`, CANCEL_REGEX canónico, scene.hears/on registrados, repromptCurrentStep presente, naming de async functions). Lo semántico (logging en catches, breadcrumbs internos, parse_mode con asteriscos) queda al checklist humano del reglamento.
- **Ubicación del reglamento**: archivo dedicado `shared/wizard-scenes.md` (no expansion de conventions.md). 3 secciones legacy de WizardScene removidas de conventions.md y reemplazadas por puntero.
- **Orden de migración masiva**: validar primero (refactor income + cleanup tax = esta sesión) → simples (expense, bulk, doc-router) → medios (invoice, receipt-direct, categorize) → complejos (service, card-create, card-stmt). Cada PR por dominio, con build + lint + deploy a botitio_testitoBot + verificación manual.
- **`scene.leave()` ordering**: mensaje final ANTES de `leave()` en salida normal. Excepción permitida en validación de state corrupto (ambos órdenes aceptables si es consistente dentro del scene).
- **Try/catch + logging estructurado**: obligatorio en operaciones I/O. `log.error(message, error, { module: "[domain].scene", userId })`. El catch no llama `leave()` para permitir reintento.

### Archivos creados/modificados
- **NUEVO**: `.claude/rules/shared/wizard-scenes.md` (16 secciones + checklist pre-PR)
- **NUEVO**: `.claude/hooks/check-wizard-scene.js` (8 chequeos estructurales)
- **EDIT**: `.claude/rules/shared/conventions.md` (puntero a wizard-scenes.md)
- **EDIT**: `CLAUDE.md` (fila en tabla de rules)
- **EDIT**: `.claude/settings.json` + `.claude/settings.example.json` (registro del hook)
- **EDIT**: `.claude/hooks-error-log.md` (documentación del hook)
- **REFACTOR**: `functions/src/bot/scenes/income.scene.ts` (step naming + stepGuardConfirm extraído + logging + leave ordering)
- **CLEANUP**: `functions/src/bot/scenes/tax.scene.ts` (removidos 5 breadcrumbs internos + import sin uso + duplicación de mensaje en stepInit)
- **EDIT**: `functions/src/bot/handlers/tax.ts` (breadcrumb pre-scene agregado a `handleAddTax`)

---

## 2026-05-27: WizardScene — Mensaje de contexto pre-escena y selector de mes integrado

- **Decisión**: El mensaje de contexto de entrada ("Vas a registrar una nueva cuota para...") se muestra desde el handler global (antes de `scene.enter`), no desde `stepInit`
- **Motivo**: `stepInit` ya tiene que enviar el selector de mes como nuevo mensaje; mostrar el contexto desde el handler global permite editar el mensaje que contenía el botón y luego iniciar el scene limpiamente
- **Decisión**: El selector de mes para "Nueva cuota" en impuesto existente es un paso dentro del WizardScene (step 0), no un paso previo manejado externamente
- **Motivo**: mantiene toda la lógica del flujo cohesiva en la escena; simplifica `handleRegisterInstallment` a solo contexto + `scene.enter`
- **Decisión**: No hay botón "Volver" en el selector de meses; la única salida es escribir `cancelar`
- **Motivo**: elimina la necesidad del `tax_back_tax` en el scene y del doble `answerCbQuery` que causaba el bug de botón sin efecto

## 2026-05-26: Migración WizardScene — Flujo de tarjeta separado en dos escenas

- **Decisión**: `card.scene.ts` se divide en dos escenas independientes: `card-create.scene.ts` (creación de tarjeta: banco → procesador → dígitos → expiry → confirm) y `card-stmt.scene.ts` (resumen: currency → ARS → USD opcional → día → confirm + flujos de edición ARS/USD/día y pago con TCV/receipts)
- **Motivo**: una sola escena con `flowType` branching para 13 estados sería difícil de leer y mantener; escenas separadas son autónomas y más fáciles de testear

## 2026-05-25: Adoptar Telegraf WizardScene en lugar de WizardFlow custom

### Decisiones tomadas
- **Camino B completado**: flujo de ingresos migrado a `Scenes.WizardScene` nativo como POC; los archivos `wizard.service.ts` y `wizard.types.ts` del custom WizardFlow fueron eliminados
- **Store Firestore obligatorio**: colección `telegraf_sessions` (separada de `sessions` legacy) — requerido por el runtime stateless de Cloud Functions; `getSessionKey = ctx.from?.id.toString()`
- **Normativa WizardScene — input inválido**: siempre enviar (1) mensaje de contexto + (2) repetición completa del paso actual (texto + teclado); nunca re-mostrar solo el teclado sin contexto; documentado en `conventions.md`
- Migración masiva completada (9 dominios, junio 2026); `session.service.ts` y `SessionState` eliminados

---

## 2026-04-28: Diseño del flujo multicurrency en comprobantes de resúmenes de tarjeta

### Decisiones tomadas
- **Schema**: `paymentReceiptUrl` → `receiptUrlARS` + `receiptUrlUSD` (campos separados en Firestore); `exchangeRate` guardado al momento del pago
- **Flujo secuencial**: al marcar como pagado, se pide ARS primero → luego USD (no simultáneo); `hasUSD` codificado en el callback `card_stmt_pay_ars_skip:{id}:{0|1}` para evitar re-fetch
- **TCV requerido si hay USD**: si `amountUSD > 0`, el pago no se registra hasta recibir el TCV (text.ts, Commit 2)
- **Submenú Comprobantes**: botón dedicado en el detalle del resumen → pantalla separada con Resumen PDF + ARS + USD; mantiene separación entre el PDF bancario y los comprobantes de pago
- **Comprobantes desde historial vs flujo de pago**: adjuntar desde historial usa `statementAmountUSD: 0` en session para suprimir el prompt USD; adjuntar desde flujo de pago usa el valor real de `amountUSD`

---

## 2026-04-08: Params objects + destructuring en firma (incluye migración de tipos por entidad)

### Reglas activas
- **Arquitectura de tipos**: Cada entidad tiene `types/[entidad].types.ts`; `types/index.ts` congelado para nuevas interfaces
- **Destructuring en firma**: SIEMPRE destructurar en la firma, NUNCA `const { x } = params` en el cuerpo
- **Tipos inline prohibidos**: NUNCA `}: { x: string }`; usar interfaces nombradas en `types/[entidad].types.ts`
- **Interfaces de parámetros**: patrón `[Func]Params` (e.g., `SaveExpenseParams`)

### Archivos de tipos creados
- `types/category.types.ts`, `types/service.types.ts`, `types/card.types.ts`, `types/storage.types.ts`
- Interfaces agregadas a: `types/tax.types.ts`, `types/expense.types.ts`, `types/income.types.ts`, `types/report.types.ts`

### Enforcement
- Hook PreToolUse: `.claude/hooks/check-param-patterns.js` — detecta body destructuring e inline types, exit 2 si violación

---

## 2026-04-06: Report history + retroactive registration
- Reportes menu → Mes actual | Ver anteriores → year/month selector → report/expense/income
- Back navigation: when only 1 year has data, `showMonthSelector` receives `backCallback="menu_reportes"`
- `buildBackdatedTimestamp(yearMonth)` in `helpers/format.ts` — last day of month at 20:00 UTC (17:00 ART)
- `getPastMonthsWithData(userId)` in `report.service.ts` — single-field Firestore queries (no composite index needed)
- `reportMonth?: string` field in `Session` — preserved through income flow via `{ ...session, ... }` spread

## 2026-04-06: Never create duplicate helpers — mandatory pre-check rule
- ALWAYS search `functions/src/helpers/` before writing any new helper
- Known helpers table in `shared/conventions.md` (must be updated when adding new helpers)
- Breadcrumb separator is ` / ` (not ` > `), output is `<i>path</i>\n\n` (italic HTML) — requires `parse_mode: "HTML"`

## 2026-04-03: Environment secrets automation — .pending-secrets registry + GCS_BUCKET resolution
- **Registry system**: `scripts/.pending-secrets` lists variable names pending sync (no values)
- **Sync command**: `npm run go → Prod → Sync secrets` reads registry, applies gcloud commands, clears file
- **GCS_BUCKET correcto**: `kakebot-972c2.firebasestorage.app` (no `kakebot-972c2`)
- **Lección clave**: GitHub Repository Secrets es lo que llega a producción, no `.env.prod`. Ambos deben estar en sync.
- Hard wall in `core/hard-walls.md`: NEVER forget to update `.pending-secrets` after changing `.env.prod`
- Workflow step 4 in `shared/workflow.md`: Verify & Sync secrets BEFORE deploy

## 2026-04-02: Type safety — named types, no `as` casts except at extraction boundaries
- All domain literal unions must be exported as named types (never inline)
- `as` casts allowed only at extraction boundaries (Telegraf regex match), never at point of use
- (Session/SessionState types and type guards removed — migración a WizardScene completada en junio 2026)

## 2026-03-08: JSDoc required on all functions
- JSDoc required on ALL functions (new or modified), not just exported ones
- Single-line summary sufficient for self-explanatory signatures
- Add `@param` / `@return` when purpose or contract is non-obvious

## 2026-03-01: Bot message format
- Free text input: "Panaderia 238130" (description + amount)
- Bot parses and asks for confirmation with inline buttons
- Categories assigned AFTER recording, not during

## 2026-03-01: Subcategories are dynamic
- The expense description becomes the subcategory automatically
- Normalized (lowercase) for grouping: "Panaderia" → "panaderia"
- If same normalizedDesc seen again, amounts accumulate in reports
