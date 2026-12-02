import { eq, sql } from "drizzle-orm";
import { apiRouter, z } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import { defineQuillsRoute } from "../framework/define-route";
import { replayHorizon, segmentIdentify } from "../framework/signed";
import { coerce, mergeMetadata } from "../directory/customer";

// POST /quills-public/signed/integrations/segment/{integrationId}/identify: Segment identify calls.
// framework/signed.ts checks the signature with the connection's shared secret; the workspace is the
// integration's. As in the source, a call updates only an existing customer found by email: each
// trait that a user attribute definition names (its external key, else its key) is coerced to the
// definition's type and merged into the customer's metadata. Other traits, unknown emails and
// teammates change nothing.
// ponytail: the delivery receipt and the replay horizon stop repeats; an identify call that Segment
// delivers late can still replace a newer value. Order by `timestamp` if CDPs reorder in practice.

const trait = z
  .union([z.string().max(10_000), z.number(), z.boolean(), z.null()])
  // Nested objects and arrays are not attributes: they read as absent.
  .catch(null);
const traits = z
  .record(z.string().max(200), trait)
  .refine((value) => Object.keys(value).length <= 500, "At most 500 traits")
  .openapi({
    description:
      "Traits by name. `email` finds the customer. A trait that a user attribute definition names (its external key, else its key) is converted to the definition's type and saved; others are ignored. Nested objects and arrays read as absent.",
    example: { email: "jane@example.com", plan: "pro", seats: 12 },
  });

const receive = defineQuillsRoute({
  audience: "signed",
  verifier: segmentIdentify,
  method: "post",
  path: "/integrations/{type}/{integrationId}/identify",
  operationId: "receiveQuillsIdentify",
  summary: "Receive a Segment identify call",
  description:
    "Called by Segment, not by API clients. The path names the Segment integration, and its stored shared secret checks the request: Segment signs the body (x-signature: base64 HMAC-SHA1). Finds an existing customer by the `email` trait (case-insensitive) and merges the traits that user attribute definitions name into the customer's attributes; `userId` is stored as the external user ID. Only existing customers change: unknown emails and teammates change nothing, and no customer is created. Calls older than 30 days are ignored. A repeated call (the same body within 30 days) changes nothing. Records a `user.identified` event when a customer changed.",
  action: "update",
  params: z.object({
    type: z.enum(["segment"]).openapi({
      description: "Provider that sends the call. Always `segment`.",
      example: "segment",
    }),
    integrationId: z
      .string()
      .regex(/^integration_[0-9a-z]{26}$/)
      .openapi({
        description: "ID of the Segment integration.",
        example: "integration_01m8rxs5z8e8mtfnhv4kq3vfg0",
      }),
  }),
  body: z.object({
    type: z.string().max(64).openapi({
      description:
        "Segment call type. Only `identify` is applied; others are ignored.",
      example: "identify",
    }),
    timestamp: z.string().max(64).optional().openapi({
      description:
        "When the call happened (ISO 8601). A call older than 30 days is ignored.",
      example: "2026-11-30T14:05:00.000Z",
    }),
    userId: z.string().max(255).nullable().optional().openapi({
      description:
        "Your user ID for the customer. Stored as the customer's external user ID.",
      example: "usr_4821",
    }),
    traits: traits.optional(),
    context: z.object({ traits: traits.optional() }).optional().openapi({
      description:
        "Segment context. Its `traits` are read too; top-level `traits` win over them.",
    }),
  }),
  response: z.object({
    status: z.enum(["updated", "unchanged", "unknown", "ignored"]).openapi({
      description:
        "`updated`: the customer's attributes changed. `unchanged`: the customer exists but nothing changed. `unknown`: no customer has this email, or it belongs to a teammate. `ignored`: not an identify call, no email, too old, or a repeated delivery.",
      example: "updated",
    }),
    principalId: z.string().nullable().openapi({
      description:
        "Principal of the matched customer. Null for `unknown` and `ignored`.",
      example: "principal_01m8rxs5z8e8mtfnk5r7ask0k8",
    }),
  }),
  responseDescription: "Whether a customer changed",
  replay: { status: "ignored", principalId: null },
  event: (_input, result) =>
    result.status === "updated" &&
    result.principalId !== null && {
      type: "user.identified",
      entityType: "principal",
      entityId: result.principalId,
      payload: { source: "segment" },
    },
  handler: async ({ db, body }) => {
    const answer = (
      status: "unchanged" | "unknown" | "ignored",
      principalId: string | null = null,
    ) => ({ status, principalId });
    if (body.type !== "identify") return answer("ignored");
    const at = body.timestamp ? new Date(body.timestamp) : null;
    if (at && at < replayHorizon()) return answer("ignored");
    // Top-level traits win over context traits, as in the source.
    const values = Object.assign({}, body.context?.traits, body.traits);
    const email =
      typeof values.email === "string" ? values.email.trim().toLowerCase() : "";
    if (!email || email.length > 254) return answer("ignored");
    const [match] = await db
      .select({
        id: user.id,
        kaneoUserId: user.kaneoUserId,
        metadata: user.metadata,
        principalId: principal.id,
      })
      .from(user)
      .innerJoin(principal, eq(principal.userId, user.id))
      .where(sql`lower(${user.email}) = ${email}`)
      .limit(1)
      .for("update");
    // A teammate's account is Kaneo's: a customer data platform never edits it.
    if (!match || match.kaneoUserId) return answer("unknown");
    const definitions = await db
      .select({
        key: userAttributeDefinitions.key,
        externalKey: userAttributeDefinitions.externalKey,
        type: userAttributeDefinitions.type,
      })
      .from(userAttributeDefinitions)
      .limit(500);
    const set: Record<string, string | number | boolean> = {};
    for (const definition of definitions) {
      const name = definition.externalKey ?? definition.key;
      // Own traits only: `constructor` and the like are not attributes.
      const value = Object.hasOwn(values, name) ? values[name] : undefined;
      if (value === null || value === undefined) continue;
      const coerced = coerce(value, definition.type);
      if (coerced !== undefined) set[definition.key] = coerced;
    }
    if (body.userId) set._externalUserId = body.userId;
    const metadata = mergeMetadata(match.metadata, { set, remove: [] });
    if (!Object.keys(set).length || metadata === match.metadata)
      return answer("unchanged", match.principalId);
    await db.update(user).set({ metadata }).where(eq(user.id, match.id));
    return { status: "updated" as const, principalId: match.principalId };
  },
});

export default apiRouter().openapi(...receive);
