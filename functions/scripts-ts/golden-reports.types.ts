import { MonthlyReportsByMonth } from "../src/types/golden-report.types";

/** Where the golden scripts read from. */
export type GoldenReportsTarget = "emulator" | "prod";

/** Parsed command line of `golden-reports.ts`. */
export interface GoldenReportsArgs {
  target: GoldenReportsTarget;
  telegramUserId: string;
  outDir: string;
}

/** Parsed command line of `verify-golden-reports.ts`. */
export interface VerifyGoldenReportsArgs {
  target: GoldenReportsTarget;
  goldenDir: string;
}

/** `_meta.json` of a golden run: what the verification has to reproduce. */
export interface GoldenReportsMeta {
  generatedAt: string;
  target: GoldenReportsTarget;
  telegramUserId: string;
  /** Timezone the reports were rendered in; month bounds depend on it. */
  timezone: string;
  months: string[];
}

/** A golden run read back from disk. */
export interface GoldenRun {
  meta: GoldenReportsMeta;
  golden: MonthlyReportsByMonth;
}
