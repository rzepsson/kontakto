import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    // Ten sam alias co w tsconfig.json (`@/lib/...`), żeby testy importowały pliki tak jak aplikacja.
    alias: { "@": fileURLToPath(new URL("./", import.meta.url)) },
  },
});
