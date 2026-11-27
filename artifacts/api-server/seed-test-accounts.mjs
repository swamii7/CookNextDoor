// Explicit, development-only command. Never run during build, startup or publish.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";

const root = new URL(".", import.meta.url);
const outfile = fileURLToPath(new URL("dist/seed-test-accounts.mjs", root));
await build({
  stdin: {
    contents: 'import { seedTestAccounts } from "./src/scripts/seedTestAccounts"; import { pool } from "@workspace/db"; try { await seedTestAccounts(); } finally { await pool.end(); }',
    resolveDir: fileURLToPath(root),
    sourcefile: "seed-test-accounts-entry.ts",
    loader: "ts",
  },
  outfile, platform: "node", bundle: true, format: "esm", external: ["pg-native"],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
await import(outfile);
