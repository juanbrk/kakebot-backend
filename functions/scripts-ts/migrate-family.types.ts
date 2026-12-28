import { FamilyOwnedFields } from "../src/shared/types/family.types";

/** Which Firestore the migration talks to. */
export type MigrateFamilyTarget = "emulator" | "prod";

/** The two steps of the migration. */
export type MigrateFamilyCommand = "seed" | "backfill";

/** Parsed command line of `migrate-family.ts`. */
export interface MigrateFamilyArgs {
  command: MigrateFamilyCommand;
  target: MigrateFamilyTarget;
  telegramUserId: string;
  /** Only used by `seed`. */
  displayName: string;
  /** False = dry-run (default): reports what would change and writes nothing. */
  shouldApply: boolean;
}

/** One document that needs ownership fields, with the fields to write. */
export interface PendingBackfillWrite {
  collection: string;
  documentId: string;
  patch: FamilyOwnedFields;
}
