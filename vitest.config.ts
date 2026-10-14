import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  test: {
    environment: "node",
    env: {
      CALENDAR_ENCRYPTION_SECRET: "967b4a8fa7601b4bf8c3428ab7ef5d52df21a95328690d25f3c29c2ef082590a",
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
