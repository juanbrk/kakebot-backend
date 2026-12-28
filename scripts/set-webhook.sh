#!/bin/bash
# Set Telegram webhook from active .env
# Usage: ./scripts/set-webhook.sh [--check]
#   --check  only validates the .env, without calling Telegram (run it before a deploy)

FUNCTIONS_DIR="$(dirname "$0")/../functions"
ENV_FILE="$FUNCTIONS_DIR/.env"

if [ ! -f "$ENV_FILE" ]; then
  echo "Error: No .env file found at $ENV_FILE"
  exit 1
fi

TOKEN=$(grep "^TELEGRAM_BOT_TOKEN=" "$ENV_FILE" | cut -d'=' -f2-)
WEBHOOK_URL=$(grep "^TELEGRAM_WEBHOOK_URL=" "$ENV_FILE" | cut -d'=' -f2-)
WEBHOOK_SECRET=$(grep "^TELEGRAM_WEBHOOK_SECRET=" "$ENV_FILE" | cut -d'=' -f2-)

if [ -z "$TOKEN" ] || [ -z "$WEBHOOK_URL" ]; then
  echo "Error: TELEGRAM_BOT_TOKEN or TELEGRAM_WEBHOOK_URL not found in .env"
  exit 1
fi

# Without the secret the function answers 401 to everything, Telegram included.
# The allowed characters and length are Telegram's own limits for secret_token.
if ! [[ "$WEBHOOK_SECRET" =~ ^[A-Za-z0-9_-]+$ ]] || [ "${#WEBHOOK_SECRET}" -gt 256 ]; then
  echo "Error: TELEGRAM_WEBHOOK_SECRET is missing or invalid in .env (1-256 characters: A-Z a-z 0-9 _ -, no quotes)"
  exit 1
fi

if [ "$1" = "--check" ]; then
  echo "Webhook configuration OK"
  exit 0
fi

echo "Setting webhook to: $WEBHOOK_URL"
RESPONSE=$(curl -s \
  --form-string "url=$WEBHOOK_URL" \
  --form-string "secret_token=$WEBHOOK_SECRET" \
  "https://api.telegram.org/bot$TOKEN/setWebhook")

if echo "$RESPONSE" | grep -q '"ok":true'; then
  echo "Webhook configured successfully"
else
  echo "Error setting webhook: $RESPONSE"
  exit 1
fi
