// Shared by golden-reports.ts and verify-golden-reports.ts: both must read and render the reports
// the exact same way, or the comparison would flag differences that come from the scripts.

import * as admin from "firebase-admin";
import { generateMonthlyReport } from "../src/services/report.service";
import { MonthlyReportsByMonth } from "../src/types/golden-report.types";
import { GoldenReportsTarget } from "./golden-reports.types";

const SOURCE_MONTH_FIELDS: Array<{ collection: string; field: string; isTimestamp: boolean }> = [
  { collection: "expenses", field: "date", isTimestamp: true },
  { collection: "incomes", field: "date", isTimestamp: true },
  { collection: "usd_sales", field: "date", isTimestamp: true },
  { collection: "service_installments", field: "dueMonth", isTimestamp: false },
  { collection: "tax_installments", field: "dueMonth", isTimestamp: false },
  { collection: "card_statements", field: "month", isTimestamp: false },
];

/**
 * Initializes the Admin SDK against the emulator or the real Firestore.
 *
 * @param {GoldenReportsTarget} target - "emulator" (localhost:8080) or "prod"
 * @return {void}
 */
export function connectToFirestore(target: GoldenReportsTarget): void {
  if (target === "emulator") {
    process.env.FIRESTORE_EMULATOR_HOST = "localhost:8080";
  }
  admin.initializeApp({ projectId: "kakebot-972c2" });
}

/**
 * Name of the timezone the process formats dates in.
 *
 * @return {string} e.g. "UTC", "America/Cordoba"
 */
export function getProcessTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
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
 * Renders /reporte for every month in which the user has data. Months whose report comes back
 * empty are left out.
 *
 * @param {string} telegramUserId - The user's Telegram ID
 * @return {Promise<MonthlyReportsByMonth>} Reports keyed by "YYYY-MM"
 */
export async function renderMonthlyReports(telegramUserId: string): Promise<MonthlyReportsByMonth> {
  const reports: MonthlyReportsByMonth = {};
  for (const month of await listMonthsWithData(telegramUserId)) {
    const report = await generateMonthlyReport(telegramUserId, month);
    if (report) {
      reports[month] = report;
    }
  }
  return reports;
}
