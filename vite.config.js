import { defineConfig } from "vite";

export default defineConfig({
  // Caminhos relativos: funciona na raiz de um domínio ou numa subpasta.
  base: "./",
  server: {
    host: true,
    port: 5173,
  },
  preview: {
    host: true,
    port: 4173,
  },
});
