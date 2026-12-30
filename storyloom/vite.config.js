import { defineConfig } from "vite";
import { api } from "./server.js";
export default defineConfig({
  base: "./",
  build: { outDir: "../site/storyloom", emptyOutDir: true },
  plugins: [
    {
      name: "storyloom",
      configureServer(server) {
        server.middlewares.use(api);
      },
    },
  ],
});
