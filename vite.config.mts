import { createRequire } from "node:module"
import { dirname, join } from "node:path"
import { defineConfig } from "vite-plus"
import react from "@vitejs/plugin-react-swc"

const require = createRequire(import.meta.url)
const version = process.env.DRAFTJS_VERSION || "0.11"
if (!["0.10", "0.11"].includes(version)) {
  throw new Error(`Unsupported DRAFTJS_VERSION: ${version}. Use 0.10 or 0.11.`)
}
const draftPackage = version === "0.10" ? "draft-js-10" : "draft-js"
const draftRoot = dirname(require.resolve(`${draftPackage}/package.json`))

export default defineConfig({
  staged: {
    "*.{js,mjs,ts,mts,tsx,md,css,scss,json,yaml,yml,html}": "prettier --write",
    "*.{js,mjs,ts,mts,tsx}":
      "vp lint --deny-warnings --no-error-on-unmatched-pattern",
    // Return a command so staged filenames are not passed as test filters.
    "{*.{js,mjs,ts,mts,tsx,snap},package.json,pnpm-lock.yaml,.nvmrc}": () =>
      "pnpm test:versions",
  },
  pack: {
    entry: { "draftjs-filters": "src/lib/index.ts" },
    format: ["esm", "cjs"],
    dts: true,
    // The demo build writes to dist first; keep its assets when packaging.
    clean: false,
    platform: "neutral",
    target: "es2020",
    outExtensions: ({ format }) => ({
      js: format === "cjs" ? ".cjs" : ".esm.js",
      dts: format === "cjs" ? ".d.cts" : ".d.ts",
    }),
    deps: { neverBundle: ["react", "immutable", /^draft-js(?:\/|$)/] },
  },
  lint: {
    plugins: ["oxc", "typescript", "unicorn"],
    ignorePatterns: ["docs", "dist", "coverage", "pasting"],
    categories: { correctness: "error" },
  },
  plugins: [react()],
  base: "/draftjs-filters/",
  test: {
    environment: "jsdom",
    include: ["src/**/*.test.{ts,tsx}"],
    setupFiles: ["./src/setupTests.js"],
    // Resolve both the public API and internal imports to the selected version.
    alias: [
      { find: /^draft-js$/, replacement: join(draftRoot, "lib/Draft.js") },
      { find: /^draft-js\/(.*)$/, replacement: `${draftRoot}/$1` },
    ],
    coverage: {
      provider: "v8",
      thresholds: {
        statements: 100,
        branches: 100,
        functions: 100,
        lines: 100,
      },
      include: ["src/**/*.{ts,tsx}"],
      exclude: ["**/*.test.*", "src/tests/**", "**/*.d.ts"],
      reporter: ["text", "html", "lcov"],
      reportsDirectory: `coverage/${version}`,
    },
  },
})
