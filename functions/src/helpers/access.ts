import { AccessDecision, AccessMode, DecideAccessParams } from "../types/access.types";

/** `/start`, alone, with a payload, or addressed as `/start@botname`. */
const START_COMMAND_REGEX = /^\/start(@\w+)?(\s|$)/;

/**
 * Normalizes the `mode` stored in `app_config/access`. Only the exact value "open" opens the
 * bot: a missing doc, a missing field or a typo all fail closed.
 *
 * @param {unknown} storedMode - The `mode` field as read from Firestore, or undefined if absent
 * @return {AccessMode} "open" or "closed"
 */
export function readAccessMode(storedMode: unknown): AccessMode {
  return storedMode === "open" ? "open" : "closed";
}

/**
 * Decides what the auth middleware does with an update. A known user always passes. An unknown
 * one only gets in through `/start` while access is open, and that creates their family of one.
 * Invitations (`/start inv_...`) arrive with T3; until then the `/start` payload is ignored.
 *
 * @param {DecideAccessParams} params - Whether the sender is known, the access mode and the command
 * @return {AccessDecision} "allow", "create-family-of-one" or "ignore" (silently)
 */
export function decideAccess({ isKnownUser, mode, isStartCommand }: DecideAccessParams): AccessDecision {
  if (isKnownUser) {
    return "allow";
  }
  const canSelfRegister = mode === "open" && isStartCommand;
  return canSelfRegister ? "create-family-of-one" : "ignore";
}

/**
 * Tells whether a message is the `/start` command. Needed because the auth middleware runs
 * before any command handler, so it cannot rely on `bot.start`.
 *
 * @param {string | undefined} messageText - Text of the message, undefined for non-text updates
 * @return {boolean} True for `/start` with or without payload
 */
export function isStartCommand(messageText: string | undefined): boolean {
  return messageText !== undefined && START_COMMAND_REGEX.test(messageText);
}
