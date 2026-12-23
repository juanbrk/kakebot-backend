import { MiddlewareFn } from "telegraf";
import { decideAccess, isStartCommand } from "../../helpers/access";
import { log } from "../../helpers/logger";
import { getMessageText, normalizeUserText } from "../../helpers/wizard";
import { getAccessMode } from "../../services/access-config.service";
import { getFamilyById } from "../../services/family.service";
import { createUserWithFamilyOfOne, findUserByTelegramId } from "../../services/user.service";
import { KakebotUser } from "../../shared/types/user.types";
import { KakebotContext } from "../../types/telegraf-context.types";
import { UserWithFamily } from "../../types/user.types";

const FALLBACK_DISPLAY_NAME = "Usuario";

/**
 * Loads the family of a known user. A missing family is corrupt data: it is logged and the
 * update is ignored, because nothing can be written without a family.
 *
 * @param {KakebotUser} user - The user that sent the update
 * @return {Promise<UserWithFamily | null>} The user with its family, or null if the family is missing
 */
async function loadMember(user: KakebotUser): Promise<UserWithFamily | null> {
  const family = await getFamilyById(user.familyId);
  if (!family) {
    log.error("User without family, update ignored", new Error("missing family"), {
      module: "auth",
      userId: user.telegramUserId,
    });
    return null;
  }
  return { user, family };
}

/**
 * Lets an unknown sender in only when `decideAccess` says so, creating its user and family of one.
 *
 * @param {KakebotContext} ctx - Telegraf context
 * @param {string} telegramUserId - Telegram ID of the sender
 * @return {Promise<UserWithFamily | null>} The new user with its family, or null if it gets no access
 */
async function admitUnknownSender(ctx: KakebotContext, telegramUserId: string): Promise<UserWithFamily | null> {
  const decision = decideAccess({
    isKnownUser: false,
    mode: await getAccessMode(),
    isStartCommand: isStartCommand(getMessageText(ctx)),
  });
  if (decision !== "create-family-of-one") {
    return null;
  }
  const displayName = normalizeUserText(ctx.from?.first_name ?? "") || FALLBACK_DISPLAY_NAME;
  return createUserWithFamilyOfOne({ telegramUserId, displayName });
}

/**
 * Finds who sent the update and the family it belongs to.
 *
 * @param {KakebotContext} ctx - Telegraf context
 * @return {Promise<UserWithFamily | null>} The sender with its family, or null if it has no access
 */
async function resolveMember(ctx: KakebotContext): Promise<UserWithFamily | null> {
  const telegramUserId = ctx.from?.id.toString() ?? "";
  if (!telegramUserId) {
    return null;
  }
  const user = await findUserByTelegramId(telegramUserId);
  return user ? loadMember(user) : admitUnknownSender(ctx, telegramUserId);
}

/**
 * Loads the sender and its family into the context, or silently drops the update. A failed
 * read throws and reaches `bot.catch`: it must never be mistaken for an unknown sender.
 *
 * @param {KakebotContext} ctx - Telegraf context
 * @param {Function} next - Continues with the session, scenes and handlers
 * @return {Promise<void>}
 */
export const authMiddleware: MiddlewareFn<KakebotContext> = async (ctx, next) => {
  const member = await resolveMember(ctx);
  if (!member) {
    if (ctx.callbackQuery) {
      await ctx.answerCbQuery();
    }
    return;
  }

  ctx.kakebotUser = member.user;
  ctx.family = member.family;
  await next();
};
