/** Whether the bot lets unknown Telegram users in. Stored in `app_config/access`; a missing doc means closed. */
export type AccessMode = "open" | "closed";

/** What the auth middleware does with an incoming update. */
export type AccessDecision = "allow" | "create-family-of-one" | "ignore";

/** Input of `decideAccess`. */
export interface DecideAccessParams {
  /** The sender already has a document in `users`. */
  isKnownUser: boolean;
  mode: AccessMode;
  /** The update is a `/start` command (with or without payload). */
  isStartCommand: boolean;
}
