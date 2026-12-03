import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Separate from vite.config.ts: unit tests need only the `@/` alias, not the
// Worker, TanStack Start or Tailwind plugins.
export default defineConfig({
	resolve: {
		alias: {
			"@": fileURLToPath(new URL("./src", import.meta.url)),
		},
	},
	test: {
		// A module with tests is a folder: `<module>/index.ts` + `<module>/test.ts`.
		include: ["src/**/test.ts"],
		environment: "node",
	},
});
