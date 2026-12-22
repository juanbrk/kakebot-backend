// Re-renders /reporte for every month and compares it with the golden files saved by
// golden-reports.ts before the migration. Read-only. Exit code 1 when any golden month changed or
// disappeared (ticket T1, criterion "reportes idénticos antes y después de la migración").
//
// Months with data created after the golden run are listed apart and do not count as differences.
//
// Usage (from functions/):
//   npm run golden:verify                                  # emulator, golden in emulator-data/golden
//   npm run golden:verify -- --golden ./golden-prod --target prod

import * as fs from "fs";
import * as path from "path";
import { compareGoldenReports } from "../src/helpers/golden-diff";
import { GoldenReportsComparison, MonthlyReportsByMonth } from "../src/types/golden-report.types";
import { MonthlyReport } from "../src/types/report.types";
import { readFlag } from "./cli-args";
import { GoldenReportsMeta, GoldenReportsTarget, GoldenRun, VerifyGoldenReportsArgs } from "./golden-reports.types";
import { connectToFirestore, getProcessTimezone, renderMonthlyReports } from "./report-source";

/**
 * Parses the command line into the script arguments.
 *
 * @return {VerifyGoldenReportsArgs} Validated arguments
 */
function parseArgs(): VerifyGoldenReportsArgs {
  const target = (readFlag("target") ?? "emulator") as GoldenReportsTarget;
  if (target !== "emulator" && target !== "prod") {
    throw new Error(`--target must be "emulator" or "prod", got "${target}"`);
  }
  const goldenDir = path.resolve(readFlag("golden") ?? path.join(__dirname, "../../emulator-data/golden"));
  return { target, goldenDir };
}

/**
 * Reads `_meta.json` and every month file it lists.
 *
 * @param {string} goldenDir - Folder written by golden-reports.ts
 * @return {GoldenRun} Run context and reports
 */
function readGoldenRun(goldenDir: string): GoldenRun {
  const metaPath = path.join(goldenDir, "_meta.json");
  if (!fs.existsSync(metaPath)) {
    throw new Error(`No golden run in ${goldenDir}: run "npm run golden:reports" before the migration`);
  }
  const meta = JSON.parse(fs.readFileSync(metaPath, "utf8")) as GoldenReportsMeta;
  const golden: MonthlyReportsByMonth = {};
  for (const month of meta.months) {
    golden[month] = JSON.parse(fs.readFileSync(path.join(goldenDir, `${month}.json`), "utf8")) as MonthlyReport;
  }
  return { meta, golden };
}

/**
 * Renders in the golden run's timezone: month bounds depend on it, so any other timezone would move
 * records between months and report differences the migration did not cause.
 *
 * @param {string} timezone - Timezone stored in the golden `_meta.json`
 * @return {void}
 */
function alignTimezone(timezone: string): void {
  if (getProcessTimezone() === timezone) {
    return;
  }
  process.env.TZ = timezone;
  if (getProcessTimezone() !== timezone) {
    throw new Error(`Could not switch to timezone ${timezone}: run with TZ=${timezone}`);
  }
  console.log(`Timezone set to ${timezone}, the one the golden run used.`);
}

/**
 * Prints the comparison: one line per category, and the differing lines of each changed month.
 *
 * @param {GoldenReportsComparison} comparison - Result of compareGoldenReports
 * @return {void}
 */
function printComparison({ matchingMonths, changedMonths, missingMonths, newMonths }: GoldenReportsComparison): void {
  console.log(`  identical: ${matchingMonths.length} (${matchingMonths.join(", ") || "-"})`);
  console.log(`  changed:   ${changedMonths.length}`);
  for (const { month, fields } of changedMonths) {
    for (const { field, removedLines, addedLines } of fields) {
      console.log(`    ${month} ${field}:`);
      removedLines.forEach((line) => console.log(`      - ${line}`));
      addedLines.forEach((line) => console.log(`      + ${line}`));
      if (removedLines.length === 0 && addedLines.length === 0) {
        console.log("      (same lines, different order)");
      }
    }
  }
  console.log(`  missing:   ${missingMonths.length} (${missingMonths.join(", ") || "-"})`);
  console.log(`  new since golden, not compared: ${newMonths.length} (${newMonths.join(", ") || "-"})`);
}

/**
 * Entry point: compares and exits with 1 if any golden month differs.
 *
 * @return {Promise<void>}
 */
async function main(): Promise<void> {
  const { target, goldenDir } = parseArgs();
  const { meta, golden } = readGoldenRun(goldenDir);
  if (meta.target !== target) {
    throw new Error(`Golden in ${goldenDir} was taken from "${meta.target}", not "${target}"`);
  }
  alignTimezone(meta.timezone);
  connectToFirestore(target);

  const current = await renderMonthlyReports(meta.telegramUserId);
  const comparison = compareGoldenReports({ golden, current });

  console.log(`Golden of ${meta.generatedAt} (${target}, user ${meta.telegramUserId}, tz ${meta.timezone}):`);
  printComparison(comparison);
  if (comparison.hasDifferences) {
    console.log("RESULT: differences found.");
    process.exit(1);
  }
  console.log("RESULT: 0 differences.");
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
