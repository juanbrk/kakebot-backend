import { createHash, timingSafeEqual } from "crypto";

/**
 * Hashes a secret to a fixed length, so `timingSafeEqual` can compare values of any length
 * without throwing and without leaking the expected length.
 *
 * @param {string} value - Secret to hash
 * @return {Buffer} SHA-256 digest
 */
function digest(value: string): Buffer {
  return createHash("sha256").update(value).digest();
}

/**
 * Checks the `X-Telegram-Bot-Api-Secret-Token` header against the configured secret, in
 * constant time. An empty expected secret rejects everything: a missing env var must close
 * the webhook, never open it.
 *
 * @param {string | undefined} received - Header value sent with the request
 * @param {string} expected - `TELEGRAM_WEBHOOK_SECRET`
 * @return {boolean} true only when both are non-empty and identical
 */
export function isValidWebhookSecret(received: string | undefined, expected: string): boolean {
  if (!expected || received === undefined) {
    return false;
  }
  return timingSafeEqual(digest(received), digest(expected));
}
