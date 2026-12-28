# Decisiones vigentes — índice

Una línea por decisión vigente que no vive ya en otro archivo de `rules/`. Detalle y motivo: la entrada con la misma fecha en `.claude/memory/memory-decisions.md` (leer solo cuando se toca ese tema).
Decisión nueva → entrada completa allá + una línea acá. Decisión superada → se borra su línea.

- **2026-12-18** Familias T1+T2: contexto `ctx.kakebotUser`/`ctx.family`; `familyId`/`createdByUserId` opcionales vía `FamilyOwnedFields`; creates reciben `WriteActor`; flag de acceso en `app_config/access` (falta = cerrado); migración con `tsx` en `functions/scripts-ts/` (prod exige `--confirm-backup`); `getWriteActor` en `services/`, falla sin usuario; el backfill migra `categories` entera (no tiene `telegramUserId`); `golden:verify` compara en el huso del golden y los meses nuevos no cuentan como diferencia; acceso falla cerrado (solo `"open"` abre, error de lectura = cerrado), payload de `/start` ignorado hasta T3, secreto del webhook vacío rechaza todo y `set-webhook.sh` es el único que lo registra (`--check` corta el deploy; ver `environment-secrets.md`); usuario sin familia = ignorado con `log.error`, error al leer `users` se propaga a `bot.catch`.
- **2026-12-17** Shapes de Firestore y helpers de plata en `functions/src/shared/` (bot importa fuente, web instala paquete); fechas como `FirestoreTimestamp` estructural; CI publica solo si la versión no existe, bump manual sin changesets, web con versión exacta; campo que falta en docs viejos va opcional (`Income.currency` → `readIncomeCurrency`, `"ars"` si falta). Reglas en `shared/shared-package.md`.
- **2026-12-12** `/audit-pr` revisa contra `.claude/review-checklist.md` (actualizarlo cuando cambia una regla que los hooks no ven); personas: 4, fuente única `~/.claude/commands/`.
- **2026-12-07** Tests con Vitest solo para helpers puros (lógica de negocio → `helpers/`); excluidos del build vía `tsconfig.build.json`, no de `tsconfig.json`; gate solo en GitHub Actions; Node 22 en `.nvmrc`. Reglas en `shared/testing.md`.
- **2026-10-19** Detalle del reporte mensual: VENTA DE USD solo con el total; ver cada venta queda para un acceso propio.
- **2026-09-28** Adjuntar factura/comprobante directo: siempre selector de mes (actual + 2, sin el archivo del flujo); un solo selector vigente (`monthPickerMessageId`); en `invoice.scene.ts` los guards de mes no reenvían el teclado (excepción a `wizard-scenes.md` §3).
- **2026-09-09** "Marcar como pagado" en detalle de tarjeta reusa `card_stmt_pay:`; va en fila 2 (irreversible, sin unmark).
- **2026-09-07** Resultado del mes suma la venta de USD; la línea VENTA DE USD se arma a mano, no con `buildUsdSuffix`.
- **2026-08-28** `/ventausd` → colección `usd_sales`; sufijos bimonetarios concatenados con `buildUsdSuffix`; piso USD 500 solo para lecturas inferidas.
- **2026-08-26** INGRESOS agrupados en lectura por motivo + moneda, con `Map` y orden por `createdAt`.
- **2026-08-24** Ingreso con campo `currency` único, sin backfill (normaliza en lectura); `currency !== "usd"` atrapa una tercera moneda.
- **2026-08-21** "Estado de impuestos" en submenú propio; agrupamiento compartido en `buildStatusReportText`.
- **2026-08-04** "Resumen" del doc-router registra un resumen nuevo; su selector de mes no tiene "Cancelar".
- **2026-08-01** No renombrar `buildFilteredTaxMonthKeyboard`.
- **2026-07-29** "Estado de servicios" es de solo lectura, sin click-through por servicio.
- **2026-07-27** Comprobante por envío directo: paso Servicios/Impuestos en el doc-router; impuestos van a `tax-receipt.scene`.
- **2026-07-23** "Marcar como no pagada" es inmediata; Conservar/Borrar comprobante vive dentro de `taxScene` y borra en GCS.
- **2026-07-15** Subsistema de "cuota duplicada" eliminado: los entry points ya filtran meses con cuota. No reintroducirlo.
- **2026-07-13** "Marcar como pagado" de impuesto entra a `TAX_SCENE_ID` para capturar el comprobante.
- **2026-07-10** Vencimiento por cuota (no hay `estimatedDueDay`); "Cambiar vencimiento" vive en el detalle de la cuota.
- **2026-07-03** Nunca dos mensajes con botones activos: el pago de resumen edita el mensaje de opciones.
- **2026-07-03** Fechas de vencimiento con `buildDueDate` (mediodía UTC); buckets por ventana de día.
- **2026-07-02** Próximos Vencimientos: sección "Vencen hoy" separada.
- **2026-07-02** Cuota con `receiptUrl` saltea el prompt de comprobante; cada entry point vuelve a su origen.
- **2026-06-14** CI se autentica con WIF keyless (secret `WIF_PROVIDER`), nunca con JSON key.
- **2026-05-27** Mensaje de contexto pre-escena lo manda el handler global; el selector de mes dentro de la escena no tiene "Volver".
- **2026-05-26** Tarjetas en dos escenas: `card-create` y `card-stmt`.
- **2026-04-28** Comprobantes de resumen: `receiptUrlARS`/`receiptUrlUSD` + `exchangeRate`; primero ARS, después USD; con USD, TCV obligatorio.
- **2026-04-06** Registro retroactivo con `buildBackdatedTimestamp`.
- **2026-03-01** Categoría se asigna después de registrar; la descripción normalizada es la subcategoría.
