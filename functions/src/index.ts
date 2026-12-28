import * as functions from "firebase-functions/v1";
import * as admin from "firebase-admin";
import { telegramBot } from "./bot/telegram";
import { log } from "./helpers/logger";
import { isValidWebhookSecret } from "./helpers/webhook-secret";

const WEBHOOK_SECRET_HEADER = "X-Telegram-Bot-Api-Secret-Token";

admin.initializeApp();

export const bot = functions.https.onRequest(async (req, res) => {
  const isFromTelegram = isValidWebhookSecret(
    req.get(WEBHOOK_SECRET_HEADER),
    process.env.TELEGRAM_WEBHOOK_SECRET ?? "",
  );
  if (!isFromTelegram) {
    log.warn("Rejected webhook request without a valid secret token", { module: "index" });
    res.status(401).send("Unauthorized");
    return;
  }

  try {
    await telegramBot.handleUpdate(req.body);
    res.status(200).send("OK");
  } catch (error) {
    log.error("Error handling telegram update", error, { module: "index" });
    res.status(500).send("Error");
  }
});
