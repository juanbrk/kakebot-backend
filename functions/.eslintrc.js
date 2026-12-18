module.exports = {
  root: true,
  env: {
    es6: true,
    node: true,
  },
  extends: [
    "eslint:recommended",
    "plugin:import/errors",
    "plugin:import/warnings",
    "plugin:import/typescript",
    "google",
    "plugin:@typescript-eslint/recommended",
  ],
  parser: "@typescript-eslint/parser",
  parserOptions: {
    tsconfigRootDir: __dirname,
    project: ["tsconfig.json", "tsconfig.scripts.json", "tsconfig.dev.json"],
    sourceType: "module",
  },
  ignorePatterns: [
    "/lib/**/*", // Ignore built files.
    "/generated/**/*", // Ignore generated files.
    "/dist-shared/**/*", // Ignore the built shared package.
  ],
  plugins: ["@typescript-eslint", "import"],
  rules: {
    "quotes": ["error", "double"],
    "import/no-unresolved": 0,
    "indent": ["error", 2],
    "max-len": ["error", { code: 120, ignoreStrings: true }],
    "object-curly-spacing": ["error", "always"],
    "operator-linebreak": ["warn", "before"],
    "require-jsdoc": 0,
    "new-cap": 0,
    "@typescript-eslint/no-namespace": 0,
    "@typescript-eslint/no-explicit-any": "warn",
  },
  overrides: [
    {
      // src/shared/ is published as @juanbrk/kakebot-shared for the web: it may only import itself.
      files: ["src/shared/**/*.ts"],
      rules: {
        "import/no-restricted-paths": ["error", {
          basePath: __dirname,
          zones: [{
            target: "./src/shared",
            from: "./src",
            except: ["./shared"],
            message: "src/shared/ solo importa desde src/shared/ (ver shared-package.md).",
          }],
        }],
        "@typescript-eslint/no-restricted-imports": ["error", {
          patterns: [{
            group: ["/[a-z@]*"],
            message: "src/shared/ no importa paquetes ni el alias @/: la web lo instala sin dependencias.",
          }],
        }],
      },
    },
    {
      files: ["src/shared/**/*.test.ts"],
      rules: {
        "@typescript-eslint/no-restricted-imports": ["error", {
          patterns: [{
            group: ["/[a-z@]*", "!/vitest"],
            message: "Los tests de src/shared/ solo importan vitest y src/shared/.",
          }],
        }],
      },
    },
  ],
};
