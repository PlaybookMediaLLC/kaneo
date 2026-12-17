import { sql, type SQL } from "drizzle-orm";
import { z } from "../../openapi";
import type { SegmentCondition } from "../../database/quills/schema/segments";
import type { AnyQuillsRoute } from "../framework/define-route";

// Dynamic segment rules: the request shape and the SQL that evaluates them.
// Aliases: p = principal, u = customer_identity, co = companies.

export type Db = Parameters<AnyQuillsRoute["handler"]>[0]["db"];

const attributes = [
  "email",
  "email_verified",
  "created_at_days_ago",
  "post_count",
  "vote_count",
  "comment_count",
  "plan",
  "metadata_key",
  "name",
  "locale",
  "country",
  "principal_type",
  "company_plan",
  "company_mrr",
  "company_size",
  "company_industry",
  "company_attr",
] as const;
const operators = [
  "eq",
  "neq",
  "lt",
  "lte",
  "gt",
  "gte",
  "contains",
  "starts_with",
  "ends_with",
  "in",
  "is_set",
  "is_not_set",
] as const;
const scalar = z.union([z.string().max(200), z.number(), z.boolean()]);

const attributeDescription =
  "Customer property the condition tests. `email`, `name`, `locale`, `country`: the customer's profile fields (email compared ignoring case, country as an uppercase code). `email_verified`: whether the email is verified. `created_at_days_ago`: days since the customer joined the workspace. `post_count`, `vote_count`, `comment_count`: the customer's feedback posts, votes and comments (deleted posts and comments not counted). `plan`: the `plan` key of the customer's attributes. `metadata_key`: the customer attribute named by `metadataKey`. `principal_type`: `user` or `anonymous` (only identified `user` customers ever match a rule). `company_plan`, `company_size`, `company_industry`: fields of the customer's company. `company_mrr`: the company's monthly revenue in major units; a rule on it needs the `view_revenue` permission. `company_attr`: the company custom attribute named by `metadataKey`.";
const operatorDescription =
  "Comparison. `eq`, `neq`, `lt`, `lte`, `gt`, `gte`: compare with `value` (numerically when `value` is a number). `contains`, `starts_with`, `ends_with`: text match ignoring case. `in`: equals one of `values`. `is_set`, `is_not_set`: whether the property has a value (for `email_verified`, whether the email is verified; for counts, whether the count is above zero). A condition whose operator does not apply to its attribute is rejected.";

/** `value` holds one comparand; `values` holds the list for `in`. */
export const conditionSchema = z
  .object({
    attribute: z.enum(attributes).openapi({
      description: attributeDescription,
      example: "company_plan",
    }),
    operator: z.enum(operators).openapi({
      description: operatorDescription,
      example: "eq",
    }),
    value: scalar.nullable().optional().openapi({
      description:
        "Value to compare with: a string of up to 200 characters, a number or a boolean. For `created_at_days_ago`, a number of days; for `company_mrr`, an amount in major units (`100` means 100.00), not cents. Not used by `in`, `is_set` or `is_not_set`.",
      example: "Scale",
    }),
    values: z
      .array(z.union([z.string().max(200), z.number()]))
      .max(100)
      .nullable()
      .optional()
      .openapi({
        description:
          "Values for the `in` operator, up to 100 strings (each up to 200 characters) or numbers. Not used by other operators.",
        example: ["US", "CA"],
      }),
    metadataKey: z.string().max(64).nullable().optional().openapi({
      description:
        "Attribute key, up to 64 characters, for `metadata_key` (a customer attribute) and `company_attr` (a company custom attribute). Required for those two attributes. Not used by other attributes.",
      example: "seats",
    }),
  })
  .openapi({ description: "One condition of a dynamic segment rule." });
export const rulesSchema = z
  .object({
    match: z.enum(["all", "any"]).openapi({
      description:
        "How the conditions combine. `all`: a customer must match every condition; `any`: at least one.",
      example: "all",
    }),
    conditions: z.array(conditionSchema).min(1).max(20).openapi({
      description: "Conditions to test, 1 to 20.",
    }),
  })
  .openapi({
    description:
      "Rules of a dynamic segment. Only identified customers can match: teammates, leads and test customers never do.",
  });
export const rulesOutput = z
  .object({
    match: z.string().openapi({
      description:
        "How the conditions combine. `all`: a customer must match every condition; `any`: at least one.",
      example: "all",
    }),
    conditions: z
      .array(
        z
          .object({
            attribute: z.string().openapi({
              description: `${attributeDescription} Rules stored before this API may hold other attributes, which pause evaluation until corrected.`,
              example: "company_plan",
            }),
            operator: z.string().openapi({
              description: operatorDescription,
              example: "eq",
            }),
            value: z
              .union([z.string(), z.number(), z.boolean()])
              .nullable()
              .openapi({
                description:
                  "Value the condition compares with. Null for an `in` condition and when no value is stored, as for `is_set` and `is_not_set`.",
                example: "Scale",
              }),
            values: z
              .array(z.union([z.string(), z.number()]))
              .nullable()
              .openapi({
                description:
                  "Values of an `in` condition. Null for other operators.",
                example: null,
              }),
            metadataKey: z.string().nullable().openapi({
              description:
                "Attribute key of a `metadata_key` or `company_attr` condition. Null when unset.",
              example: null,
            }),
          })
          .openapi({ description: "One condition of the segment's rules." }),
      )
      .openapi({ description: "Conditions of the rules, in stored order." }),
  })
  .openapi({
    description:
      "Rules of a dynamic segment. A manual segment has none (null).",
  });

type Rules = z.output<typeof rulesSchema>;
type Stored = { match: "all" | "any"; conditions: SegmentCondition[] };

/** The stored (Quackback) shape keeps the `in` list in `value`. */
export const toStored = (rules: Rules): Stored => ({
  match: rules.match,
  conditions: rules.conditions.map((c) => ({
    attribute: c.attribute,
    operator: c.operator,
    value: c.operator === "in" ? (c.values ?? []) : (c.value ?? undefined),
    metadataKey: c.metadataKey ?? undefined,
  })),
});

export function fromStored(rules: Stored | null) {
  if (
    !rules ||
    !Array.isArray(rules.conditions) ||
    rules.conditions.length > 20 ||
    rules.conditions.some((c) => !c || typeof c !== "object")
  )
    return null;
  const output = rulesOutput.safeParse({
    match: rules.match,
    conditions: (rules.conditions ?? []).map((c) => ({
      attribute: String(c.attribute),
      operator: String(c.operator),
      value: Array.isArray(c.value) ? null : (c.value ?? null),
      values: Array.isArray(c.value) ? c.value : null,
      metadataKey: c.metadataKey ?? null,
    })),
  });
  return output.success ? output.data : null;
}

const compare: Record<string, string> = {
  eq: "=",
  neq: "!=",
  lt: "<",
  lte: "<=",
  gt: ">",
  gte: ">=",
};

function textCondition(
  field: SQL,
  c: SegmentCondition,
  { nullSafeNeq = false, upper = false, lower = false } = {},
): SQL | null {
  const norm = (v: unknown) =>
    upper
      ? String(v).toUpperCase()
      : lower
        ? String(v).toLowerCase()
        : String(v);
  if (c.operator === "is_set") return sql`${field} IS NOT NULL`;
  if (c.operator === "is_not_set") return sql`${field} IS NULL`;
  if (c.operator === "in") {
    const list = Array.isArray(c.value) ? c.value : [];
    return list.length
      ? sql`${field} IN (${sql.join(
          list.map((v) => sql`${norm(v)}`),
          sql`, `,
        )})`
      : null;
  }
  const value = norm(c.value);
  if (c.operator === "contains") return sql`${field} ILIKE ${`%${value}%`}`;
  if (c.operator === "starts_with") return sql`${field} ILIKE ${`${value}%`}`;
  if (c.operator === "ends_with") return sql`${field} ILIKE ${`%${value}`}`;
  const op = compare[c.operator];
  if (!op) return null;
  if (c.operator === "neq" && nullSafeNeq)
    return sql`(${field} IS NULL OR ${field} != ${value})`;
  if (typeof c.value === "number")
    return sql`(CASE WHEN (${field})::text ~ '^[+-]?[0-9]{1,200}([.][0-9]{1,200})?$' THEN (${field})::numeric END) ${sql.raw(op)} ${c.value}`;
  return sql`${field} ${sql.raw(op)} ${value}`;
}

function countCondition(count: SQL, c: SegmentCondition): SQL | null {
  if (c.operator === "is_set") return sql`${count} > 0`;
  if (c.operator === "is_not_set") return sql`${count} = 0`;
  const op = compare[c.operator];
  return op ? sql`${count} ${sql.raw(op)} ${Number(c.value)}` : null;
}

const counts = {
  post_count: sql`(SELECT count(*)::int FROM quills."posts" x WHERE x.principal_id = p.id AND x.deleted_at IS NULL)`,
  vote_count: sql`(SELECT count(*)::int FROM quills."post_votes" x WHERE x.principal_id = p.id)`,
  comment_count: sql`(SELECT count(*)::int FROM quills."post_comments" x WHERE x.principal_id = p.id AND x.deleted_at IS NULL)`,
};

/** One condition as SQL, or null when the stored condition is not supported. */
export function conditionSql(c: SegmentCondition): SQL | null {
  const meta = (key: string | undefined) =>
    key ? sql`(nullif(u.metadata, '')::jsonb ->> ${key})` : null;
  switch (c.attribute) {
    case "email":
      return textCondition(sql`lower(u.email)`, c, { lower: true });
    case "email_verified":
      if (c.operator === "is_set") return sql`u.email_verified = true`;
      if (c.operator === "is_not_set") return sql`u.email_verified = false`;
      if (
        !["eq", "neq"].includes(c.operator) ||
        !["true", "false"].includes(String(c.value))
      )
        return null;
      return sql`u.email_verified = ${(c.value === true || c.value === "true") !== (c.operator === "neq")}`;
    case "created_at_days_ago": {
      const op = compare[c.operator];
      return op
        ? sql`(now() - p.created_at) ${sql.raw(op)} (${Number(c.value)} * interval '1 day')`
        : null;
    }
    case "post_count":
    case "vote_count":
    case "comment_count":
      return countCondition(counts[c.attribute], c);
    case "plan":
      return textCondition(meta("plan")!, c);
    case "metadata_key": {
      const field = meta(c.metadataKey);
      return field && textCondition(field, c);
    }
    case "name":
      if (c.operator === "is_set") return sql`TRUE`;
      if (c.operator === "is_not_set") return sql`FALSE`;
      return textCondition(sql`u.name`, c);
    case "locale":
      return textCondition(sql`u.locale`, c, { nullSafeNeq: true });
    case "country":
      return textCondition(sql`u.country`, c, {
        nullSafeNeq: true,
        upper: true,
      });
    case "principal_type":
      if (c.operator === "is_set") return sql`TRUE`;
      if (c.operator === "is_not_set") return sql`FALSE`;
      return textCondition(sql`p.type`, c);
    case "company_plan":
      return textCondition(sql`co.plan`, c, { nullSafeNeq: true });
    case "company_size":
      return textCondition(sql`co.size`, c, { nullSafeNeq: true });
    case "company_industry":
      return textCondition(sql`co.industry`, c, { nullSafeNeq: true });
    case "company_mrr": {
      if (c.operator === "is_set") return sql`co.mrr_cents IS NOT NULL`;
      if (c.operator === "is_not_set") return sql`co.mrr_cents IS NULL`;
      const op = compare[c.operator];
      return op
        ? sql`(co.mrr_cents / 100.0) ${sql.raw(op)} ${Number(c.value)}`
        : null;
    }
    case "company_attr": {
      const key = c.metadataKey;
      return key
        ? textCondition(sql`(co.custom_attributes ->> ${key})`, c)
        : null;
    }
    default:
      return null;
  }
}

function validNumber(value: unknown) {
  return (
    typeof value !== "boolean" &&
    Boolean(String(value).trim()) &&
    Number.isFinite(Number(value))
  );
}
function validCondition(c: SegmentCondition) {
  if (c.operator === "is_set" || c.operator === "is_not_set")
    return conditionSql(c) !== null;
  if (c.operator === "in")
    return (
      Array.isArray(c.value) && c.value.length > 0 && conditionSql(c) !== null
    );
  if (c.value == null || Array.isArray(c.value)) return false;
  if (
    [
      "created_at_days_ago",
      "post_count",
      "vote_count",
      "comment_count",
      "company_mrr",
    ].includes(c.attribute)
  ) {
    if (!validNumber(c.value)) return false;
    if (
      c.attribute === "created_at_days_ago" &&
      Math.abs(Number(c.value)) > 365000
    )
      return false;
  }
  return conditionSql(c) !== null;
}

/** Importers may have stored unsupported conditions. Never apply a partial rule. */
export function checkRules(rules: Stored | null): rules is Stored {
  const parsed = rulesSchema.safeParse(fromStored(rules));
  return (
    parsed.success && rules !== null && rules.conditions.every(validCondition)
  );
}
export const validRulesSchema = rulesSchema.refine(
  (rules) => checkRules(toStored(rules)),
  "The rules contain a condition that cannot be evaluated",
);

/** Identified customers only. Teammates, leads and test customers never match. */
export function matchingSql(rules: Stored | null): SQL | null {
  if (!checkRules(rules)) return null;
  const parts = rules.conditions.map((condition) => conditionSql(condition)!);
  const combined = sql.join(
    parts.map((part) => sql`(${part})`),
    sql.raw(rules.match === "any" ? " OR " : " AND "),
  );
  return sql`SELECT p.id FROM quills."principal" p
    JOIN quills."customer_identity" u ON u.id = p.user_id
    LEFT JOIN quills."companies" co ON co.id = p.company_id
    WHERE p.role = 'user' AND p.type = 'user' AND p.kaneo_user_id IS NULL
      AND NOT EXISTS (SELECT 1 FROM quills."principal" m WHERE m.kaneo_user_id = u.kaneo_user_id)
      AND p.test_owner_principal_id IS NULL
      AND (${combined})`;
}

/** The most dynamic members one evaluation may hold. */
export const MAX_DYNAMIC_MEMBERS = 10000;
