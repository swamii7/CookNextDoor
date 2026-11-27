import { build } from "esbuild";
import { fileURLToPath } from "node:url";
const root = new URL(".", import.meta.url);
const outfile = fileURLToPath(new URL("dist/seed-india.mjs", root));
await build({
  stdin: { contents: 'import { seedMumbaiPreview } from "./src/lib/mumbaiPreview"; import { pool } from "@workspace/db"; await seedMumbaiPreview(); console.log("Mumbai demo catalogue ready; historical orders preserved."); await pool.end();', resolveDir: fileURLToPath(root), sourcefile: "seed-india-entry.ts", loader: "ts" },
  outfile, platform: "node", bundle: true, format: "esm", external: ["pg-native"],
  banner: { js: "import { createRequire } from 'node:module'; const require = createRequire(import.meta.url);" },
});
await import(outfile);
