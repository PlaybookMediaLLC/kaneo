// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { inArray } from "drizzle-orm";
import type { TypeId } from "@kaneo/ids";
import { notificationPreferences } from "../../database/quills/schema/notifications";
import { readSettingsKey } from "../feedback/settings-json";
import type { Database } from "../framework/define-route";
import { MAIL_TYPES } from "../portal/unsubscribe-token";

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

/** The workspace-wide in-app default for "shipped" notices, from the stored notificationDefaults. */
export function workspaceShippedInAppDefault(
  rawDefaults: unknown,
): boolean | undefined {
  const matrix = asRecord(asRecord(rawDefaults)?.matrix);
  const inApp = asRecord(matrix?.[MAIL_TYPES.unsubscribe_shipped])?.inApp;
  return typeof inApp === "boolean" ? inApp : undefined;
}

export async function readInAppShippedPreferences(
  db: Database,
  principalIds: readonly TypeId<"principal">[],
): Promise<Map<TypeId<"principal">, boolean>> {
  const allowed = new Map<TypeId<"principal">, boolean>();
  if (principalIds.length === 0) return allowed;

  const [prefRows, rawDefaults] = await Promise.all([
    db
      .select({
        principalId: notificationPreferences.principalId,
        matrix: notificationPreferences.matrix,
      })
      .from(notificationPreferences)
      .where(inArray(notificationPreferences.principalId, [...principalIds])),
    readSettingsKey(db, "metadata", "notificationDefaults"),
  ]);

  const workspaceDefault = workspaceShippedInAppDefault(rawDefaults);
  const byPrincipal = new Map(
    prefRows.map((row) => [row.principalId, row.matrix]),
  );
  for (const principalId of principalIds) {
    const personal =
      byPrincipal.get(principalId)?.[MAIL_TYPES.unsubscribe_shipped]?.inApp;
    allowed.set(
      principalId,
      typeof personal === "boolean" ? personal : (workspaceDefault ?? true),
    );
  }
  return allowed;
}
