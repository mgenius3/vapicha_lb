import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],
  resolve: { dedupe: ["react", "react-dom", "react-is"] },
  server: { port: 5174 },
  preview: {
    port: 4174,
    allowedHosts: [
      "localhost",
      "ib.vapicha.com",
      "ib.vapicha.africa",
    ],
  },
});
