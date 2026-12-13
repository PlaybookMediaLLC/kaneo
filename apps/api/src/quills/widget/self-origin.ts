function parseHttpOrigin(raw: string | undefined): string | null {
  const trimmed = raw?.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }
    return parsed.origin.toLowerCase();
  } catch {
    return null;
  }
}

/**
 * Resolves the public origin of this Albus/Kaneo instance for widget CORS and
 * anti-spam self-origin checks. Behind TLS-terminating reverse proxies (e.g.
 * DigitalOcean App Platform + nginx), `c.req.url` arrives as `http://...`, so
 * we honor `X-Forwarded-Proto: https` and configured `KANEO_CLIENT_URL` /
 * `KANEO_API_URL` origins when matching the request host.
 */
export function resolveWidgetSelfOrigin(
  reqUrl: string,
  forwardedProto?: string,
  env: NodeJS.ProcessEnv = process.env,
): string | null {
  let parsedReq: URL | null = null;
  try {
    parsedReq = new URL(reqUrl);
  } catch {
    parsedReq = null;
  }

  const firstProto = forwardedProto?.split(",")[0]?.trim().toLowerCase();
  if (parsedReq) {
    if (firstProto === "https" && parsedReq.protocol === "http:") {
      return `https://${parsedReq.host}`.toLowerCase();
    }
    for (const candidate of [env.KANEO_CLIENT_URL, env.KANEO_API_URL]) {
      const origin = parseHttpOrigin(candidate);
      if (
        origin &&
        new URL(origin).host.toLowerCase() === parsedReq.host.toLowerCase()
      ) {
        return origin;
      }
    }
    return parsedReq.origin.toLowerCase();
  }

  return (
    parseHttpOrigin(env.KANEO_CLIENT_URL) ?? parseHttpOrigin(env.KANEO_API_URL)
  );
}
