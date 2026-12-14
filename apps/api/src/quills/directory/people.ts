import {
  and,
  asc,
  desc,
  eq,
  ilike,
  inArray,
  isNull,
  ne,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { escapeLikePattern } from "../../search/like-pattern";
import { principal, user } from "../../database/quills/schema/auth";
import { contactIdentities } from "../../database/quills/schema/contact-identities";
import { conversationMessages } from "../../database/quills/schema/conversation";
import {
  postCommentReactions,
  postComments,
  postVotes,
  posts,
} from "../../database/quills/schema/posts";
import { segments, userSegments } from "../../database/quills/schema/segments";
import {
  userTagAssignments,
  userTags,
} from "../../database/quills/schema/user-tags";
import { defineQuillsRoute } from "../framework/define-route";
import {
  activity,
  attributesInput,
  coerceAttributes,
  isCustomer,
  loadCustomer,
  mergeMetadata,
  person,
  personColumns,
  toPerson,
  type Db,
} from "./customer";
import { byEmail, emailTaken, identifyCustomer } from "./identify-customer";

const principalParams = z.object({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "Principal ID of the customer or lead. Accepts the TypeID or its UUID. Teammates, test customers and service principals answer 404.",
    example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
  }),
});
export const email = z.string().trim().toLowerCase().email().max(254);
const notFound = {
  404: "Person not found: no customer or lead of this workspace has this principal ID",
};
const nonEmpty = (value: object) => Object.keys(value).length > 0;

/** A lead is an engaged anonymous visitor: it wrote, voted, reacted or left a contact email. */
const leadEngaged = sql`(
  ${principal.contactEmail} is not null
  or exists (select 1 from ${conversationMessages} m where m.principal_id = ${principal.id} and m.workspace_thread_key is null)
  or exists (select 1 from ${posts} p where p.principal_id = ${principal.id})
  or exists (select 1 from ${postVotes} v where v.principal_id = ${principal.id})
  or exists (select 1 from ${postComments} c where c.principal_id = ${principal.id})
  or exists (select 1 from ${postCommentReactions} r where r.principal_id = ${principal.id})
)`;

async function personResult(db: Db, principalId: string) {
  return toPerson(await loadCustomer(db, principalId));
}

const listUsers = defineQuillsRoute({
  method: "get",
  path: "/users",
  operationId: "listQuillsUsers",
  summary: "List customers or leads",
  description:
    "Lists one page of identified customers (`lifecycle=users`, the default) or leads (`lifecycle=leads`), with filters and offset paging. A lead is listed only once it engaged: it left a contact email, wrote a message, post or comment, voted or reacted. Customers only: teammates, test customers, service principals and contacts merged into another contact are never listed. `total` counts every match. Requires the `read` permission.",
  action: "read",
  query: z.object({
    search: z.string().trim().max(200).optional().openapi({
      description:
        "Text to look for, case-insensitive, anywhere in the name, account email, contact email or a linked identity value (secondary email, phone, external ID, handle). Up to 200 characters.",
      example: "dana",
    }),
    lifecycle: z.enum(["users", "leads"]).default("users").openapi({
      description:
        "Which people to list. `users`: identified customers; `leads`: anonymous visitors who engaged. Defaults to `users`.",
      example: "users",
    }),
    verified: z.enum(["true", "false"]).optional().openapi({
      description:
        "Filter by account email verification: `true` lists only verified people, `false` only unverified ones. Omit to list both.",
      example: "true",
    }),
    segmentId: flexibleToTypeIdSchema("segment").optional().openapi({
      description:
        "Only people in this segment. Accepts the TypeID or its UUID. An unknown segment answers 404.",
      example: "segment_01m8rz9gcafztr3vc6be5k87hk",
    }),
    tagId: flexibleToTypeIdSchema("user_tag").optional().openapi({
      description:
        "Only people with this user tag. Accepts the TypeID or its UUID. An unknown tag answers 404.",
      example: "user_tag_01m8rz9gcafztr3vc810dwfx5r",
    }),
    sort: z
      .enum(["newest", "oldest", "name", "most_active"])
      .default("newest")
      .openapi({
        description:
          "Sort order. `newest`: most recently added first; `oldest`: earliest added first; `name`: by name, A to Z; `most_active`: most posts, comments and votes combined first. Defaults to `newest`.",
        example: "newest",
      }),
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description:
        "Number of matching people to skip, from 0 to 100,000. Pass the previous page's `nextOffset`. Defaults to 0.",
      example: 0,
    }),
    limit: z.coerce.number().int().min(1).max(100).default(20).openapi({
      description:
        "Maximum number of people to return, from 1 to 100. Defaults to 20.",
      example: 20,
    }),
  }),
  response: z.object({
    items: z.array(person).openapi({
      description: "The people on this page, in the requested order.",
    }),
    total: z.number().openapi({
      description: "Number of people that match the filters, across all pages.",
      example: 148,
    }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset of the next page. Null when this page is the last one.",
      example: 20,
    }),
  }),
  responseDescription: "One page of people",
  errors: { 404: "Segment not found, or tag not found" },
  handler: async ({ db, query }) => {
    if (query.segmentId) {
      const [found] = await db
        .select({ id: segments.id })
        .from(segments)
        .where(eq(segments.id, query.segmentId))
        .limit(1);
      if (!found)
        throw new HTTPException(404, { message: "Segment not found" });
    }
    if (query.tagId) {
      const [found] = await db
        .select({ id: userTags.id })
        .from(userTags)
        .where(eq(userTags.id, query.tagId))
        .limit(1);
      if (!found) throw new HTTPException(404, { message: "Tag not found" });
    }
    const leads = query.lifecycle === "leads";
    const searchPattern = query.search
      ? `%${escapeLikePattern(query.search)}%`
      : null;
    const where = and(
      isCustomer,
      isNull(principal.mergedIntoPrincipalId),
      eq(principal.type, leads ? "anonymous" : "user"),
      leads ? leadEngaged : undefined,
      searchPattern
        ? or(
            ilike(user.name, searchPattern),
            ilike(user.email, searchPattern),
            ilike(principal.contactEmail, searchPattern),
            inArray(
              principal.id,
              db
                .select({ id: contactIdentities.principalId })
                .from(contactIdentities)
                .where(ilike(contactIdentities.value, searchPattern)),
            ),
          )
        : undefined,
      query.verified
        ? eq(user.emailVerified, query.verified === "true")
        : undefined,
      query.segmentId
        ? inArray(
            principal.id,
            db
              .select({ id: userSegments.principalId })
              .from(userSegments)
              .where(eq(userSegments.segmentId, query.segmentId)),
          )
        : undefined,
      query.tagId
        ? inArray(
            principal.id,
            db
              .select({ id: userTagAssignments.principalId })
              .from(userTagAssignments)
              .where(eq(userTagAssignments.tagId, query.tagId)),
          )
        : undefined,
    );
    const order = {
      newest: [desc(principal.createdAt), desc(principal.id)],
      oldest: [asc(principal.createdAt), asc(principal.id)],
      name: [asc(user.name), asc(principal.id)],
      most_active: [
        desc(
          sql`${activity.postCount} + ${activity.commentCount} + ${activity.voteCount}`,
        ),
        desc(principal.id),
      ],
    }[query.sort];
    const rows = await db
      .select(personColumns)
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(where)
      .orderBy(...order)
      .offset(query.offset)
      .limit(query.limit);
    const [count] = await db
      .select({ total: sql<number>`count(*)::int` })
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(where);
    const total = Number(count?.total ?? 0);
    return {
      items: rows.map(toPerson),
      total,
      nextOffset:
        query.offset + rows.length < total ? query.offset + rows.length : null,
    };
  },
});

const findByEmail = defineQuillsRoute({
  method: "get",
  path: "/users/by-email",
  operationId: "findQuillsUsersByEmail",
  summary: "Find the customer and the leads that use an email address",
  description:
    "Returns the identified customer whose account email matches, and the leads whose contact email matches, case-insensitive and oldest first. Teammates, test customers and service principals never match. Requires the `read` permission.",
  action: "read",
  query: z.object({
    email: email.openapi({
      description:
        "Email address to look up, matched case-insensitive. Up to 254 characters.",
      example: "dana@example.com",
    }),
  }),
  response: z.object({
    user: person.nullable().openapi({
      description:
        "The identified customer with this account email, the earliest added when several match. Null when none.",
    }),
    leads: z.array(person).openapi({
      description:
        "Leads with this contact email, earliest added first. Up to 20.",
    }),
  }),
  responseDescription: "The identified customer and up to 20 leads",
  handler: async ({ db, query }) => {
    const rows = await db
      .select(personColumns)
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          or(
            and(eq(principal.type, "user"), byEmail(query.email)),
            and(
              eq(principal.type, "anonymous"),
              sql`lower(${principal.contactEmail}) = ${query.email}`,
            ),
          ),
        ),
      )
      .orderBy(asc(principal.createdAt))
      .limit(21);
    const found = rows.find((row) => row.type === "user");
    return {
      user: found ? toPerson(found) : null,
      leads: rows
        .filter((row) => row.type === "anonymous")
        .slice(0, 20)
        .map(toPerson),
    };
  },
});

const findByExternalId = defineQuillsRoute({
  method: "get",
  path: "/users/by-external-id",
  operationId: "findQuillsUserByExternalId",
  summary: "Find the customer with your app's user ID",
  description:
    "Returns the identified customer whose external ID matches exactly (case-sensitive). The external ID is the ID your app gave the person: the signed `sub` of a widget identify token, or the `externalId` sent to the identify or update route. Use the returned principal ID with the voter and subscriber routes to vote or subscribe on their behalf. Leads, teammates and test customers never match. Requires the `read` permission.",
  action: "read",
  query: z.object({
    externalId: z.string().trim().min(1).max(255).openapi({
      description:
        "External ID to look up, matched exactly after trimming spaces. 1 to 255 characters.",
      example: "usr_48213",
    }),
  }),
  response: person,
  responseDescription: "The customer",
  errors: { 404: "No customer has this ID" },
  handler: async ({ db, query }) => {
    const [row] = await db
      .select(personColumns)
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          eq(principal.type, "user"),
          eq(user.externalId, query.externalId),
        ),
      )
      .limit(1);
    if (!row)
      throw new HTTPException(404, { message: "No customer has this ID" });
    return toPerson(row);
  },
});

const createUser = defineQuillsRoute({
  method: "post",
  path: "/users",
  operationId: "createQuillsUser",
  summary: "Create a customer",
  description:
    "Creates an identified customer: a customer profile and its principal. Not idempotent: use `POST /users/identify` to create or update by email or external ID. Requires the `create` permission. Records a `user.created` event.",
  action: "create",
  body: z.object({
    name: z.string().trim().min(1).max(200).openapi({
      description: "Name of the customer. 1 to 200 characters.",
      example: "Dana Whitfield",
    }),
    email: email.optional().openapi({
      description:
        "Account email of the customer, stored in lowercase. Must not belong to another profile in the workspace (409). Omit to create a customer without an email.",
      example: "dana@example.com",
    }),
    emailVerified: z.boolean().default(false).openapi({
      description:
        "Whether to mark the email as verified. Ignored without `email`. Defaults to false.",
      example: false,
    }),
  }),
  response: person,
  responseDescription: "The new customer",
  errors: {
    409: "Email already in use by another profile in the workspace",
  },
  event: (_input, result) => ({
    type: "user.created",
    entityType: "principal",
    entityId: result.principalId,
    payload: { emailVerified: String(result.emailVerified) },
  }),
  handler: async ({ db, body }) => {
    if (body.email && (await emailTaken(db, body.email)))
      throw new HTTPException(409, { message: "Email already in use" });
    const [identity] = await db
      .insert(user)
      .values({
        name: body.name,
        email: body.email ?? null,
        emailVerified: Boolean(body.email) && body.emailVerified,
      })
      .returning({ id: user.id });
    const [row] = await db
      .insert(principal)
      .values({
        userId: identity!.id,
        role: "user",
        type: "user",
        displayName: body.name,
        createdAt: new Date(),
      })
      .returning({ id: principal.id });
    return personResult(db, row!.id);
  },
});

const identifyUser = defineQuillsRoute({
  method: "post",
  path: "/users/identify",
  operationId: "identifyQuillsUser",
  summary: "Create or update a customer by external ID or email",
  description:
    "Finds the customer profile by `externalId` or, failing that, by email (case-insensitive), and updates it with the fields sent; a field you leave out stays unchanged, and sent attributes are merged into the stored ones. Without a match, creates a profile: its name defaults to the part of the email before the `@`. Creates the principal when the profile has none, and keeps the principal's display name and avatar in step with the profile. Repeating a request updates the same customer. Requires the `update` permission. Records a `user.identified` event.",
  action: "update",
  body: z.object({
    email: email.openapi({
      description:
        "Email address of the customer, stored in lowercase. Matches a profile when `externalId` doesn't, and becomes the profile's account email. Up to 254 characters.",
      example: "dana@example.com",
    }),
    name: z.string().trim().min(1).max(200).optional().openapi({
      description:
        "Name of the customer. 1 to 200 characters. A new profile without a name takes the part of the email before the `@`.",
      example: "Dana Whitfield",
    }),
    image: z
      .string()
      .url()
      .max(2048)
      .refine(
        (u) => /^https?:\/\//i.test(u),
        "Image URL must use http or https",
      )
      .optional()
      .openapi({
        description:
          "URL of the customer's avatar image, using http or https. Up to 2,048 characters.",
        example: "https://example.com/avatars/dana.png",
      }),
    emailVerified: z.boolean().optional().openapi({
      description:
        "Whether the email is verified. Omit to keep the stored value; a new profile defaults to false.",
      example: true,
    }),
    externalId: z.string().trim().min(1).max(255).optional().openapi({
      description:
        "ID your app gives the customer, 1 to 255 characters. A profile with this external ID wins over one with the email.",
      example: "usr_48213",
    }),
    attributes: attributesInput.optional(),
  }),
  response: person.extend({
    created: z.boolean().openapi({
      description:
        "Whether this request created the customer's principal. False when the customer already existed.",
      example: false,
    }),
  }),
  responseDescription: "The identified customer",
  errors: {
    409: "The matching profile is linked to an account, such as a teammate's, or the profile matched by external ID would take an email that another profile uses",
  },
  event: (_input, result) => ({
    type: "user.identified",
    entityType: "principal",
    entityId: result.principalId,
    payload: { created: String(result.created) },
  }),
  handler: async ({ db, body }) => {
    const { principalId, created } = await identifyCustomer(db, body);
    return { ...(await personResult(db, principalId)), created };
  },
});

const getUser = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}",
  operationId: "getQuillsUser",
  summary: "Get a customer with segments and tags",
  description:
    "Returns one customer or lead with the segments they belong to and their user tags, each sorted by name. Deleted segments and tags are left out. Requires the `read` permission.",
  action: "read",
  params: principalParams,
  response: person.extend({
    segments: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the segment.",
            example: "segment_01m8rz9gcafztr3vc6be5k87hk",
          }),
          name: z.string().openapi({
            description: "Name of the segment.",
            example: "Enterprise trials",
          }),
          color: z.string().openapi({
            description: "Color of the segment as a hex code.",
            example: "#6b7280",
          }),
          type: z.string().openapi({
            description:
              "Kind of segment. `manual`: teammates add and remove members; `dynamic`: membership comes from evaluating the segment's rules.",
            example: "manual",
          }),
        }),
      )
      .openapi({
        description: "Segments the person belongs to, by name. Up to 100.",
      }),
    tags: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "ID of the user tag.",
            example: "user_tag_01m8rz9gcafztr3vc810dwfx5r",
          }),
          name: z.string().openapi({
            description: "Name of the tag.",
            example: "VIP",
          }),
          color: z.string().openapi({
            description: "Display color of the tag, typically a hex code.",
            example: "#6b7280",
          }),
        }),
      )
      .openapi({
        description: "User tags assigned to the person, by name. Up to 100.",
      }),
  }),
  responseDescription: "The customer",
  errors: notFound,
  handler: async ({ db, params }) => ({
    ...(await personResult(db, params.principalId)),
    segments: await db
      .select({
        id: segments.id,
        name: segments.name,
        color: segments.color,
        type: segments.type,
      })
      .from(userSegments)
      .innerJoin(segments, eq(segments.id, userSegments.segmentId))
      .where(
        and(
          eq(userSegments.principalId, params.principalId),
          sql`${segments.deletedAt} is null`,
        ),
      )
      .orderBy(asc(segments.name))
      .limit(100),
    tags: await db
      .select({ id: userTags.id, name: userTags.name, color: userTags.color })
      .from(userTagAssignments)
      .innerJoin(userTags, eq(userTags.id, userTagAssignments.tagId))
      .where(
        and(
          eq(userTagAssignments.principalId, params.principalId),
          sql`${userTags.deletedAt} is null`,
        ),
      )
      .orderBy(asc(userTags.name))
      .limit(100),
  }),
});

const updateUser = defineQuillsRoute({
  method: "put",
  path: "/users/{principalId}",
  operationId: "updateQuillsUser",
  summary: "Update a customer's profile and attributes",
  description:
    "Updates the fields sent; a field you leave out stays unchanged. Send at least one field (400 otherwise). For a lead, `email` sets the contact email instead of the account email. Attributes need a user attribute definition; null removes one. A portal customer's profile, linked to their sign-in account, keeps its email, email verification and external ID (409). Requires the `update` permission. Records a `user.updated` event.",
  action: "update",
  params: principalParams,
  body: z
    .object({
      name: z.string().trim().min(1).max(200).optional().openapi({
        description:
          "Name of the person, 1 to 200 characters. Also becomes the principal's display name.",
        example: "Dana Whitfield",
      }),
      email: email.nullable().optional().openapi({
        description:
          "Email address, stored in lowercase. For an identified customer, the account email, which must not belong to another profile (409); for a lead, the contact email. Null clears it.",
        example: "dana@example.com",
      }),
      image: z
        .string()
        .url()
        .max(2048)
        .refine(
          (u) => /^https?:\/\//i.test(u),
          "Image URL must use http or https",
        )
        .nullable()
        .optional()
        .openapi({
          description:
            "URL of the person's avatar image, using http or https, up to 2,048 characters. Null clears it.",
          example: "https://example.com/avatars/dana.png",
        }),
      emailVerified: z.boolean().optional().openapi({
        description: "Whether the account email is verified.",
        example: true,
      }),
      externalId: z
        .string()
        .trim()
        .min(1)
        .max(255)
        .nullable()
        .optional()
        .openapi({
          description:
            "ID your app gives the person, 1 to 255 characters. Must not belong to another profile (409). Null clears it.",
          example: "usr_48213",
        }),
      attributes: attributesInput.optional(),
    })
    .refine(nonEmpty, "Send at least one field"),
  response: person,
  responseDescription: "The updated customer",
  errors: {
    ...notFound,
    409: "Email or external ID already in use by another profile, or the profile is linked to a sign-in account and keeps its email, email verification and external ID",
  },
  event: ({ params }) => ({
    type: "user.updated",
    entityType: "principal",
    entityId: params.principalId,
  }),
  handler: async ({ db, params, body }) => {
    const current = await loadCustomer(db, params.principalId, true);
    // A portal profile's email and sub name who may reach it from the widget (portal/widget-link.ts).
    if (
      current.userId &&
      (body.email !== undefined ||
        body.emailVerified !== undefined ||
        body.externalId !== undefined)
    ) {
      const [profile] = await db
        .select({ kaneoUserId: user.kaneoUserId })
        .from(user)
        .where(eq(user.id, current.userId));
      if (profile?.kaneoUserId)
        throw new HTTPException(409, {
          message:
            "A profile linked to a sign-in account keeps its email and external ID",
        });
    }
    const attributes = await coerceAttributes(db, body.attributes ?? {});
    const lead = current.type === "anonymous";
    if (
      !lead &&
      body.email &&
      (await emailTaken(db, body.email, current.userId ?? undefined))
    )
      throw new HTTPException(409, { message: "Email already in use" });
    if (body.externalId) {
      const [taken] = await db
        .select({ id: user.id })
        .from(user)
        .where(
          current.userId
            ? and(
                eq(user.externalId, body.externalId),
                ne(user.id, current.userId),
              )
            : eq(user.externalId, body.externalId),
        )
        .limit(1);
      if (taken)
        throw new HTTPException(409, { message: "External ID already in use" });
    }
    let linkedUserId = current.userId;
    if (linkedUserId) {
      await db
        .update(user)
        .set({
          name: body.name,
          email: lead ? undefined : body.email,
          image: body.image,
          emailVerified: body.emailVerified,
          externalId: body.externalId,
          metadata: body.attributes
            ? mergeMetadata(current.metadata, attributes)
            : undefined,
        })
        .where(eq(user.id, linkedUserId));
    } else if (
      body.emailVerified !== undefined ||
      body.externalId !== undefined ||
      body.attributes !== undefined ||
      (!lead && body.email !== undefined)
    ) {
      const [created] = await db
        .insert(user)
        .values({
          name:
            body.name ?? current.displayName ?? (lead ? "Visitor" : "Customer"),
          email: lead ? null : (body.email ?? null),
          image: body.image ?? current.avatarUrl ?? null,
          emailVerified: body.emailVerified ?? false,
          externalId: body.externalId ?? null,
          metadata: body.attributes
            ? mergeMetadata(current.metadata, attributes)
            : null,
        })
        .returning({ id: user.id });
      linkedUserId = created!.id;
    }
    await db
      .update(principal)
      .set({
        userId: linkedUserId !== current.userId ? linkedUserId : undefined,
        displayName: body.name,
        avatarUrl: body.image,
        contactEmail: lead ? body.email : undefined,
      })
      .where(eq(principal.id, params.principalId));
    return personResult(db, params.principalId);
  },
});

const deleteUser = defineQuillsRoute({
  method: "delete",
  path: "/users/{principalId}",
  operationId: "deleteQuillsUser",
  summary: "Remove a customer",
  description:
    "Removes the customer's or lead's principal and keeps the profile for a later sign-in. Clears the profile's external ID and widget identity key first, so a later identify can't resolve to it. A person who still authors posts, comments or conversations can't be removed (409), and nothing changes. Requires the `delete` permission. Records a `user.deleted` event.",
  action: "delete",
  params: principalParams,
  response: z.object({
    principalId: z.string().openapi({
      description: "Principal ID of the removed person.",
      example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
    }),
  }),
  responseDescription: "The removed customer",
  errors: {
    ...notFound,
    409: "The person still authors posts, comments or conversations",
  },
  event: ({ params }) => ({
    type: "user.deleted",
    entityType: "principal",
    entityId: params.principalId,
  }),
  handler: async ({ db, params }) => {
    const current = await loadCustomer(db, params.principalId, true);
    // Widget identity keys are released so a later identify cannot resolve this person.
    if (current.userId) {
      await db
        .update(user)
        .set({
          externalId: null,
          metadata: sql`(coalesce(nullif(${user.metadata}, ''), '{}')::jsonb - '_externalUserId')::text`,
        })
        .where(eq(user.id, current.userId));
    }
    try {
      await db.transaction((savepoint) =>
        savepoint.delete(principal).where(eq(principal.id, params.principalId)),
      );
    } catch (error) {
      const code =
        (error as { code?: string; cause?: { code?: string } }).cause?.code ??
        (error as { code?: string }).code;
      // ponytail: authored content blocks removal; Quackback re-attributes it to a deleted-user placeholder.
      // PostgreSQL 18 reports an ON DELETE RESTRICT violation as 23001; older versions as 23503.
      if (code === "23503" || code === "23001")
        throw new HTTPException(409, {
          message: "The person still authors content",
        });
      throw error;
    }
    return { principalId: params.principalId };
  },
});

const listDuplicates = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/duplicates",
  operationId: "listQuillsUserDuplicates",
  summary: "List possible duplicates of a customer",
  description:
    "Lists other customers and leads that share this person's name, or whose account or contact email equals this person's account or contact email, case-insensitive. Earliest added first. Requires the `read` permission.",
  action: "read",
  params: principalParams,
  response: z.object({
    items: z.array(person).openapi({
      description: "Possible duplicates, earliest added first. Up to 20.",
    }),
  }),
  responseDescription: "Up to 20 possible duplicates",
  errors: notFound,
  handler: async ({ db, params }) => {
    const current = await loadCustomer(db, params.principalId);
    const currentName = (current.name ?? current.displayName ?? "")
      .trim()
      .toLowerCase();
    const addresses = [current.email, current.contactEmail]
      .filter((value): value is string => Boolean(value))
      .map((value) => value.toLowerCase());
    if (!currentName && addresses.length === 0) {
      return { items: [] };
    }
    const rows = await db
      .select(personColumns)
      .from(principal)
      .innerJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          isCustomer,
          ne(principal.id, params.principalId),
          or(
            currentName ? sql`lower(${user.name}) = ${currentName}` : undefined,
            addresses.length
              ? or(
                  inArray(sql`lower(${user.email})`, addresses),
                  inArray(sql`lower(${principal.contactEmail})`, addresses),
                )
              : undefined,
          ),
        ),
      )
      .orderBy(asc(principal.createdAt))
      .limit(20);
    return { items: rows.map(toPerson) };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listUsers)
  .openapi(...findByEmail)
  .openapi(...findByExternalId)
  .openapi(...createUser)
  .openapi(...identifyUser)
  .openapi(...getUser)
  .openapi(...updateUser)
  .openapi(...deleteUser)
  .openapi(...listDuplicates);
