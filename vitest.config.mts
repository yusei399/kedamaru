import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL(".", import.meta.url)) } },
  test: {
    include: ["app/**/*.test.{ts,tsx}", "lib/**/*.test.{ts,tsx}"],
    coverage: {
      provider: "v8",
      include: [
        "app/api/checkout/route.ts",
        "app/api/stripe/webhook/route.ts",
        "app/*/checkout/page.tsx",
        "app/*/checkout/success/page.tsx",
        "app/components/{checkout-form,checkout-complete}.tsx",
        "lib/{checkout-client,origin,pricing,stripe}.ts",
      ],
      reporter: ["text", "html", "json-summary"],
      thresholds: { statements: 100, branches: 100, functions: 100, lines: 100, perFile: true },
    },
  },
});
