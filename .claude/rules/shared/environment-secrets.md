# Environment Secrets Management

## Cómo llegan las variables a producción (flujo real)

```
GitHub Repository Secrets  (Settings → Secrets and variables → Actions)
  ↓  deploy-functions.yml escribe: echo "VAR=${VAR}" >> functions/.env
Firebase CLI deploys con ese .env
  ↓
Cloud Function lee process.env.VAR_NAME
```

**Los `.env.*` locales son solo referencia.** Lo que llega a producción viene de los GitHub Repository Secrets.

## Regla crítica

**Toda vez que se modifica o agrega una variable en `.env.prod`, hay que actualizar el GitHub Repository Secret correspondiente.**

Sin ese paso, el cambio es invisible en producción aunque el archivo local esté correcto.

## Procedimiento al cambiar una variable

### 1. Actualizar `.env.prod` localmente
```bash
GCS_BUCKET=kakebot-972c2.firebasestorage.app
```

### 2. Actualizar el GitHub Repository Secret (CRÍTICO)
Ir a: **github.com → repo → Settings → Secrets and variables → Actions → Repository secrets**
Editar `GCS_BUCKET` con el nuevo valor.

### 3. Registrar en `.pending-secrets` (para sync a Cloud Secrets Manager)
```bash
echo "GCS_BUCKET" >> scripts/.pending-secrets
```
Luego: `npm run go → Prod → Sync secrets`

### 4. Push a main → GitHub Actions redespliega automáticamente

## Variables de producción

| Variable | GitHub Secret | GCloud Secret | Última actualización |
|----------|--------------|----------------|----------------------|
| `TELEGRAM_BOT_TOKEN` | ✅ | ✅ | 2026-03-01 |
| `AUTHORIZED_USER_ID` | ✅ | ✅ | 2026-03-02 — el bot ya no la lee: solo la usan los scripts de `functions/scripts-ts/` como dueño por defecto |
| `TELEGRAM_WEBHOOK_SECRET` | ✅ | ⚠️ pendiente (Sync secrets) | 2026-12-24 |
| `GCS_BUCKET` | ⚠️ actualizar | ✅ `kakebot-972c2.firebasestorage.app` | 2026-04-04 |

## Secreto del webhook (`TELEGRAM_WEBHOOK_SECRET`)

Telegram lo manda en el header `X-Telegram-Bot-Api-Secret-Token` de cada update y `index.ts` responde
401 si falta o no coincide. Con la variable vacía rechaza **todo**, Telegram incluido.

- Formato: 1 a 256 caracteres `A-Z a-z 0-9 _ -`, sin comillas. Generar con `openssl rand -hex 32`.
- Un valor por bot: el de `.env.prod` es el mismo que el GitHub Secret; `.env.test` lleva otro, y solo
  hace falta para "Iniciar desarrollo webhook" (el polling no pasa por el webhook).
- `scripts/set-webhook.sh` lo registra en Telegram; con `--check` solo valida el `.env`. CI y
  `npm run go` corren `--check` antes del deploy y el registro después.
- **Rotarlo exige deploy + registro juntos** (los dos caminos de arriba ya lo hacen). Entre uno y otro
  el bot responde 401 por un momento; Telegram reintenta.
- Síntoma de secreto desfasado: el bot no responde y el log muestra
  `Rejected webhook request without a valid secret token`. Salida: `bash scripts/set-webhook.sh` con el
  `.env` de ese bot activo.

⚠️ "Sync secrets" saltea una variable que no está en `.env.prod` y borra `.pending-secrets` igual:
cargarla ahí antes de correrlo.

## Google Cloud Secrets Manager

La función **no lee de Cloud Secrets Manager directamente** (no usa `runWith({ secrets: [...] })`).
El sync a GCloud se mantiene por consistencia y como backup, pero no es lo que alimenta el deploy actual.

## Verificación post-deploy

```bash
gcloud functions logs read bot --limit 30 --project kakebot-972c2 2>&1 | grep -i "bucket\|storage\|Error"
```

## First-Time Setup

The Secret Manager API is **not enabled by default** in new GCloud projects.
The first time `go.sh → Prod → Sync secrets` runs on a new project, gcloud may ask:
```
API [secretmanager.googleapis.com] not enabled on project. Would you like to enable and retry?
```
Answer `y`. The API will be enabled and the operation will retry automatically.
This only happens once per project.
