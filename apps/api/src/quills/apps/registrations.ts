import { desc, eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { createId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  pagingNumber,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { apps } from "../../database/quills/schema/apps";
import { appCapabilities, appKeyScope } from "../framework/app";
import {
  deleteAppKey,
  mintAppKey,
  setAppKeyScope,
} from "../framework/app-keys";
import { defineQuillsRoute } from "../framework/define-route";

// Teammate routes that register a sidebar app and bind it to a new API key (RFC 0001, D13 and D14).

const scopesDescription =
  "The capabilities the app holds. `read:feedback`: list boards, search and suggest posts, and list linked posts. `write:feedback`: create posts and link or unlink external items.";
const app = z.object({
  id: z.string().openapi({
    description: "The app ID.",
    example: "app_01m8rxfrbhfzr9r84wtdjjzmgm",
  }),
  name: z.string().openapi({
    description: "The app's display name.",
    example: "Zendesk sidebar",
  }),
  grantedScopes: z.array(z.string()).openapi({
    description: scopesDescription,
    example: ["read:feedback", "write:feedback"],
  }),
  status: z.string().openapi({
    description:
      "`active`: the app's key can call the app routes. `disabled`: the app's key is refused on them.",
    example: "active",
  }),
  apiKeyId: z.string().nullable().openapi({
    description:
      "The ID of the API key bound to the app. Null for an imported app, which cannot call the app routes.",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the app was registered.",
    example: "2026-11-30T14:05:00.000Z",
  }),
  updatedAt: responseTimestamp.openapi({
    description: "When the app was last changed.",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const columns = {
  id: apps.id,
  name: apps.name,
  grantedScopes: apps.grantedScopes,
  status: apps.status,
  apiKeyId: apps.apiKeyId,
  createdAt: apps.createdAt,
  updatedAt: apps.updatedAt,
};
const name = z.string().trim().min(1).max(100);
const scopes = z
  .array(z.enum(appCapabilities))
  .min(1)
  .max(appCapabilities.length)
  .transform((value) => [...new Set(value)]);
const notFound = () => new HTTPException(404, { message: "App not found" });

const listApps = defineQuillsRoute({
  method: "get",
  path: "/app-registrations",
  operationId: "listQuillsAppRegistrations",
  summary: "List the workspace's sidebar apps",
  description:
    "Lists the workspace's sidebar apps, newest first, one page at a time; pass `nextOffset` as `offset` for the next page. An app with no `apiKeyId` was imported and cannot call the app routes. Key secrets are never returned. Requires the `manage_settings` permission.",
  action: "manage_settings",
  query: z.object({
    offset: pagingNumber(0, 1000000, 0).openapi({
      description: "How many apps to skip. Default 0.",
      example: 0,
    }),
    limit: pagingNumber(1, 100, 50).openapi({
      description: "The maximum number of apps to return. Default 50.",
      example: 50,
    }),
  }),
  response: z.object({
    items: z.array(app).openapi({ description: "The apps, newest first." }),
    nextOffset: z.number().nullable().openapi({
      description: "The `offset` of the next page. Null on the last page.",
      example: null,
    }),
  }),
  responseDescription: "One page of apps",
  handler: async ({ db, query }) => {
    const rows = await db
      .select(columns)
      .from(apps)
      .orderBy(desc(apps.createdAt), desc(apps.id))
      .offset(query.offset)
      .limit(query.limit + 1);
    return {
      items: rows.slice(0, query.limit),
      nextOffset: rows.length > query.limit ? query.offset + query.limit : null,
    };
  },
});

const createApp = defineQuillsRoute({
  method: "post",
  path: "/app-registrations",
  operationId: "createQuillsAppRegistration",
  summary: "Register a sidebar app and create its API key",
  description:
    "Needs a user session, as API key management does. Creates an API key for the caller with workspace:read and the actions that the scopes need (`read` for `read:feedback`; `create` and `update` for `write:feedback`), and binds it to the new app. The caller must hold those actions. `secret` is the key: it is shown only in this response. In this workspace's support and feedback API the key works only on the app routes; it keeps workspace:read on the other platform routes, and its scope in the caller's other workspaces. If saving the app fails, the new key is deleted. Records an `app.registered` event. Requires the `manage_settings` and `read` permissions.",
  action: "manage_settings",
  // A key must not mint a key that outlives it.
  sessionOnly: true,
  // Registration also needs quills:read; the scopes' actions are checked against the caller's own.
  alsoRequires: ["read"],
  callerActions: true,
  body: z.object({
    name: name.openapi({
      description:
        "The app's display name. Its API key is named `App <name>`, cut to 32 characters.",
      example: "Zendesk sidebar",
    }),
    grantedScopes: scopes.openapi({
      description: `${scopesDescription} Duplicates are ignored.`,
      example: ["read:feedback", "write:feedback"],
    }),
  }),
  response: app.extend({
    secret: z.string().openapi({
      description:
        "The API key secret. It is shown only in this response; store it now. The app sends it as its API key.",
    }),
  }),
  responseDescription: "The app and its API key, shown once",
  allowKeys: ["secret"],
  event: (_input, result) => ({
    type: "app.registered",
    entityType: "app",
    entityId: result.id,
    payload: {
      apiKeyId: result.apiKeyId ?? "",
      grantedScopes: result.grantedScopes.join(","),
    },
  }),
  prepare: async ({ actor, actions, body }) => ({
    userId: actor.userId,
    name: body.name,
    permissions: appKeyScope(actions, body.grantedScopes),
  }),
  // The key and the app row are in two stores: mint first, bind in the handler, and delete
  // the key when the binding does not commit. The secret leaves only with a committed app.
  call: (prepared) => mintAppKey(prepared),
  revert: (key) => deleteAppKey(key.id),
  handler: async ({ db, body, called: key }) => {
    const [row] = await db
      .insert(apps)
      .values({
        id: createId("app"),
        name: body.name,
        apiKeyId: key.id,
        grantedScopes: body.grantedScopes,
      })
      .returning(columns);
    return { ...row!, secret: key.secret };
  },
});

const updateApp = defineQuillsRoute({
  method: "patch",
  path: "/app-registrations/{appId}",
  operationId: "updateQuillsAppRegistration",
  summary: "Rename, rescope, disable or enable a sidebar app",
  description:
    "Needs a user session. A disabled app's key is refused at once on the app routes and stays refused on this workspace's other support and feedback routes. The key itself stays enabled: delete it in the API key settings to revoke it everywhere. New scopes also set the key's scope; the caller must hold their actions. Fields left out keep their value. Records an `app.updated` event that names the changed fields. Requires the `manage_settings` permission.",
  action: "manage_settings",
  // It changes an API key's scope.
  sessionOnly: true,
  callerActions: true,
  params: z.object({
    appId: flexibleToTypeIdSchema("app").openapi({
      description: "The app ID.",
      example: "app_01m8rxfrbhfzr9r84wtdjjzmgm",
    }),
  }),
  body: z
    .object({
      name: name.optional().openapi({
        description: "The app's new display name. The API key keeps its name.",
        example: "Zendesk sidebar",
      }),
      grantedScopes: scopes.optional().openapi({
        description: `${scopesDescription} Replaces the current scopes and the key's scope.`,
        example: ["read:feedback"],
      }),
      status: z.enum(["active", "disabled"]).optional().openapi({
        description:
          "`disabled` refuses the app's key on the app routes; `active` allows it again.",
        example: "disabled",
      }),
    })
    .refine((value) => Object.values(value).some((v) => v !== undefined), {
      message: "Provide at least one field",
    }),
  response: app,
  responseDescription: "The updated app",
  errors: { 404: "No app with this ID exists in this workspace" },
  event: ({ params, body }) => ({
    type: "app.updated",
    entityType: "app",
    entityId: params.appId,
    payload: {
      fields: Object.entries(body)
        .filter(([, value]) => value !== undefined)
        .map(([key]) => key)
        .join(","),
    },
  }),
  prepare: async ({ db, params, body, actions }) => {
    const [row] = await db
      .select({ apiKeyId: apps.apiKeyId })
      .from(apps)
      .where(eq(apps.id, params.appId));
    if (!row) throw notFound();
    if (!body.grantedScopes || !row.apiKeyId) return null;
    return {
      apiKeyId: row.apiKeyId,
      permissions: appKeyScope(actions, body.grantedScopes),
    };
  },
  // Set the key's scope before the app row. An app route of this workspace needs both, so a
  // failure between the two steps leaves the narrower of the old and new scopes in force here.
  call: async (scope) => {
    if (scope) await setAppKeyScope(scope.apiKeyId, scope.permissions);
  },
  handler: async ({ db, params, body }) => {
    const [row] = await db
      .update(apps)
      .set({
        name: body.name,
        grantedScopes: body.grantedScopes,
        status: body.status,
        updatedAt: new Date(),
      })
      .where(eq(apps.id, params.appId))
      .returning(columns);
    if (!row) throw notFound();
    return row;
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listApps)
  .openapi(...createApp)
  .openapi(...updateApp);
