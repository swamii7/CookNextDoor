// Manual development-only operation. Never run on startup or deployment.
import { build } from "esbuild";
import { fileURLToPath } from "node:url";
const root = new URL(".", import.meta.url);
const outfile = fileURLToPath(new URL("dist/seed-local-test-accounts.mjs", root));
await build({
  stdin: {
    contents: 'import { seedLocalTestAccounts } from "./src/scripts/seedLocalTestAccounts"; import { pool } from "@workspace/db"; try { await seedLocalTestAccounts(); } finally { await pool.end(); }',
    resolveDir: fileURLToPath(root), sourcefile: "seed-local-test-entry.ts", loader: "ts",
  },
  outfile, platform: "node", bundle: true, format: "esm", external: ["pg-native"],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
await import(outfile);
