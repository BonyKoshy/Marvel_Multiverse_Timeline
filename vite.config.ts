import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "./src"),
    },
  },
  build: {
    outDir: "dist",
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes("src/data/entries/")) {
            return "catalog-data";
          }
          if (
            id.includes("node_modules/react/") ||
            id.includes("node_modules/react-dom/") ||
            id.includes("node_modules/react-router-dom/")
          ) {
            return "vendor-react";
          }
          if (
            id.includes("node_modules/dexie") ||
            id.includes("node_modules/zod")
          ) {
            return "vendor-data";
          }
          if (id.includes("node_modules/@radix-ui/")) {
            return "vendor-radix";
          }
          return undefined;
        },
      },
    },
  },
});
