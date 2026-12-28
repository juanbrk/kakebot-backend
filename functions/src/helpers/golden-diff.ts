import {
  ChangedReportField,
  ChangedReportMonth,
  CompareGoldenReportsParams,
  DiffLinesParams,
  GoldenReportsComparison,
  LinesDiff,
} from "../types/golden-report.types";
import { MonthlyReport } from "../types/report.types";

const REPORT_FIELDS: Array<keyof MonthlyReport> = ["detail", "balance"];

/**
 * Lines each text has that the other lacks, counting repeats. Order is ignored: a pure reorder
 * returns two empty lists even though the texts differ.
 *
 * @param {DiffLinesParams} params - The golden text (`before`) and the current one (`after`)
 * @return {LinesDiff} Lines only in `before` (removed) and only in `after` (added)
 */
export function diffLines({ before, after }: DiffLinesParams): LinesDiff {
  const pendingAfter = after.split("\n");
  const removedLines: string[] = [];
  for (const line of before.split("\n")) {
    const matchIndex = pendingAfter.indexOf(line);
    if (matchIndex === -1) {
      removedLines.push(line);
    } else {
      pendingAfter.splice(matchIndex, 1);
    }
  }
  return { removedLines, addedLines: pendingAfter };
}

/**
 * Compares every golden month against the report rendered now. A golden month that changed or
 * vanished is a difference; a month that only exists now is reported apart, since it comes from
 * data created after the golden run.
 *
 * @param {CompareGoldenReportsParams} params - Golden and current reports, keyed by "YYYY-MM"
 * @return {GoldenReportsComparison} Matching, changed, missing and new months, sorted
 */
export function compareGoldenReports({ golden, current }: CompareGoldenReportsParams): GoldenReportsComparison {
  const matchingMonths: string[] = [];
  const changedMonths: ChangedReportMonth[] = [];
  const missingMonths: string[] = [];

  for (const month of Object.keys(golden).sort()) {
    const currentReport = current[month];
    if (!currentReport) {
      missingMonths.push(month);
      continue;
    }
    const fields: ChangedReportField[] = REPORT_FIELDS
      .filter((field) => golden[month][field] !== currentReport[field])
      .map((field) => ({ field, ...diffLines({ before: golden[month][field], after: currentReport[field] }) }));
    if (fields.length === 0) {
      matchingMonths.push(month);
    } else {
      changedMonths.push({ month, fields });
    }
  }

  const newMonths = Object.keys(current).filter((month) => !(month in golden)).sort();
  const hasDifferences = changedMonths.length > 0 || missingMonths.length > 0;
  return { matchingMonths, changedMonths, missingMonths, newMonths, hasDifferences };
}
