#!/usr/bin/env node
// Builds @juanbrk/kakebot-shared from functions/src/shared/ into functions/dist-shared/.
// Usage: npm run build:shared (desde functions/)

const { execFileSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");

const FUNCTIONS_DIR = path.resolve(__dirname, "..", "functions");
const OUT_DIR = path.join(FUNCTIONS_DIR, "dist-shared");
const TSC = path.join(FUNCTIONS_DIR, "node_modules", ".bin", "tsc");

const IMPORT_SPECIFIER_PATTERNS = [
  /require\(\s*["']([^"']+)["']\s*\)/g,
  /from\s+["']([^"']+)["']/g,
  /import\(\s*["']([^"']+)["']\s*\)/g,
];

/**
 * Lists every file under a directory, recursively.
 *
 * @param {string} dir - Absolute directory path
 * @return {string[]} Absolute file paths
 */
function listFiles(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(dir, entry.name);
    return entry.isDirectory() ? listFiles(entryPath) : [entryPath];
  });
}

/**
 * Finds imports of anything outside the package (npm packages, the @/ alias).
 * The web installs the package with no dependencies, so any of these breaks it.
 *
 * @param {string[]} files - Compiled .js and .d.ts files
 * @return {string[]} One "file: specifier" line per offending import
 */
function findBareImports(files) {
  return files.flatMap((file) => {
    const source = fs.readFileSync(file, "utf8");
    const specifiers = IMPORT_SPECIFIER_PATTERNS.flatMap((pattern) =>
      [...source.matchAll(pattern)].map((match) => match[1]));
    return specifiers
      .filter((specifier) => !specifier.startsWith("."))
      .map((specifier) => `${path.relative(OUT_DIR, file)}: ${specifier}`);
  });
}

/** Loads the compiled package and checks that its helpers answer like the bot's. */
function smokeTest() {
  const shared = require(OUT_DIR);
  const checks = [
    ["formatARS(12345.67)", shared.formatARS(12345.67), "$ 12.345,67"],
    ["formatUSD(49.47)", shared.formatUSD(49.47), "U$S 49,47"],
    ["parseArgentineAmount(\"238.130,00\")", shared.parseArgentineAmount("238.130,00"), 238130],
  ];
  const failures = checks.filter(([, actual, expected]) => actual !== expected);
  for (const [call, actual, expected] of failures) {
    console.error(`✖ ${call} devolvió ${JSON.stringify(actual)}, se esperaba ${JSON.stringify(expected)}`);
  }
  return failures.length === 0;
}

/** Cleans, compiles, adds package.json, and verifies the package. Exits 1 on any failure. */
function main() {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });

  try {
    execFileSync(TSC, ["-p", "tsconfig.shared.json"], { cwd: FUNCTIONS_DIR, stdio: "inherit" });
  } catch {
    // tsc already printed its errors through the inherited stdio.
    process.exit(1);
  }

  fs.copyFileSync(path.join(FUNCTIONS_DIR, "package.shared.json"), path.join(OUT_DIR, "package.json"));

  const compiledFiles = listFiles(OUT_DIR).filter((file) => /\.(js|d\.ts)$/.test(file));
  const bareImports = findBareImports(compiledFiles);
  if (bareImports.length > 0) {
    console.error("✖ El paquete importa cosas de afuera de src/shared/:");
    bareImports.forEach((line) => console.error(`  ${line}`));
    process.exit(1);
  }

  if (!smokeTest()) {
    process.exit(1);
  }

  const { name, version } = require(path.join(OUT_DIR, "package.json"));
  console.log(`✔ ${name}@${version} en ${path.relative(process.cwd(), OUT_DIR) || "."}`);
}

main();
