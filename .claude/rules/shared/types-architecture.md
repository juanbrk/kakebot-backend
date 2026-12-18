# Types Architecture

## Principio

Cada entidad de dominio tiene su propio archivo de tipos. Nunca agregar interfaces
nuevas a `types/index.ts`.

## Estructura

Dos carpetas, según quién usa el tipo:

```
functions/src/shared/types/   # Shapes de documentos de Firestore + uniones que se guardan
                              # (compartidas con la web — ver shared-package.md)
  expense.types.ts            # Expense
  service.types.ts            # Service, ServiceInstallment, ServicePaymentMethod
  timestamp.types.ts          # FirestoreTimestamp
  ...

functions/src/types/          # Solo del bot: Params, WizardState, Telegraf, reportes
  expense.types.ts            # BulkExpenseEntry, SaveExpenseParams
  service.types.ts            # SaveInstallmentParams, Build*KeyboardParams
  telegraf-context.types.ts   # KakebotContext, *WizardState
  index.ts                    # Tipos legacy — congelado
```

El mismo nombre de archivo puede existir en las dos carpetas: `shared/types/service.types.ts`
tiene el documento, `types/service.types.ts` los Params que lo crean o lo muestran.

## Reglas

### Archivos nuevos
- Shape de un documento de Firestore, o unión que se guarda → `shared/types/[entidad].types.ts`
  (`shared-package.md`)
- Todo lo demás (Params, estado de escena, tipos de Telegraf) → `types/[entidad].types.ts`
- Naming: `expense.types.ts`, `income.types.ts`, `card.types.ts`, etc.
- Si no existe el archivo de la entidad, crearlo

### `types/index.ts` — congelado
- **No agregar nada nuevo aquí**
- Las interfaces existentes se migran gradualmente cuando se toca el archivo relevante
- Sin re-exports de compatibilidad — actualizar el import directamente

### Interfaces de parámetros
- Siguen el patrón `[NombreFuncion]Params` (e.g., `SaveExpenseParams`, `ShowMonthSelectorParams`)
- Van en el archivo de tipos de la entidad que representan
- Se exportan junto con la función en el mismo dominio

## Migración gradual

Al tocar un servicio o handler que importa de `types/index.ts`:

1. Verificar si la interfaz ya tiene su propio archivo de tipos
2. Si no existe: crear `types/[entidad].types.ts` y mover la interfaz allí
3. Actualizar todos los imports del símbolo migrado
4. Eliminar la interfaz de `types/index.ts`

**No migrar masivamente** — solo al tocar el archivo. Esto mantiene los PRs enfocados.

## Pendiente de migrar (de types/index.ts)

| Interfaz / Type | Archivo destino | Migrar cuando se toque |
|-----------------|-----------------|------------------------|
| `PendingDescEntry`, `SessionExpenseEntry` | `category.types.ts` | `category.service.ts` o `categorize.scene.ts` |
| `StatementCurrency` | `card.types.ts` | `card-stmt.scene.ts` |
| `PendingFileType` | `telegraf-context.types.ts` | `keyboards/invoice.ts` |

Las shapes de documentos (`Category`, `Service*`, `Tax*`, `CreditCard`, `CardStatement`, …) ya
salieron de `index.ts` a `shared/types/`.
