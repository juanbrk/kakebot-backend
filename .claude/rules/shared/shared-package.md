# Código compartido — `functions/src/shared/`

Fuente única de lo que el bot y la web (repo `kakebot-frontend`) necesitan igual: las shapes de
los documentos de Firestore y los helpers de plata. El bot lo importa como código fuente; la web
lo instala como paquete `@juanbrk/kakebot-shared`.

## Qué va y qué no

| Va en `shared/` | Queda en el bot |
|---|---|
| Shapes de documentos de Firestore (`shared/types/[entidad].types.ts`): `Expense`, `Income`, `Service`, `ServiceInstallment`, `Tax`, `TaxInstallment`, `CreditCard`, `CardStatement`, `UsdSale`, `Category`, `SubcategoryMapping` | `*Params` de services y keyboards (`types/[entidad].types.ts`) |
| Uniones de dominio que se guardan: `IncomeCurrency`, `ServicePaymentMethod`, `CreditCardProcessor`, `UsdPaymentCurrency`, `CategoryType` | Uniones de pantalla que no se guardan (`StatementCurrency`, `PendingFileType`) |
| `FirestoreTimestamp` | Session, WizardState, `KakebotContext` y todo lo de Telegraf |
| Helpers de plata (`shared/helpers/`): `parseArgentineAmount` (`parse-amount.ts`), `formatARS` y `formatUSD` (`currency.ts`) | Helpers que arman texto de Telegram o usan Firestore: `parseExpenseMessage`, `formatIncomeAmount`, `escapeHtml`, `buildBackdatedTimestamp`, … (`helpers/`) |
| | Salidas de reportes armadas para Telegram (`MonthlyReport`, `UpcomingDue*`) |

Regla: si la web lo lee de Firestore o lo necesita para calcular igual que el bot, va en `shared/`.
Si solo existe por Telegram, una escena o un service del bot, no.

## Pureza

`shared/` solo importa desde sí misma: nada de `firebase-admin`, `firebase-functions`, Telegraf,
`date-fns`, el alias `@/` ni archivos de `src/` fuera de `shared/`. Tampoco globals ambientales
(`FirebaseFirestore.*`, `Buffer`): la web corre en el navegador.

## Fechas: `FirestoreTimestamp`

Las shapes usan `FirestoreTimestamp` (`shared/types/timestamp.types.ts`), una interfaz estructural
(`seconds`, `nanoseconds`, `toDate()`, `toMillis()`). El `Timestamp` de firebase-admin y el del SDK
web la cumplen sin casts. Una función del bot que solo lee una fecha recibe `FirestoreTimestamp`,
no `admin.firestore.Timestamp`. Los `*Params` que escriben una fecha nueva siguen usando el de admin.

## Cómo importa el bot

- Ruta relativa al archivo puntual: `import { Service } from "../shared/types/service.types";`.
- Nunca el barrel `shared/index.ts` (es la API pública del paquete) ni el alias `@/`.
- Sin re-exports de compatibilidad desde `types/`: cada import apunta directo a `shared/`.

## Helpers compartidos

- Funciones puras: sin `Date.now()` escondido, sin Firestore. Si necesitan una fecha, la reciben
  como `Date` o `"YYYY-MM"`, nunca como Timestamp de un SDK.
- Test al lado (`shared/helpers/currency.test.ts`), mismas reglas que `testing.md`. Solo pueden
  importar `vitest` además de `shared/`.
- Un helper del bot que necesita uno compartido lo importa de `shared/helpers/`; no se re-exporta
  desde `helpers/`.
- `toLocaleString("es-AR")` sale de los datos ICU del runtime: Node y los navegadores pueden agrupar
  distinto los montos de 4 dígitos. Los tests usan montos de 5+ dígitos (`testing.md` §Montos).

## Agregar o cambiar un tipo compartido

1. Editar `shared/types/[entidad].types.ts` (crear el archivo si la entidad es nueva).
2. Un campo que los documentos viejos no tienen va opcional, o con JSDoc que diga cómo leer el
   faltante (ej. `Income.currency` → `"ars"`): la web no comparte la normalización del bot.
