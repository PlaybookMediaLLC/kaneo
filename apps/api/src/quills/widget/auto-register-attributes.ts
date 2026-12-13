import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import type { Database } from "../framework/define-route";

const MAX_AUTO_REGISTER_DEFINITIONS = 50;
const VALID_ATTR_KEY = /^[a-zA-Z][a-zA-Z0-9_-]{0,63}$/;

function inferAttributeType(
  value: string | number | boolean,
): "string" | "number" | "boolean" {
  if (typeof value === "number") return "number";
  if (typeof value === "boolean") return "boolean";
  return "string";
}

function humanLabel(key: string): string {
  const words = key.replace(/[_-]+/g, " ").trim();
  return words ? words.charAt(0).toUpperCase() + words.slice(1) : key;
}

/** Auto-registers unknown valid JWT traits up to the per-workspace cap. */
export async function autoRegisterMissingAttributes(
  db: Database,
  values: Map<string, string | number | boolean>,
  set: Record<string, string | number | boolean>,
  dryRun: boolean,
): Promise<void> {
  const missing = [...values.keys()].filter(
    (key) => !Object.hasOwn(set, key) && VALID_ATTR_KEY.test(key),
  );
  if (!missing.length) return;
  const existing = await db
    .select({ key: userAttributeDefinitions.key })
    .from(userAttributeDefinitions)
    .limit(MAX_AUTO_REGISTER_DEFINITIONS);
  const toRegister = missing.slice(
    0,
    Math.max(0, MAX_AUTO_REGISTER_DEFINITIONS - existing.length),
  );
  if (toRegister.length > 0 && !dryRun) {
    await db
      .insert(userAttributeDefinitions)
      .values(
        toRegister.map((key) => ({
          key,
          label: humanLabel(key),
          type: inferAttributeType(values.get(key)!),
        })),
      )
      .onConflictDoNothing();
  }
  for (const key of toRegister) {
    set[key] = values.get(key)!;
  }
}
