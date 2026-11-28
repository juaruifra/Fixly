import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";

// "@": path.resolve(__dirname, "./src") // linea antigua

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: { port: 4200 },
  resolve: {
    alias: {
      "@": path.resolve(import.meta.dirname, "./src"),
    },
  },
});
