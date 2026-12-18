/** Where the golden script reads from. */
export type GoldenReportsTarget = "emulator" | "prod";

/** Parsed command line of `golden-reports.ts`. */
export interface GoldenReportsArgs {
  target: GoldenReportsTarget;
  telegramUserId: string;
  outDir: string;
}
