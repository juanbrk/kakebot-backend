import { readAccessMode } from "../helpers/access";
import { log } from "../helpers/logger";
import { AccessMode } from "../types/access.types";
import { getDb } from "./db";

const APP_CONFIG_COLLECTION = "app_config";
const ACCESS_DOC_ID = "access";

/**
 * Reads whether the bot lets unknown users in (`app_config/access`, field `mode`). A missing doc
 * means closed. A failed read also returns closed: the mode is only consulted for unknown
 * senders, so failing closed can never lock out an existing user.
 *
 * @return {Promise<AccessMode>} "open" or "closed"
 */
export async function getAccessMode(): Promise<AccessMode> {
  try {
    const snapshot = await getDb().collection(APP_CONFIG_COLLECTION).doc(ACCESS_DOC_ID).get();
    return readAccessMode(snapshot.get("mode"));
  } catch (error) {
    log.error("Failed to read access mode, treating as closed", error, { module: "access-config.service" });
    return "closed";
  }
}
