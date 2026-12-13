import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

/** The unit tests. Two projects over one tree, `tests/`, which mirrors
 *  `src/`: `*.test.ts` runs in Node (the lib modules, the API routes, the
 *  middleware), `*.test.tsx` runs in jsdom (components and pages).
 *  No test may reach the network or the real document store: see
 *  tests/setup/all.ts. */
const alias = { "@": path.resolve(__dirname, "src") };

export default defineConfig({
  plugins: [react()],
  resolve: { alias },
  // the site's PostCSS config is Next.js's (a plugin named by a string),
  // which Vite refuses. Tests need no styles, so none are processed
  css: { postcss: { plugins: [] } },
  test: {
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      reporter: ["text-summary", "html"],
    },
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          environment: "node",
          include: ["tests/**/*.test.ts"],
          setupFiles: ["tests/setup/all.ts"],
        },
      },
      {
        extends: true,
        test: {
          name: "dom",
          environment: "jsdom",
          include: ["tests/**/*.test.tsx"],
          setupFiles: ["tests/setup/all.ts", "tests/setup/dom.tsx"],
        },
      },
    ],
  },
});
