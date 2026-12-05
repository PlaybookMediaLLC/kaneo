/**
 * Zero-dependency Vite plugin that proxies `/api/quills-public/*` to your Kaneo instance during
 * `vite dev` and `vite preview`, scrubbing `Cookie` and `Set-Cookie` headers to mirror a
 * production same-origin reverse proxy (Nginx, Cloudflare Workers, Vercel, Caddy).
 */

export interface QuillsViteProxyOptions {
  /** Kaneo instance origin (e.g. `https://support.acme.com`) or API base (`.../api`). */
  apiUrl: string;
  /** Local path prefix to proxy (default `"/api/quills-public"`). */
  pathPrefix?: string;
}

type ProxyIncoming = { headers: Record<string, string | string[] | undefined> };
type ProxyClientReq = { removeHeader: (name: string) => void };
type ProxyHooks = {
  on: (event: string, listener: (...args: unknown[]) => void) => void;
};

export interface QuillsVitePlugin {
  name: string;
  config(): {
    server: { proxy: Record<string, unknown> };
    preview: { proxy: Record<string, unknown> };
  };
}

export function quillsDevProxy(
  options: QuillsViteProxyOptions,
): QuillsVitePlugin {
  const raw = options.apiUrl.trim().replace(/\/+$/, "");
  const target = raw.endsWith("/api") ? raw.slice(0, -4) : raw;
  const prefix = `/${(options.pathPrefix ?? "/api/quills-public").replace(/^\/+|\/+$/g, "")}`;

  const proxyEntry = {
    target,
    changeOrigin: true,
    secure: target.startsWith("https://"),
    ...(prefix !== "/api/quills-public"
      ? {
          rewrite: (path: string) =>
            path.replace(
              new RegExp(`^${prefix.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
              "/api/quills-public",
            ),
        }
      : {}),
    configure(proxy: ProxyHooks) {
      proxy.on("proxyReq", (proxyReq: unknown) => {
        (proxyReq as ProxyClientReq).removeHeader("cookie");
      });
      proxy.on("proxyRes", (proxyRes: unknown) => {
        delete (proxyRes as ProxyIncoming).headers["set-cookie"];
      });
    },
  };

  return {
    name: "quills-dev-proxy",
    config() {
      return {
        server: { proxy: { [prefix]: proxyEntry } },
        preview: { proxy: { [prefix]: proxyEntry } },
      };
    },
  };
}
