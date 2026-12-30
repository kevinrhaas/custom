import { sceneSprite } from "./scripts/sprite.mjs";
import { defineConfig } from "vite";
import { api } from "./server.js";
export default defineConfig({
  base: "./",
  build: { outDir: "../site/storyloom", emptyOutDir: true },
  plugins: [
    {
      name: "storyloom",
      transformIndexHtml(html) {
        return html.replace(
          '<div id="root">',
          () => sceneSprite() + '<div id="root">',
        );
      },
      configureServer(server) {
        server.middlewares.use(api);
      },
    },
  ],
});
