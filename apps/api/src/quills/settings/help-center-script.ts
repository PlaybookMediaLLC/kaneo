// Route-module helper: ../framework/define-route owns the workspace-scoped transaction.
import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { z } from "../../openapi";
import { customDomains } from "../../database/quills/schema/custom-domains";
import { parseBag } from "../feedback/settings-json";
import type { Database } from "../framework/define-route";
import { normalizeDomain } from "../operations/normalize-domain";

export const scriptCode = z
  .string()
  .max(10240)
  .refine(
    (value) =>
      Buffer.byteLength(value, "utf8") <= 10240 && !value.includes("\0"),
    "Use at most 10 KB of UTF-8 script without NUL characters",
  );

const stored = z.object({
  code: scriptCode,
  domain: z.string(),
  verifiedAt: z.string(),
  claim: z.string(),
});
export function savedScript(metadata: string | null) {
  return stored.safeParse(parseBag(metadata)?.helpCenterScript).data;
}

// Compare sites conservatively. Unknown deployments and shared cookie domains stay off.
function isolatedHost(host: string) {
  if (!normalizeDomain(host) || normalizeDomain(host) !== host) return false;
  const client = process.env.KANEO_CLIENT_URL;
  if (!client) return false;
  try {
    return [client, process.env.KANEO_API_URL || client].every((origin) => {
      const configured = new URL(origin);
      const site = configured.hostname
        .toLowerCase()
        .replace(/\.$/, "")
        .split(".")
        .slice(-2)
        .join(".");
      return (
        ["https:", "http:"].includes(configured.protocol) &&
        !!site &&
        host !== site &&
        !host.endsWith("." + site)
      );
    });
  } catch {
    return false;
  }
}

export async function verifiedHelpCenter(db: Database) {
  const [row] = await db
    .select()
    .from(customDomains)
    .where(eq(customDomains.kind, "help_center"))
    .limit(1);
  if (!row?.verifiedAt || !isolatedHost(row.domain)) return null;
  return {
    domain: row.domain,
    verifiedAt: row.verifiedAt.toISOString(),
    claim: row.verificationValue,
  };
}

export async function scriptMetadata(
  db: Database,
  metadata: string | null,
  code: string | undefined,
  domain: string | undefined,
) {
  if (code === undefined && domain !== undefined)
    throw new HTTPException(400, {
      message: "Send customJs when specifying a script domain",
    });
  if (code === undefined) return undefined;
  const bag = parseBag(metadata);
  if (!bag)
    throw new HTTPException(409, { message: "Stored settings are malformed" });
  if (!code.trim()) {
    delete bag.helpCenterScript;
  } else {
    const binding = await verifiedHelpCenter(db);
    if (!binding || binding.domain !== domain)
      throw new HTTPException(409, {
        message:
          "Verify an isolated Help Center domain before setting a script",
      });
    bag.helpCenterScript = { code, ...binding };
  }
  return JSON.stringify(bag);
}

// Restrict connect-src to one operator-approved origin. This cannot block frame navigation.
export function scriptCollector() {
  const value = process.env.QUILLS_HELP_CENTER_SCRIPT_COLLECTOR;
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" &&
      url.origin === value &&
      isolatedHost(url.hostname)
      ? url.origin
      : null;
  } catch {
    return null;
  }
}
