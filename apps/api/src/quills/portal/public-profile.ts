import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
} from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal, user as customer } from "../../database/quills/schema/auth";
import { boards } from "../../database/quills/schema/boards";
import { companies } from "../../database/quills/schema/companies";
import { postComments, posts } from "../../database/quills/schema/posts";
import { segments, userSegments } from "../../database/quills/schema/segments";
import { postStatuses } from "../../database/quills/schema/statuses";
import { visitorDevices } from "../../database/quills/schema/visitor-analytics";
import { defineQuillsRoute } from "../framework/define-route";
import { seesRevenue } from "../feedback/schemas";
import { realEmail } from "../directory/customer";
import {
  commentVisible,
  httpUrl,
  postVisible,
  viewerFor,
  visibleBoards,
} from "./feedback/viewer";

// A person's public portal profile and the team-only context strip next to it. The public
// profile is a leak path: it holds public fields only, and only activity the caller can see.

const ACTIVITY_LIMIT = 100;
const params = z.object({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description: "The person's principal ID",
    example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
  }),
});
const notFound = () => new HTTPException(404, { message: "Profile not found" });

/**
 * A person a profile may show: a human with a portal role and a live account, not a test customer.
 * A deleted Kaneo account keeps its principal ("Deleted user") with neither a customer identity
 * nor a Kaneo account, so it has no profile.
 */
const profileOwner = and(
  eq(principal.type, "user"),
  inArray(principal.role, ["user", "member", "admin"]),
  isNull(principal.testOwnerPrincipalId),
  or(isNotNull(principal.userId), isNotNull(principal.kaneoUserId)),
);

const activityItem = z.object({
  postId: z.string().openapi({
    description: "The post ID",
    example: "post_01m8rxfrbhfzr9r837k90wcggm",
  }),
  title: z.string().openapi({
    description: "The post title",
    example: "Export boards to CSV",
  }),
  boardSlug: z.string().openapi({
    description: "The slug of the post's board",
    example: "feature-requests",
  }),
  statusName: z.string().nullable().openapi({
    description: "The post's status name. Null when the post has none.",
    example: "Planned",
  }),
  statusColor: z.string().nullable().openapi({
    description: "The post's status color. Null when the post has none.",
    example: "#3b82f6",
  }),
  occurredAt: responseTimestamp.openapi({
    description:
      "For a post, when it was created; for a comment entry, when the person last commented on the post",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const activityColumns = {
  postId: posts.id,
  title: posts.title,
  boardSlug: boards.slug,
  statusName: postStatuses.name,
  statusColor: postStatuses.color,
};

const publicProfile = defineQuillsRoute({
  audience: "portal",
  signIn: false,
  method: "get",
  path: "/portal/profiles/{principalId}",
  operationId: "getQuillsPublicUserProfile",
  summary: "Get a person's public portal profile",
  description:
    "Returns a person's display name, avatar, join date and the posts and comments that the caller can see, newest first, at most 100 of each. Never returns an email, a company or votes. The caller authenticates with their session cookie; the route also works without sign-in and then shows only what an anonymous visitor can see. Answers 404 when the person is unknown, blocked, a test customer or has no activity that the caller can see.",
  action: "read",
  params,
  response: z.object({
    principalId: z.string().openapi({
      description: "The person's principal ID",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
    displayName: z.string().openapi({
      description: "The person's display name. Empty when none is set.",
      example: "Jane Doe",
    }),
    avatarUrl: z.string().nullable().openapi({
      description:
        "The person's avatar, an http or https URL. Null when none is set.",
      example: "https://cdn.example.com/avatars/jane.png",
    }),
    isTeamMember: z.boolean().openapi({
      description: "Whether the person is a teammate",
      example: false,
    }),
    joinedAt: responseTimestamp.openapi({
      description: "When the person first appeared in this workspace",
      example: "2026-03-02T09:30:00.000Z",
    }),
    postCount: z.number().openapi({
      description: "Number of the person's posts that the caller can see",
      example: 3,
    }),
    commentCount: z.number().openapi({
      description:
        "Number of posts the caller can see on which the person has a visible comment",
      example: 7,
    }),
    posts: z.array(activityItem).openapi({
      description: "The person's posts that the caller can see, newest first",
    }),
    comments: z.array(activityItem).openapi({
      description:
        "One entry per post the person commented on, by latest comment first",
    }),
  }),
  responseDescription: "The public profile",
  errors: {
    403: "The private portal denies the caller",
    404: "Unknown, blocked or test person, or no activity the caller can see",
  },
  handler: async ({ db, caller, params }) => {
    const viewer = await viewerFor(db, "portal", caller);
    const [owner] = await db
      .select({
        principalId: principal.id,
        displayName: principal.displayName,
        avatarUrl: principal.avatarUrl,
        teammate: principal.kaneoUserId,
        joinedAt: principal.createdAt,
      })
      .from(principal)
      .where(
        and(
          eq(principal.id, params.principalId),
          profileOwner,
          isNull(principal.blockedAt),
        ),
      )
      .limit(1);
    if (!owner) throw notFound();
    const seen = postVisible(
      viewer,
      (await visibleBoards(db, viewer)).map((board) => board.id),
    );
    const authored = and(eq(posts.principalId, owner.principalId), seen);
    const commented = and(
      eq(postComments.principalId, owner.principalId),
      isNull(postComments.deletedAt),
      commentVisible(viewer),
      seen,
    );
    const [postCount] = await db
      .select({ n: count() })
      .from(posts)
      .where(authored);
    const [commentCount] = await db
      .select({ n: countDistinct(postComments.postId) })
      .from(postComments)
      .innerJoin(posts, eq(posts.id, postComments.postId))
      .where(commented);
    // No activity the caller can see: the answer is the one for an unknown person.
    if (!postCount!.n && !commentCount!.n) throw notFound();
    const latestComment = sql<Date>`max(${postComments.createdAt})`.mapWith(
      postComments.createdAt,
    );
    return {
      principalId: owner.principalId,
      displayName: owner.displayName ?? "",
      avatarUrl: httpUrl(owner.avatarUrl),
      isTeamMember: owner.teammate !== null,
      joinedAt: owner.joinedAt,
      postCount: postCount!.n,
      commentCount: commentCount!.n,
      posts: await db
        .select({ ...activityColumns, occurredAt: posts.createdAt })
        .from(posts)
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
        .where(authored)
        .orderBy(desc(posts.createdAt), desc(posts.id))
        .limit(ACTIVITY_LIMIT),
      comments: await db
        .select({ ...activityColumns, occurredAt: latestComment })
        .from(postComments)
        .innerJoin(posts, eq(posts.id, postComments.postId))
        .innerJoin(boards, eq(boards.id, posts.boardId))
        .leftJoin(postStatuses, eq(postStatuses.id, posts.statusId))
        .where(commented)
        .groupBy(
          posts.id,
          posts.title,
          boards.slug,
          postStatuses.name,
          postStatuses.color,
        )
        .orderBy(desc(latestComment), desc(posts.id))
        .limit(ACTIVITY_LIMIT),
    };
  },
});

const teamContext = defineQuillsRoute({
  method: "get",
  path: "/profiles/{principalId}/team-context",
  operationId: "getQuillsProfileTeamContext",
  summary: "Get the team context of a profile",
  description:
    "Returns the email, company, segments, last device visit and the verified and blocked flags of a person with a profile, for the panel next to their profile. Requires the `read` permission. The email is the customer account's, else the contact email; a teammate's account email is not returned. The company's mrrCents is null without the `view_revenue` permission. Segments are sorted by name, at most 100.",
  action: "read",
  callerActions: true,
  params,
  response: z.object({
    email: z.string().nullable().openapi({
      description:
        "The customer account's email, else the contact email. Null when neither is a real address.",
      example: "jane@example.com",
    }),
    company: z
      .object({
        id: z.string().openapi({
          description: "The company ID",
          example: "company_01m8rxfrbhfzr9r84wtdjjzmgm",
        }),
        name: z.string().openapi({
          description: "The company name",
          example: "Example Corp",
        }),
        plan: z.string().nullable().openapi({
          description: "The company's plan. Null when none is set.",
          example: "Enterprise",
        }),
        mrrCents: z.number().nullable().openapi({
          description:
            "The company's monthly recurring revenue in cents. Null without the view_revenue permission or when none is set.",
          example: 120000,
        }),
      })
      .nullable()
      .openapi({
        description: "The person's company. Null when none is set.",
      }),
    segments: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "The segment ID",
            example: "segment_01m8rxfrbhfzr9r837k90wcggm",
          }),
          name: z.string().openapi({
            description: "The segment name",
            example: "Beta testers",
          }),
          color: z.string().openapi({
            description: "The segment color, as stored",
            example: "#10b981",
          }),
        }),
      )
      .openapi({ description: "The person's segments, by name" }),
    lastSeenAt: nullableResponseTimestamp.openapi({
      description:
        "The latest visit of any of the person's widget or portal devices. Null when none is recorded.",
      example: "2026-11-30T14:05:00.000Z",
    }),
    emailVerified: z.boolean().openapi({
      description: "Whether the customer account's email is verified",
      example: true,
    }),
    blocked: z.boolean().openapi({
      description: "Whether the person is blocked",
      example: false,
    }),
  }),
  responseDescription: "The team context",
  errors: {
    404: "No person with a profile has this principal ID in the workspace",
  },
  handler: async ({ db, params, actions }) => {
    const [row] = await db
      .select({
        email: customer.email,
        contactEmail: principal.contactEmail,
        emailVerified: customer.emailVerified,
        blockedAt: principal.blockedAt,
        companyId: companies.id,
        companyName: companies.name,
        companyPlan: companies.plan,
        companyMrrCents: companies.mrrCents,
        // Kaneo owns sessions, so the last visit is the person's latest widget or portal device.
        lastSeenAt:
          sql<Date | null>`(select max(d.last_seen_at) from ${visitorDevices} d where d.principal_id = ${principal}.id)`.mapWith(
            visitorDevices.lastSeenAt,
          ),
      })
      .from(principal)
      .leftJoin(customer, eq(customer.id, principal.userId))
      .leftJoin(companies, eq(companies.id, principal.companyId))
      .where(and(eq(principal.id, params.principalId), profileOwner))
      .limit(1);
    if (!row) throw notFound();
    return {
      email: realEmail(row.email) ?? realEmail(row.contactEmail),
      company: row.companyId
        ? {
            id: row.companyId,
            name: row.companyName!,
            plan: row.companyPlan,
            // quills:view_revenue (#79).
            mrrCents: seesRevenue(actions) ? row.companyMrrCents : null,
          }
        : null,
      segments: await db
        .select({ id: segments.id, name: segments.name, color: segments.color })
        .from(userSegments)
        .innerJoin(segments, eq(segments.id, userSegments.segmentId))
        .where(
          and(
            eq(userSegments.principalId, params.principalId),
            isNull(segments.deletedAt),
          ),
        )
        .orderBy(asc(segments.name), asc(segments.id))
        // ponytail: the first 100 segments by name; page them if a person can hold more.
        .limit(100),
      lastSeenAt: row.lastSeenAt,
      emailVerified: row.emailVerified === true,
      blocked: row.blockedAt !== null,
    };
  },
});

/** Portal route, mounted under /quills-public by ./index.ts. */
export default apiRouter().openapi(...publicProfile);

/** Teammate route, mounted under /quills by ../index.ts. */
export const profileTeamContext = apiRouter<
  BaseVariables & { workspaceId: string }
>().openapi(...teamContext);
