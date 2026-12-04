import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
export default defineConfig({
  plugins: [react()],
  base: "./",
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          charts: ["lightweight-charts"],
          react: ["react", "react-dom", "zustand"],
        },
      },
    },
  },
  test: { include: ["src/**/*.test.ts"], setupFiles: ["./tests/setup.ts"] },
});
