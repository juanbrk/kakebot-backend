import { KakebotContext } from "../types/telegraf-context.types";
import { WriteActor } from "../types/family.types";
import { log } from "../helpers/logger";

/**
 * Resolves who is writing: the family a new record belongs to and the user that creates it.
 * Reads what `authMiddleware` loaded into the context, without touching Firestore.
 *
 * @param {KakebotContext} ctx - Telegraf context of the current update
 * @return {Promise<WriteActor>} The family and user to stamp on the new record
 * @throws {Error} If the context has no user or family, so no record is ever written without a family
 */
export async function getWriteActor(ctx: KakebotContext): Promise<WriteActor> {
  const familyId = ctx.family?.id;
  const createdByUserId = ctx.kakebotUser?.id;
  if (!familyId || !createdByUserId) {
    const error = new Error("Update context has no user or family: authMiddleware did not load them");
    log.error("No user with family for write actor", error, {
      module: "write-actor.service",
      userId: ctx.from?.id.toString() ?? "",
    });
    throw error;
  }
  return { familyId, createdByUserId };
}
