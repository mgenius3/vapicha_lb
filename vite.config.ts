import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig(({ mode }) => {
  // Local dev: the app calls /auth and /api on its own origin and Vite forwards them to the API.
  // Same origin means the browser keeps the API's SameSite=Lax login cookies.
  const apiTarget = loadEnv(mode, process.cwd(), "").API_PROXY_TARGET || "http://localhost:5173";
  const proxy = { target: apiTarget, changeOrigin: true, secure: true };

  return {
    plugins: [react()],
    resolve: { dedupe: ["react", "react-dom", "react-is"] },
    server: {
      port: 5174,
      proxy: { "/auth": proxy, "/api": proxy },
    },
    preview: {
      port: 4174,
      allowedHosts: [
        "localhost",
        "ib.vapicha.com",
        "ib.vapicha.africa",
      ],
    },
  };
});
