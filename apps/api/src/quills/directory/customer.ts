import { and, eq, inArray, isNull, sql, type SQL } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { nullableResponseTimestamp, responseTimestamp, z } from "../../openapi";
import { principal, user } from "../../database/quills/schema/auth";
import {
  postComments,
  postVotes,
  posts,
} from "../../database/quills/schema/posts";
import { companyAttributeDefinitions } from "../../database/quills/schema/company-attributes";
import { userAttributeDefinitions } from "../../database/quills/schema/user-attributes";
import type { AnyQuillsRoute } from "../framework/define-route";
import { httpUrl } from "../portal/feedback/viewer";

// Shared rules for the people directory. Customers only: never a Kaneo teammate,
// a profile linked to a Kaneo member, a service principal or a test customer.

export type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const isCustomerPrincipal = and(
  isNull(principal.kaneoUserId),
  isNull(principal.testOwnerPrincipalId),
  eq(principal.role, "user"),
  inArray(principal.type, ["user", "anonymous"]),
)!;

/** Rows that are customers of this workspace. Use with `customerFrom`. */
export const isCustomer = and(
  isCustomerPrincipal,
  // A portal profile links a Kaneo account with no membership (decision D1) and is a customer.
  // A profile whose account has a teammate principal here (a member, now or before) is not.
  sql`not exists (select 1 from ${principal} m where m.kaneo_user_id = ${user.kaneoUserId})`,
)!;

const notTestAuthor = (author: SQL) =>
  sql`not exists (select 1 from ${principal} t where t.id = ${author} and t.test_owner_principal_id is not null)`;

export const activity = {
  postCount: sql<number>`(select count(*)::int from ${posts} ap where ap.principal_id = ${principal.id} and ap.deleted_at is null)`,
  commentCount: sql<number>`(select count(*)::int from ${postComments} ac join ${posts} ap on ap.id = ac.post_id where ac.principal_id = ${principal.id} and ac.deleted_at is null and ${notTestAuthor(sql`ap.principal_id`)})`,
  voteCount: sql<number>`(select count(*)::int from ${postVotes} av join ${posts} ap on ap.id = av.post_id where av.principal_id = ${principal.id} and ${notTestAuthor(sql`ap.principal_id`)})`,
};

export const personColumns = {
  principalId: principal.id,
  userId: user.id,
  type: principal.type,
  name: user.name,
  displayName: principal.displayName,
  email: user.email,
  contactEmail: principal.contactEmail,
  image: user.image,
  avatarUrl: principal.avatarUrl,
  emailVerified: user.emailVerified,
  country: user.country,
  locale: user.locale,
  externalId: user.externalId,
  metadata: user.metadata,
  companyId: principal.companyId,
  blockedAt: principal.blockedAt,
  joinedAt: principal.createdAt,
  ...activity,
};

export const attributeValue = z.union([
  z.string().max(1000),
  z.number(),
  z.boolean(),
]);
export const attributesInput = z
  .record(z.string().min(1).max(64), attributeValue.nullable())
  .refine((value) => Object.keys(value).length <= 50, "At most 50 attributes")
  .openapi({
    description:
      "Custom attribute values to set, keyed by attribute definition key. Every key needs an attribute definition (a user attribute for a person, a company attribute for a company), or the request fails with 400. Each value is converted to the definition's type and must be valid for it (400 otherwise); a date is stored as an ISO 8601 string. Null removes the attribute; keys you don't send stay unchanged. Up to 50 keys of 1 to 64 characters; a string value is up to 1,000 characters.",
    example: { plan: "enterprise", seats: 25, beta_tester: true },
  });

/** Keys starting with "_" are internal; only primitive values are attributes. */
export const attributeList = (values: Record<string, unknown>) =>
  Object.entries(values).flatMap(([key, value]) =>
    !key.startsWith("_") && attributeValue.safeParse(value).success
      ? [{ key, value: value as string | number | boolean }]
      : [],
  );
export const attributeListSchema = z
  .array(
    z.object({
      key: z.string().openapi({
        description: "Key of the attribute, as named by its definition.",
        example: "plan",
      }),
      value: attributeValue.openapi({
        description:
          "Value of the attribute: a string, number or boolean. A date attribute holds an ISO 8601 string.",
        example: "enterprise",
      }),
    }),
  )
  .openapi({
    description:
      "Custom attributes of the record as key and value pairs. Internal keys (starting with `_`) and values that aren't a string, number or boolean are left out.",
  });

export const person = z.object({
  principalId: z.string().openapi({
    description:
      "Principal ID of the person: their actor in the support desk. Use it in the `/users/{principalId}` routes.",
    example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
  }),
  userId: z.string().nullable().openapi({
    description:
      "ID of the person's customer profile, which holds their name, email and attributes. Null for channel-only leads (such as inbound voice or messaging callers) without a linked profile row.",
    example: "user_01m8rz9gcafztr3vbvz8yn3197",
  }),
  name: z.string().openapi({
    description: "Name of the person.",
    example: "Dana Whitfield",
  }),
  email: z.string().nullable().openapi({
    description:
      "Account email of the person. Null when unset, or when it's the placeholder address that an anonymous lead's profile carries.",
    example: "dana@example.com",
  }),
  contactEmail: z.string().nullable().openapi({
    description:
      "Contact email the person left, typically a lead who gave an address in the messenger. Null when none was given.",
    example: "dana.w@example.com",
  }),
  image: z.string().nullable().openapi({
    description: "URL of the person's avatar image. Null when unset.",
    example: "https://example.com/avatars/dana.png",
  }),
  emailVerified: z.boolean().openapi({
    description: "Whether the account email is verified.",
    example: true,
  }),
  isLead: z.boolean().openapi({
    description:
      "Whether the person is a lead: an anonymous visitor who hasn't been identified. False for an identified customer.",
    example: false,
  }),
  country: z.string().nullable().openapi({
    description:
      "Country of the person as an ISO 3166-1 alpha-2 code, taken from the request's geo headers when a session starts. Null when unknown.",
    example: "DE",
  }),
  locale: z.string().nullable().openapi({
    description:
      "Locale that the person's sign-in provider reported, as a BCP 47 tag. Null when unknown.",
    example: "en-US",
  }),
  externalId: z.string().nullable().openapi({
    description:
      "ID your app gave the person: the verified `sub` of a widget identify token, or the `externalId` set through the API. Null when unset.",
    example: "usr_48213",
  }),
  attributes: attributeListSchema,
  companyId: z.string().nullable().openapi({
    description: "ID of the company the person belongs to. Null when none.",
    example: "company_01m8rz9gcafztr3vee9jvpa75f",
  }),
  blockedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the person was blocked, in ISO 8601 UTC. Null when not blocked. A blocked person's portal and widget requests are refused.",
    example: null,
  }),
  joinedAt: responseTimestamp.openapi({
    description:
      "Time the person was added to the workspace (their principal was created), in ISO 8601 UTC.",
    example: "2026-02-11T15:04:22.000Z",
  }),
  postCount: z.number().openapi({
    description:
      "Number of feedback posts the person wrote, deleted posts left out.",
    example: 3,
  }),
  commentCount: z.number().openapi({
    description:
      "Number of comments the person wrote on feedback posts, leaving out deleted comments and comments on test customers' posts.",
    example: 7,
  }),
  voteCount: z.number().openapi({
    description:
      "Number of feedback posts the person voted for, leaving out votes on test customers' posts.",
    example: 12,
  }),
});

/** Lead rows carry a synthetic account email that must never render. */
export const realEmail = (email: string | null) => {
  const trimmed = email?.trim();
  return trimmed &&
    !/@anon\.(usealbus\.app|quills\.io|quackback\.io)$/i.test(trimmed)
    ? trimmed
    : null;
};

export function parseMetadata(metadata: string | null) {
  try {
    const value: unknown = JSON.parse(metadata || "{}");
    return value && typeof value === "object" && !Array.isArray(value)
      ? (value as Record<string, unknown>)
      : {};
  } catch {
    return {};
  }
}

export type PrincipalId = typeof principal.$inferSelect.id;
type PersonRow = Awaited<ReturnType<typeof loadCustomer>>;
export const toPerson = (row: PersonRow): z.input<typeof person> => ({
  principalId: row.principalId,
  userId: row.userId ?? null,
  name:
    row.name ??
    row.displayName ??
    (row.type === "anonymous" ? "Visitor" : "Customer"),
  email: realEmail(row.email),
  contactEmail: realEmail(row.contactEmail),
  image: httpUrl(row.image ?? row.avatarUrl),
  emailVerified: row.emailVerified ?? false,
  isLead: row.type === "anonymous",
  country: row.country ?? null,
  locale: row.locale ?? null,
  externalId: row.externalId ?? null,
  attributes: attributeList(parseMetadata(row.metadata)),
  companyId: row.companyId,
  blockedAt: row.blockedAt,
  joinedAt: row.joinedAt,
  postCount: Number(row.postCount),
  commentCount: Number(row.commentCount),
  voteCount: Number(row.voteCount),
});

/** One customer of this workspace, or 404. `lock` holds the principal row. */
export async function loadCustomer(db: Db, principalId: string, lock = false) {
  if (lock) {
    // Lock `principal` directly before the `leftJoin`: PostgreSQL forbids bare
    // `FOR UPDATE` on the nullable side of an outer join, and Drizzle qualifies
    // `for("update", { of: principal })` with the schema (`"quills"."principal"`),
    // which PostgreSQL rejects ("FOR UPDATE must specify unqualified relation names").
    const [locked] = await db
      .select({ id: principal.id })
      .from(principal)
      .where(
        and(eq(principal.id, principalId as PrincipalId), isCustomerPrincipal),
      )
      .limit(1)
      .for("update");
    if (!locked) throw new HTTPException(404, { message: "Person not found" });
  }
  const [row] = await db
    .select(personColumns)
    .from(principal)
    .leftJoin(user, eq(user.id, principal.userId))
    .where(and(eq(principal.id, principalId as PrincipalId), isCustomer))
    .limit(1);
  if (!row) throw new HTTPException(404, { message: "Person not found" });
  return row;
}

type Definitions =
  | typeof userAttributeDefinitions
  | typeof companyAttributeDefinitions;

/** Checks attribute values against the workspace definitions and coerces them. */
export async function coerceAttributes(
  db: Db,
  input: Record<string, string | number | boolean | null>,
  table: Definitions = userAttributeDefinitions,
) {
  const keys = Object.keys(input);
  if (!keys.length) return { set: {}, remove: [] as string[] };
  const definitions = await db
    .select({ key: table.key, type: table.type })
    .from(table)
    .where(inArray(table.key, keys));
  const types = new Map(definitions.map((d) => [d.key, d.type]));
  const set: Record<string, string | number | boolean> = {};
  const remove: string[] = [];
  for (const [key, value] of Object.entries(input)) {
    const type = types.get(key);
    if (!type)
      throw new HTTPException(400, {
        message: `No attribute definition for "${key}"`,
      });
    if (value === null) {
      remove.push(key);
      continue;
    }
    const coerced = coerce(value, type);
    if (coerced === undefined)
      throw new HTTPException(400, {
        message: `Attribute "${key}" is not a valid ${type}`,
      });
    set[key] = coerced;
  }
  return { set, remove };
}

export function coerce(value: string | number | boolean, type: string) {
  if (type === "string") return String(value);
  if (type === "boolean")
    return typeof value === "boolean"
      ? value
      : value === "true"
        ? true
        : value === "false"
          ? false
          : undefined;
  if (type === "date") {
    const time =
      typeof value === "boolean" ? Number.NaN : new Date(value).getTime();
    return Number.isNaN(time) ? undefined : new Date(time).toISOString();
  }
  const number = typeof value === "boolean" ? Number.NaN : Number(value);
  return value === "" || !Number.isFinite(number) ? undefined : number;
}

/** Stored metadata with `set` merged in and `remove` taken out. Internal keys stay. */
export function mergeMetadata(
  metadata: string | null,
  change: { set: Record<string, unknown>; remove: string[] },
) {
  const merged: Record<string, unknown> = {
    ...parseMetadata(metadata),
    ...change.set,
  };
  for (const key of change.remove) delete merged[key];
  return JSON.stringify(merged);
}
