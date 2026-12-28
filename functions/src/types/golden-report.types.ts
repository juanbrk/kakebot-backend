import { MonthlyReport } from "./report.types";

/** Rendered reports keyed by "YYYY-MM". */
export type MonthlyReportsByMonth = Record<string, MonthlyReport>;

/** Input of `compareGoldenReports`. */
export interface CompareGoldenReportsParams {
  /** Reports stored before the migration. */
  golden: MonthlyReportsByMonth;
  /** Reports rendered now, from the same data after the migration. */
  current: MonthlyReportsByMonth;
}

/** Input of `diffLines`. */
export interface DiffLinesParams {
  before: string;
  after: string;
}

/** Lines that differ between two texts, ignoring order. */
export interface LinesDiff {
  /** Lines of the golden text that the current text no longer has. */
  removedLines: string[];
  /** Lines of the current text that the golden text did not have. */
  addedLines: string[];
}

/** One report field (`detail` or `balance`) whose text changed. */
export interface ChangedReportField extends LinesDiff {
  field: keyof MonthlyReport;
}

/** A month whose report no longer matches its golden copy. */
export interface ChangedReportMonth {
  month: string;
  fields: ChangedReportField[];
}

/** Outcome of comparing the current reports against the golden ones. */
export interface GoldenReportsComparison {
  matchingMonths: string[];
  changedMonths: ChangedReportMonth[];
  /** In the golden set but no longer rendered: the month lost all its data. */
  missingMonths: string[];
  /** Rendered now but absent from the golden set: data created after the golden run. Not a difference. */
  newMonths: string[];
  /** True when any golden month changed or went missing. */
  hasDifferences: boolean;
}
