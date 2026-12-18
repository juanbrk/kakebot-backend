// Renders /reporte for every month with data and stores it as a reference ("golden") file.
// Read-only: it never writes to Firestore. Run it BEFORE any code that writes familyId, then
// compare with the verification script after the migration (ticket T1, criterion "reportes idénticos").
//
// Usage (from functions/):
//   npm run golden:reports                                 # emulator, user from AUTHORIZED_USER_ID
//   npm run golden:reports -- --user 123 --out ./golden    # explicit user and output folder
//   npm run golden:reports -- --target prod                # real Firestore (needs gcloud credentials)

import * as admin from "firebase-admin";
import * as fs from "fs";
import * as path from "path";
import { generateMonthlyReport } from "../src/services/report.service";
import { GoldenReportsArgs, GoldenReportsTarget } from "./golden-reports.types";

const SOURCE_MONTH_FIELDS: Array<{ collection: string; field: string; isTimestamp: boolean }> = [
  { collection: "expenses", field: "date", isTimestamp: true },
  { collection: "incomes", field: "date", isTimestamp: true },
  { collection: "usd_sales", field: "date", isTimestamp: true },
  { collection: "service_installments", field: "dueMonth", isTimestamp: false },
  { collection: "tax_installments", field: "dueMonth", isTimestamp: false },
  { collection: "card_statements", field: "month", isTimestamp: false },
];

/**
 * Reads the value of `--name value` from the command line.
 *
 * @param {string} name - Flag name without the leading dashes
 * @return {string | undefined} The value, or undefined if the flag is absent
 */
function readFlag(name: string): string | undefined {
  const index = process.argv.indexOf(`--${name}`);
  return index === -1 ? undefined : process.argv[index + 1];
}

/**
 * Parses the command line into the script arguments.
 *
 * @return {GoldenReportsArgs} Validated arguments
 */
function parseArgs(): GoldenReportsArgs {
  const target = (readFlag("target") ?? "emulator") as GoldenReportsTarget;
  if (target !== "emulator" && target !== "prod") {
    throw new Error(`--target must be "emulator" or "prod", got "${target}"`);
  }
  const telegramUserId = readFlag("user") ?? process.env.AUTHORIZED_USER_ID ?? "";
  if (!telegramUserId) {
    throw new Error("Missing user: pass --user <telegramUserId> or set AUTHORIZED_USER_ID");
  }
  const outDir = path.resolve(readFlag("out") ?? path.join(__dirname, "../../emulator-data/golden"));
  return { target, telegramUserId, outDir };
}

/**
 * Formats a date as "YYYY-MM" in the process timezone, the same way the report builds its month bounds.
 *
 * @param {Date} date - Date to format
 * @return {string} "YYYY-MM"
 */
function toYearMonth(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

/**
 * Lists every "YYYY-MM" in which the user has at least one record, across all collections the report reads.
 *
 * @param {string} telegramUserId - The user's Telegram ID
 * @return {Promise<string[]>} Sorted ascending months
 */
async function listMonthsWithData(telegramUserId: string): Promise<string[]> {
  const snapshots = await Promise.all(
    SOURCE_MONTH_FIELDS.map(({ collection }) =>
      admin.firestore().collection(collection).where("telegramUserId", "==", telegramUserId).get(),
    ),
  );

  const months = new Set<string>();
  snapshots.forEach((snapshot, index) => {
    const { field, isTimestamp } = SOURCE_MONTH_FIELDS[index];
    for (const doc of snapshot.docs) {
      const value = doc.get(field);
      if (!value) {
        continue;
      }
      months.add(isTimestamp ? toYearMonth((value as admin.firestore.Timestamp).toDate()) : (value as string));
    }
  });
  return [...months].sort();
}

/**
 * Entry point: renders and stores one file per month, plus a `_meta.json` with the run context.
 *
 * @return {Promise<void>}
 */
async function main(): Promise<void> {
  const { target, telegramUserId, outDir } = parseArgs();

  if (target === "emulator") {
    process.env.FIRESTORE_EMULATOR_HOST = "localhost:8080";
  }
  admin.initializeApp({ projectId: "kakebot-972c2" });

  fs.mkdirSync(outDir, { recursive: true });
  const months = await listMonthsWithData(telegramUserId);
  const rendered: string[] = [];

  for (const month of months) {
    const report = await generateMonthlyReport(telegramUserId, month);
    if (!report) {
      continue;
    }
    fs.writeFileSync(path.join(outDir, `${month}.json`), `${JSON.stringify(report, null, 2)}\n`);
    rendered.push(month);
  }

  const meta = {
    generatedAt: new Date().toISOString(),
    target,
    telegramUserId,
    timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    months: rendered,
  };
  fs.writeFileSync(path.join(outDir, "_meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`Golden reports: ${rendered.length} month(s) written to ${outDir} (tz ${meta.timezone})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
