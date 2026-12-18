import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import runtimeErrorOverlay from "@replit/vite-plugin-runtime-error-modal";

const LIVE_CLERK_PUBLISHABLE_KEY = "pk_live_Y2xlcmsuY29va25leHRkb29yLmFpJA";
const rawPort = process.env.PORT;

if (!rawPort) {
  throw new Error(
    "PORT environment variable is required but was not provided.",
  );
}

const port = Number(rawPort);

if (Number.isNaN(port) || port <= 0) {
  throw new Error(`Invalid PORT value: "${rawPort}"`);
}

const basePath = process.env.BASE_PATH;

if (!basePath) {
  throw new Error(
    "BASE_PATH environment variable is required but was not provided.",
  );
}

export default defineConfig(async ({ command, isPreview }) => {
// TEMPORARY test login: only ever exposed to the dev server, never to builds or deployments.
const testAuthEnabled =
  command === "serve" &&
  !isPreview &&
  process.env.REPLIT_DEPLOYMENT !== "1" &&
  process.env.TEST_AUTH_ENABLED === "true";

return {
  base: basePath,
  define: {
    // Only the public key is exposed to the browser, never CLERK_SECRET_KEY.
    "import.meta.env.VITE_CLERK_PUBLISHABLE_KEY": JSON.stringify(
      process.env.CLERK_LIVE_PUBLISHABLE_KEY ||
        (command === "build" ? LIVE_CLERK_PUBLISHABLE_KEY : process.env.CLERK_PUBLISHABLE_KEY || ""),
    ),
    "import.meta.env.VITE_TEST_AUTH_ENABLED": JSON.stringify(testAuthEnabled ? "true" : "false"),
  },
  plugins: [
    react(),
    tailwindcss({ optimize: false }),
    runtimeErrorOverlay(),
    ...(process.env.NODE_ENV !== "production" &&
    process.env.REPL_ID !== undefined
      ? [
          await import("@replit/vite-plugin-cartographer").then((m) =>
            m.cartographer({
              root: path.resolve(import.meta.dirname, ".."),
            }),
          ),
          await import("@replit/vite-plugin-dev-banner").then((m) =>
            m.devBanner(),
          ),
        ]
      : []),
  ],
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "src"),
      "@assets": path.resolve(import.meta.dirname, "..", "..", "attached_assets"),
    },
    dedupe: ["react", "react-dom"],
  },
  root: path.resolve(import.meta.dirname),
  build: {
    outDir: path.resolve(import.meta.dirname, "dist/public"),
    emptyOutDir: true,
  },
  server: {
    port,
    strictPort: true,
    host: "0.0.0.0",
    allowedHosts: true,
    fs: {
      strict: true,
    },
  },
  preview: {
    port,
    host: "0.0.0.0",
    allowedHosts: true,
  },
};
});
