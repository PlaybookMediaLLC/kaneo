import { and, asc, eq, ilike, inArray, isNotNull, or, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { escapeLikePattern } from "../../search/like-pattern";
import { principal, user } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { workspaceMembers } from "../framework/platform-reads";
import { isCustomer } from "./customer";

// Teammates are Quills actors of current Kaneo members. Kaneo owns the roster and
// roles; these routes only read them. Removed members keep their actor for history.

const teammate = z.object({
  id: z.string().openapi({
    description:
      "Principal ID of the teammate: their actor in the support desk, used for assignment and mentions.",
    example: "principal_01m8rz9gcafztr3vbfyq5qhtzq",
  }),
  userId: z.string().openapi({
    description: "ID of the teammate's user account.",
    example: "vpptt8t3d7ft91y45poatb3p",
  }),
  name: z.string().nullable().openapi({
    description: "Display name of the teammate. Null when unset.",
    example: "Priya Raman",
  }),
  avatarUrl: z.string().nullable().openapi({
    description: "URL of the teammate's avatar image. Null when unset.",
    example: "https://example.com/avatars/priya.png",
  }),
  role: z.string().openapi({
    description:
      "Workspace role of the member: a built-in role (`owner`, `admin`, `member`, `collaborator`, `viewer`) or a custom role's name.",
    example: "member",
  }),
  createdAt: responseTimestamp.openapi({
    description: "Time the teammate's principal was created, in ISO 8601 UTC.",
    example: "2026-01-08T11:15:00.000Z",
  }),
});
const teammateFields = {
  id: principal.id,
  userId: principal.kaneoUserId,
  name: principal.displayName,
  avatarUrl: principal.avatarUrl,
  createdAt: principal.createdAt,
};
const roster = ({ workspaceId }: { workspaceId: string }) =>
  workspaceMembers(workspaceId);
type Roster = Awaited<ReturnType<typeof roster>>;
const current = (members: Roster) =>
  and(
    isNotNull(principal.kaneoUserId),
    // A workspace with no members cannot be reached here; `inArray` needs one value.
    inArray(principal.kaneoUserId, members.map((m) => m.userId).concat("")),
  );
const withRole = (members: Roster) => {
  const roles = new Map(members.map((m) => [m.userId, m.role]));
  return <T extends { userId: string | null }>(row: T) => ({
    ...row,
    userId: row.userId!,
    role: roles.get(row.userId!)!,
  });
};

const listPrincipals = defineQuillsRoute({
  method: "get",
  path: "/principals",
  operationId: "listQuillsPrincipals",
  summary: "List teammates",
  description:
    "Lists the support-desk principals of current workspace members, with their workspace role, sorted by display name. Former members are left out, and customers are never listed. The roster is read-only here: manage it in the workspace member settings. Offset paging. Requires the `read` permission.",
  action: "read",
  query: z.object({
    search: z.string().trim().max(200).optional().openapi({
      description:
        "Text to look for, case-insensitive, anywhere in the display name. Up to 200 characters.",
      example: "priya",
    }),
    offset: z.coerce.number().int().min(0).max(100000).default(0).openapi({
      description:
        "Number of teammates to skip, from 0 to 100,000. Pass the previous page's `nextOffset`. Defaults to 0.",
      example: 0,
    }),
    limit: z.coerce.number().int().min(1).max(100).default(100).openapi({
      description:
        "Maximum number of teammates to return, from 1 to 100. Defaults to 100.",
      example: 100,
    }),
  }),
  load: roster,
  response: z.object({
    items: z.array(teammate).openapi({
      description: "The teammates on this page, by display name.",
    }),
    nextOffset: z.number().nullable().openapi({
      description:
        "Offset of the next page. Null when this page is the last one.",
      example: null,
    }),
  }),
  responseDescription: "One page of teammates",
  handler: async ({ db, query, loaded }) => {
    const rows = await db
      .select(teammateFields)
      .from(principal)
      .where(
        and(
          current(loaded),
          query.search
            ? ilike(
                principal.displayName,
                `%${escapeLikePattern(query.search)}%`,
              )
            : undefined,
        ),
      )
      .orderBy(asc(principal.displayName), asc(principal.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit).map(withRole(loaded)),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const getPrincipal = defineQuillsRoute({
  method: "get",
  path: "/principals/{principalId}",
  operationId: "getQuillsPrincipal",
  summary: "Get a teammate",
  description:
    "Returns one teammate with their workspace role. Only current workspace members are found. Requires the `read` permission.",
  action: "read",
  params: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description:
        "Principal ID of the teammate. Accepts the TypeID or its UUID.",
      example: "principal_01m8rz9gcafztr3vbfyq5qhtzq",
    }),
  }),
  load: roster,
  response: teammate,
  responseDescription: "The teammate",
  errors: {
    404: "Teammate not found: the principal isn't a current member of this workspace",
  },
  handler: async ({ db, params, loaded }) => {
    const [row] = await db
      .select(teammateFields)
      .from(principal)
      .where(and(eq(principal.id, params.principalId), current(loaded)))
      .limit(1);
    if (!row) throw new HTTPException(404, { message: "Teammate not found" });
    return withRole(loaded)(row);
  },
});

const suggestMentions = defineQuillsRoute({
  method: "get",
  path: "/mentions/suggest",
  operationId: "listQuillsMentionSuggestions",
  summary: "Suggest people to @-mention",
  description:
    "Returns up to 10 people whose name starts with `q`, case-insensitive, sorted by name. The name is the display name, else the profile name. Email is never searched or returned. `scope=all` covers current teammates and identified customers (not leads, test customers or former members); `scope=team` covers teammates only. Requires the `read` permission.",
  action: "read",
  query: z.object({
    q: z.string().trim().max(100).default("").openapi({
      description:
        "Start of the name to match, case-insensitive, up to 100 characters. Empty (the default) matches everyone.",
      example: "pri",
    }),
    scope: z.enum(["all", "team"]).default("all").openapi({
      description:
        "Who to suggest. `all`: teammates and identified customers; `team`: teammates only. Defaults to `all`.",
      example: "team",
    }),
  }),
  load: roster,
  response: z.object({
    items: z
      .array(
        z.object({
          principalId: z.string().openapi({
            description: "Principal ID of the person.",
            example: "principal_01m8rz9gcafztr3vbfyq5qhtzq",
          }),
          displayName: z.string().nullable().openapi({
            description:
              "Name of the person: the display name, else the profile name. Null when neither is set.",
            example: "Priya Raman",
          }),
          avatarUrl: z.string().nullable().openapi({
            description: "URL of the person's avatar image. Null when unset.",
            example: "https://example.com/avatars/priya.png",
          }),
          teammate: z.boolean().openapi({
            description:
              "Whether the person is a teammate. False for a customer.",
            example: true,
          }),
        }),
      )
      .openapi({ description: "Matching people, by name. Up to 10." }),
  }),
  responseDescription: "Up to 10 people",
  handler: async ({ db, query, loaded }) => {
    const name = sql`coalesce(${principal.displayName}, ${user.name})`;
    const rows = await db
      .select({
        principalId: principal.id,
        displayName: name,
        avatarUrl: principal.avatarUrl,
        teammate: sql<boolean>`${principal.kaneoUserId} is not null`,
      })
      .from(principal)
      .leftJoin(user, eq(user.id, principal.userId))
      .where(
        and(
          query.scope === "team"
            ? current(loaded)
            : or(current(loaded), and(isCustomer, eq(principal.type, "user"))),
          query.q
            ? sql`lower(${name}) like ${`${query.q.toLowerCase().replace(/[\\%_]/g, "\\$&")}%`}`
            : undefined,
        ),
      )
      .orderBy(sql`lower(${name})`, asc(principal.id))
      .limit(10);
    return {
      items: rows.map((row) => ({
        ...row,
        displayName: row.displayName as string | null,
      })),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listPrincipals)
  .openapi(...getPrincipal)
  .openapi(...suggestMentions);
