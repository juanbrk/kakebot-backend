// Renders /reporte for every month with data and stores it as a reference ("golden") file.
// Read-only: it never writes to Firestore. Run it BEFORE any code that writes familyId, then
// compare with `npm run golden:verify` after the migration (ticket T1, criterion "reportes idénticos").
//
// Usage (from functions/):
//   npm run golden:reports                                 # emulator, user from AUTHORIZED_USER_ID
//   npm run golden:reports -- --user 123 --out ./golden    # explicit user and output folder
//   npm run golden:reports -- --target prod                # real Firestore (needs gcloud credentials)

import * as fs from "fs";
import * as path from "path";
import { readFlag } from "./cli-args";
import { GoldenReportsArgs, GoldenReportsMeta, GoldenReportsTarget } from "./golden-reports.types";
import { connectToFirestore, getProcessTimezone, renderMonthlyReports } from "./report-source";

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
 * Entry point: renders and stores one file per month, plus a `_meta.json` with the run context.
 *
 * @return {Promise<void>}
 */
async function main(): Promise<void> {
  const { target, telegramUserId, outDir } = parseArgs();
  connectToFirestore(target);

  fs.mkdirSync(outDir, { recursive: true });
  const reports = await renderMonthlyReports(telegramUserId);
  for (const [month, report] of Object.entries(reports)) {
    fs.writeFileSync(path.join(outDir, `${month}.json`), `${JSON.stringify(report, null, 2)}\n`);
  }

  const meta: GoldenReportsMeta = {
    generatedAt: new Date().toISOString(),
    target,
    telegramUserId,
    timezone: getProcessTimezone(),
    months: Object.keys(reports),
  };
  fs.writeFileSync(path.join(outDir, "_meta.json"), `${JSON.stringify(meta, null, 2)}\n`);
  console.log(`Golden reports: ${meta.months.length} month(s) written to ${outDir} (tz ${meta.timezone})`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
