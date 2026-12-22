import { AccessDecision, AccessMode, DecideAccessParams } from "../types/access.types";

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
