// Family migration, two idempotent steps. Dry-run by default: nothing is written without --apply.
//
//   seed      Creates the owner's user and family of one (skips if the Telegram ID already has a user).
//   backfill  Writes `familyId` and `createdByUserId` on every historical document that lacks them.
//
// Usage (from functions/):
//   npm run migrate:family -- seed --name "Juan"                  # dry-run on the emulator
//   npm run migrate:family -- seed --name "Juan" --apply
//   npm run migrate:family -- backfill --apply
//   npm run migrate:family -- backfill --target prod --apply --confirm-backup
//
// The owner comes from --user or AUTHORIZED_USER_ID. Against prod, --apply also needs
// --confirm-backup: take a Firestore export first.

import * as admin from "firebase-admin";
import {
  chunkItems,
  FAMILY_OWNED_COLLECTIONS,
  isScopedByTelegramUser,
  MAX_BATCH_SIZE,
  planOwnershipBackfill,
} from "../src/helpers/migration-plan";
import { createUserWithFamilyOfOne, findUserByTelegramId } from "../src/services/user.service";
import { FamilyOwnedFields } from "../src/shared/types/family.types";
import { KakebotUser } from "../src/shared/types/user.types";
import { hasFlag, readFlag } from "./cli-args";
import {
  MigrateFamilyArgs,
  MigrateFamilyCommand,
  MigrateFamilyTarget,
  PendingBackfillWrite,
} from "./migrate-family.types";

/**
 * Parses the command line into the script arguments, failing early on anything ambiguous.
 *
 * @return {MigrateFamilyArgs} Validated arguments
 */
function parseArgs(): MigrateFamilyArgs {
  const command = process.argv[2] as MigrateFamilyCommand;
  if (command !== "seed" && command !== "backfill") {
    throw new Error("First argument must be \"seed\" or \"backfill\"");
  }
  const target = (readFlag("target") ?? "emulator") as MigrateFamilyTarget;
  if (target !== "emulator" && target !== "prod") {
    throw new Error(`--target must be "emulator" or "prod", got "${target}"`);
  }
  const telegramUserId = readFlag("user") ?? process.env.AUTHORIZED_USER_ID ?? "";
  if (!telegramUserId) {
    throw new Error("Missing user: pass --user <telegramUserId> or set AUTHORIZED_USER_ID");
  }
  const displayName = readFlag("name") ?? "";
  if (command === "seed" && !displayName) {
    throw new Error("seed needs --name <displayName>");
  }
  const shouldApply = hasFlag("apply");
  if (shouldApply && target === "prod" && !hasFlag("confirm-backup")) {
    throw new Error("Applying to prod needs --confirm-backup (export Firestore first)");
  }
  return { command, target, telegramUserId, displayName, shouldApply };
}

/**
 * Creates the owner's user and family, unless the Telegram ID already has one.
 *
 * @param {MigrateFamilyArgs} args - Parsed arguments
 * @return {Promise<void>}
 */
async function runSeed({ telegramUserId, displayName, shouldApply }: MigrateFamilyArgs): Promise<void> {
  const existing = await findUserByTelegramId(telegramUserId);
  if (existing) {
    console.log(`seed: user ${existing.id} already exists for ${telegramUserId} (family ${existing.familyId}).`);
    console.log("seed: 0 changes.");
    return;
  }
  if (!shouldApply) {
    console.log(`seed (dry-run): would create user "${displayName}" (${telegramUserId}) and its family of one.`);
    return;
  }
  const { user, family } = await createUserWithFamilyOfOne({ telegramUserId, displayName });
  console.log(`seed: created user ${user.id} and family ${family.id}.`);
}

/**
 * Collects the documents of one collection that still lack ownership fields: the owner's
 * documents, or all of them when the collection has no `telegramUserId` (categories).
 *
 * @param {string} collection - Collection name
 * @param {KakebotUser} owner - The user whose documents are migrated
 * @return {Promise<PendingBackfillWrite[]>} One entry per document that needs a write
 */
async function collectPendingWrites(collection: string, owner: KakebotUser): Promise<PendingBackfillWrite[]> {
  const collectionRef = admin.firestore().collection(collection);
  const ownerDocs = collectionRef.where("telegramUserId", "==", owner.telegramUserId);
  const query = isScopedByTelegramUser(collection) ? ownerDocs : collectionRef;
  const snapshot = await query.get();
  const pending: PendingBackfillWrite[] = [];
  for (const doc of snapshot.docs) {
    const patch = planOwnershipBackfill({
      documentData: doc.data() as FamilyOwnedFields,
      familyId: owner.familyId,
      createdByUserId: owner.id as string,
    });
    if (patch) {
      pending.push({ collection, documentId: doc.id, patch });
    }
  }
  return pending;
}

/**
 * Writes the pending patches in batches of at most MAX_BATCH_SIZE.
 *
 * @param {PendingBackfillWrite[]} writes - Documents to update
 * @return {Promise<void>}
 */
async function applyWrites(writes: PendingBackfillWrite[]): Promise<void> {
  const db = admin.firestore();
  for (const group of chunkItems(writes, MAX_BATCH_SIZE)) {
    const batch = db.batch();
    for (const { collection, documentId, patch } of group) {
      batch.update(db.collection(collection).doc(documentId), { ...patch });
    }
    await batch.commit();
  }
}

/**
 * Fills `familyId` and `createdByUserId` on the owner's historical documents.
 *
 * @param {MigrateFamilyArgs} args - Parsed arguments
 * @return {Promise<void>}
 */
async function runBackfill({ telegramUserId, shouldApply }: MigrateFamilyArgs): Promise<void> {
  const owner = await findUserByTelegramId(telegramUserId);
  if (!owner) {
    throw new Error(`No user for ${telegramUserId}: run "seed --apply" first`);
  }

  const perCollection = await Promise.all(
    FAMILY_OWNED_COLLECTIONS.map((collection) => collectPendingWrites(collection, owner)),
  );
  FAMILY_OWNED_COLLECTIONS.forEach((collection, index) => {
    console.log(`  ${collection}: ${perCollection[index].length} to update`);
  });

  const writes = perCollection.flat();
  if (!shouldApply) {
    console.log(`backfill (dry-run): ${writes.length} document(s) would change. Nothing written.`);
    return;
  }
  await applyWrites(writes);
  console.log(`backfill: ${writes.length} document(s) updated.`);
}

/**
 * Entry point: connects to the chosen Firestore and runs the requested step.
 *
 * @return {Promise<void>}
 */
async function main(): Promise<void> {
  const args = parseArgs();
  if (args.target === "emulator") {
    process.env.FIRESTORE_EMULATOR_HOST = "localhost:8080";
  }
  admin.initializeApp({ projectId: "kakebot-972c2" });
  console.log(`${args.command} on ${args.target}${args.shouldApply ? " (APPLY)" : " (dry-run)"}`);

  if (args.command === "seed") {
    await runSeed(args);
  } else {
    await runBackfill(args);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
