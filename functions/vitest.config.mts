import { defineConfig } from "vitest/config";

// Only source tests: `lib/` can hold stale compiled `*.test.js` from a plain `tsc`
// (it never cleans its outDir), and Vitest's default exclude doesn't skip it.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
  },
});
