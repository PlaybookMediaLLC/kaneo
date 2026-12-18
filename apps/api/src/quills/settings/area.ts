import { eq } from "drizzle-orm";
import { createId } from "@kaneo/ids";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { settings } from "../../database/quills/schema/auth";
import {
  defineQuillsRoute,
  type AnyQuillsRoute,
} from "../framework/define-route";
import { receiptOf, type Receipt } from "./receipt-fields";

// One settings area: a read and a partial update of the workspace settings row.
// The workspace name and slug belong to Kaneo and are never written here.

export type SettingsRow = typeof settings.$inferSelect;
type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];
type Change = Omit<Partial<typeof settings.$inferInsert>, "name" | "slug">;

export function parseJson(value: string | null): Record<string, unknown> {
  try {
    const parsed: unknown = JSON.parse(value || "{}");
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

/**
 * Whether the portal is on. Portals are on unless a teammate turned theirs off
 * (`portalConfig.enabled: false`); a malformed config keeps the portal closed.
 */
export function portalOn(portalConfig: string | null): boolean {
  try {
    const parsed: unknown = JSON.parse(portalConfig || "{}");
    return (
      !!parsed &&
      typeof parsed === "object" &&
      !Array.isArray(parsed) &&
      (parsed as Record<string, unknown>).enabled !== false
    );
  } catch {
    return false;
  }
}

export const record = (value: unknown): Record<string, unknown> =>
  value && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};

export const bool = (value: unknown, fallback: boolean) =>
  typeof value === "boolean" ? value : fallback;

export const str = (value: unknown) =>
  typeof value === "string" ? value : undefined;

/** Removes undefined keys so a partial patch never clears a stored value. */
export const defined = <T extends Record<string, unknown>>(value: T) =>
  Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined),
  ) as Partial<T>;

export function settingsArea<
  R extends z.ZodObject,
  P extends z.ZodObject,
  A extends "portal" | "branding" | "widget" | "developer" | "labs",
>(area: {
  /** Path segment and event name. */
  name: A;
  /** Title-case name for operation IDs. */
  title: string;
  label: string;
  response: R;
  read: (row: SettingsRow, db: Db) => z.input<R> | Promise<z.input<R>>;
  patch: P;
  apply: (
    row: SettingsRow,
    patch: z.output<P>,
    db: Db,
  ) => Change | Promise<Change>;
  /**
   * The fields a receipt may hold (see receipt-fields.ts): only what `apply` writes. Never a secret,
   * a token, a credential, a file key, portal access data, or the Kaneo name or slug.
   */
  receipt: readonly string[];
}) {
  const read = async (db: Db, lock: boolean) => {
    const query = db.select().from(settings).limit(1);
    const [row] = await (lock ? query.for("update") : query);
    if (!row) throw new Error("Albus settings were not initialized");
    return row;
  };
  const get = defineQuillsRoute({
    method: "get",
    path: `/settings/${area.name}` as const,
    operationId: `getQuills${area.title}Settings`,
    summary: `Get the ${area.label} settings`,
    description: `Returns the workspace's ${area.label} settings, with the default filled in for each value that was never saved. Requires the \`manage_settings\` permission.`,
    action: "manage_settings",
    response: area.response,
    responseDescription: `The ${area.label} settings`,
    handler: async ({ db }) => area.read(await read(db, false), db),
  });
  const update = defineQuillsRoute({
    method: "put",
    path: `/settings/${area.name}` as const,
    operationId: `updateQuills${area.title}Settings`,
    summary: `Update the ${area.label} settings`,
    description: `Changes only the fields that the body sends; fields left out keep their value. The body must name at least one field. Requires the \`manage_settings\` permission. Records a \`settings.${area.name}_updated\` event. When a field that undo restores changed, the response's receiptId undoes this change with POST /settings/receipts/{receiptId}/undo.`,
    action: "manage_settings",
    ...(area.name === "branding"
      ? {
          errors: {
            409: "The Help Center script binding changed or the settings cannot safely be updated",
          },
        }
      : {}),
    body: area.patch.refine(
      (patch) => Object.keys(patch).length > 0,
      "Send at least one field",
    ),
    response: area.response.extend({
      receiptId: z.string().nullable().openapi({
        description:
          "The receipt of this change, for POST /settings/receipts/{receiptId}/undo. Null when no field that undo restores changed, or when the change is too large to keep for undo.",
        example: "audit_01m8rxxee8esga9vd9jq97tmqv",
      }),
    }),
    responseDescription: `The ${area.label} settings`,
    // The receipt goes only into the audit row (events.ts); the response holds its ID only.
    event: ({ workspaceId }, result, raw) => {
      const { receipt } = raw as { receipt?: Receipt | null };
      const { receiptId } = result as { receiptId: string | null };
      return {
        type: `settings.${area.name}_updated` as const,
        entityType: "settings",
        entityId: workspaceId,
        ...(receipt && receiptId ? { receipt, receiptId } : {}),
      };
    },
    handler: async ({ db, body }) => {
      const row = await read(db, true);
      const [updated] = await db
        .update(settings)
        .set(await area.apply(row, body as z.output<P>, db))
        .where(eq(settings.id, row.id))
        .returning();
      const receipt = receiptOf(area.name, area.receipt, row, updated!);
      // The response schema drops `receipt`; the event reads it from the raw result.
      return Object.assign(await area.read(updated!, db), {
        receiptId: receipt && createId("audit_log"),
        receipt,
      });
    },
  });
  return apiRouter<BaseVariables & { workspaceId: string }>()
    .openapi(...get)
    .openapi(...update);
}
