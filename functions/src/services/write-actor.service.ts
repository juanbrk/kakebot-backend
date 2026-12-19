import { KakebotContext } from "../types/telegraf-context.types";
import { WriteActor } from "../types/family.types";
import { log } from "../helpers/logger";
import { findUserByTelegramId } from "./user.service";

/**
 * Resolves who is writing: the family a new record belongs to and the user that creates it.
 * Until the access middleware loads the user into the context (T2), it is read from `users`
 * by the sender's Telegram ID. Callers do not change when the source moves to the context.
 *
 * @param {KakebotContext} ctx - Telegraf context of the current update
 * @return {Promise<WriteActor>} The family and user to stamp on the new record
 * @throws {Error} If the sender has no user, so no record is ever written without a family
 */
export async function getWriteActor(ctx: KakebotContext): Promise<WriteActor> {
  const telegramUserId = ctx.from?.id.toString() ?? "";
  const user = await findUserByTelegramId(telegramUserId);
  const hasUserWithFamily = user && user.id && user.familyId;
  if (!hasUserWithFamily) {
    log.error("No user with family for write actor", new Error("missing user"), {
      module: "write-actor.service",
      userId: telegramUserId,
    });
    throw new Error(`No user with family for Telegram ID ${telegramUserId}: run the seed migration`);
  }
  return { familyId: user.familyId, createdByUserId: user.id as string };
}
