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
| Helpers de plata (`shared/helpers/`): `parseArgentineAmount` (`parse-amount.ts`), `formatARS` y `formatUSD` (`currency.ts`), `readIncomeCurrency` (`income-currency.ts`) | Helpers que arman texto de Telegram o usan Firestore: `parseExpenseMessage`, `formatIncomeAmount`, `escapeHtml`, `buildBackdatedTimestamp`, … (`helpers/`) |
| | Salidas de reportes armadas para Telegram (`MonthlyReport`, `UpcomingDue*`) |

Regla: si la web lo lee de Firestore o lo necesita para calcular igual que el bot, va en `shared/`.
Si solo existe por Telegram, una escena o un service del bot, no.

## Pureza

`shared/` solo importa desde sí misma: nada de `firebase-admin`, `firebase-functions`, Telegraf,
`date-fns`, el alias `@/` ni archivos de `src/` fuera de `shared/`. Tampoco globals ambientales
(`FirebaseFirestore.*`, `Buffer`): la web corre en el navegador.

Lo hace cumplir `npm run lint` con un override de `.eslintrc.js` para `src/shared/**`:

| Regla | Bloquea |
|---|---|
| `import/no-restricted-paths` | Rutas relativas que salen de `shared/` (`../../helpers/format`) |
| `@typescript-eslint/no-restricted-imports` | Paquetes (`firebase-admin`, `telegraf`, `@google-cloud/*`) y el alias `@/`; en `*.test.ts` deja pasar solo `vitest` |

Los globals ambientales no son imports y ESLint no los ve. Esa parte la cubre el build del paquete
(`tsconfig.shared.json` con `types: []`).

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

## Build del paquete

`npm run build:shared` (desde `functions/`, corre `scripts/build-shared.js`) arma el paquete en
`functions/dist-shared/`. Esa carpeta la ignoran git, ESLint y el deploy de Firebase.

| Paso | Qué hace |
|---|---|
| 1 | Borra `dist-shared/` |
| 2 | Compila con `tsconfig.shared.json`: solo `src/shared/`, sin tests, CommonJS + `.d.ts`, `types: []` (un global de Node o de Firestore no compila) |
| 3 | Copia `package.shared.json` como `dist-shared/package.json` (nombre, versión, registry de GitHub Packages) |
| 4 | Revisa los `.js` y `.d.ts` compilados: cualquier import que no sea relativo corta el build |
| 5 | Carga el paquete y prueba `formatARS`, `formatUSD` y `parseArgentineAmount` |

- `shared/index.ts` es la API pública del paquete: un archivo nuevo en `shared/` se agrega ahí.
  El bot no lo importa.
- `tsconfig.shared.json` no extiende `tsconfig.json` a propósito: así no hereda los `@types` de
  Node ni el alias `@/`.
- CI (`ci.yml`) corre `build:shared` en cada push de rama; `publish-shared.yml` lo publica desde
  `main` (§Publicación).

## Agregar o cambiar un tipo compartido

1. Editar `shared/types/[entidad].types.ts`. Si la entidad es nueva, crear el archivo y sumarlo a
   `shared/index.ts`.
2. Un campo que los documentos viejos no tienen va **opcional** (`?`), nunca obligatorio con un
   JSDoc que explique el faltante: la web castea `doc.data()` al tipo y TypeScript no le avisaría.
   Si el faltante tiene un valor por defecto, la lectura va en un helper de `shared/helpers/` que
   usan el bot y la web (ej. `Income.currency` → `readIncomeCurrency`, `"ars"` si falta).
3. Subir `version` en `functions/package.shared.json` en el mismo PR (ver §Publicación).

## Publicación

`.github/workflows/publish-shared.yml` corre en push a `main` que toque `src/shared/`,
`package.shared.json`, `tsconfig.shared.json`, `scripts/build-shared.js` o el propio workflow, y a
mano (`workflow_dispatch`, solo desde `main`). Hace test → `build:shared` → `npm view` de la versión
→ `npm publish` desde `dist-shared/`, autenticado con el `GITHUB_TOKEN` del job (`packages: write`).

- **Publica solo si la versión no existe en el registro.** El chequeo compara la salida de
  `npm view`, no el exit code: con npm 11 "falta la versión", "falta el paquete" (primer publish) y
  un error de auth salen todos con exit 1. Si la versión ya está, el job queda verde con un warning
  `¿faltó subir version?`.
- **Bump manual, sin changesets.** Todo cambio en un archivo de `src/shared/` que no sea test sube
  `version` en `package.shared.json` en el mismo PR. Mientras sea `0.x`: patch para un fix o un
  campo opcional nuevo, minor para algo que la web tiene que adaptar (campo renombrado, borrado o que
  pasa a obligatorio). Un cambio solo de tests no sube versión.
- Una versión publicada no se puede pisar: arreglar un publish roto es otro bump.
- El `repository` de `package.shared.json` tiene que apuntar a este repo; si no, el `GITHUB_TOKEN`
  no puede publicar (403).

## Functions callable — `shared/callable/`

Todavía no existe ninguna (solo el webhook `bot`). La primera suma sus tipos en
`shared/callable/[nombre].types.ts`: `[Nombre]Request` y `[Nombre]Response`, exportados desde
`shared/index.ts`. La function los importa como fuente y la web desde el paquete, así que los dos
lados del contrato salen del mismo archivo.

## Impacto en la web (`kakebot-frontend`)

- **Versión exacta, sin `^`**: `"@juanbrk/kakebot-shared": "0.1.0"`. En `0.x` un minor puede romper,
  y la web sube de versión a propósito cuando adapta su código.
- **GitHub Packages pide token incluso para leer un paquete público.** La web lleva un `.npmrc`
  commiteado que lee el token de una variable de entorno, nunca el token mismo:
  ```
  @juanbrk:registry=https://npm.pkg.github.com
  //npm.pkg.github.com/:_authToken=${NODE_AUTH_TOKEN}
  ```
- Local y en el build del hosting: PAT **classic** con `read:packages` en `NODE_AUTH_TOKEN`.
- CI de `kakebot-frontend`: alcanza su propio `GITHUB_TOKEN` (`packages: read`) si el paquete le da
  acceso — en GitHub, paquete → Package settings → **Manage Actions access** → agregar
  `kakebot-frontend`.
- `toLocaleString("es-AR")` puede agrupar distinto los montos de 4 dígitos en cada navegador: la web
  no hace asserts sobre ese formato.
