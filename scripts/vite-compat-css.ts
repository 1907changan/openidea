import type { Plugin } from "vite";

const COMPAT_CSS_FILE = "compat-css.js";

/**
 * Emits the bundle's CSS text as `compat-css.js`, which `public/compat.js` loads
 * only on engines that lack `color-mix()`, `:focus-visible` or `:has()` (Safari 15.2).
 * Current browsers never request the file.
 */
export function compatCssPlugin(): Plugin {
  return {
    name: "openidea:compat-css",
    enforce: "post",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = (req.url ?? "").split("?")[0];
        if (url === `/${COMPAT_CSS_FILE}`) {
          res.setHeader("Content-Type", "text/javascript; charset=utf-8");
          res.end("window.__OPENIDEA_COMPAT_CSS__ = {};\n");
          return;
        }
        next();
      });
    },
    generateBundle(_options, bundle) {
      const map: Record<string, string> = {};
      for (const [fileName, item] of Object.entries(bundle)) {
        if (item.type !== "asset" || !fileName.endsWith(".css")) continue;
        const source = item.source;
        map[fileName] = typeof source === "string" ? source : new TextDecoder().decode(source);
      }
      const payload = JSON.stringify(map)
        .replace(/\u2028/g, "\\u2028")
        .replace(/\u2029/g, "\\u2029");
      this.emitFile({
        type: "asset",
        fileName: COMPAT_CSS_FILE,
        source:
          `window.__OPENIDEA_COMPAT_CSS__ = ${payload};\n` +
          'if (typeof window.__openideaCompatCssReady === "function") window.__openideaCompatCssReady();\n',
      });
    },
  };
}
