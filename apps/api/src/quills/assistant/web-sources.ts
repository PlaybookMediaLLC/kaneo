import { desc, eq, sql } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  responseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { assistantWebSources } from "../../database/quills/schema/assistant-web-sources";
import { defineQuillsRoute } from "../framework/define-route";

// Web sources: public pages the assistant grounds answers on. The route stores the URL; a worker
// fetches the page through Kaneo's public-destination guard after commit
// (assistant_web_source.added) and stores its text.

/** The web sources of one workspace, at most; a crawl (engine/web-source.ts) keeps to it too. */
export const MAX_SOURCES = 100;

const params = z.object({
  webSourceId: flexibleToTypeIdSchema("assistant_web_source").openapi({
    description: "The web source's ID (TypeID or UUID)",
    example: "assistant_web_source_01m8rxfrbhfzr9r837k90wcggm",
  }),
});
const sourceSchema = z.object({
  id: z.string().openapi({
    description: "The web source's ID",
    example: "assistant_web_source_01m8rxfrbhfzr9r837k90wcggm",
  }),
  url: z.string().openapi({
    description: "The page's http(s) URL, without its fragment",
    example: "https://docs.example.com/billing/refunds",
  }),
  title: z.string().openapi({
    description:
      "The page's HTML title after a successful fetch; the URL's hostname until then",
    example: "Refunds | Example Docs",
  }),
  enabled: z.boolean().openapi({
    description: "Whether the assistant searches the page's text",
    example: true,
  }),
  /** pending until the worker fetched the page; failed when it could not. */
  status: z.enum(["pending", "ready", "failed"]).openapi({
    description:
      "Fetch state. pending: not fetched yet. ready: text is stored. failed: the fetch was attempted and no text is stored.",
    example: "ready",
  }),
  characters: z.number().openapi({
    description:
      "Length of the stored page text, in characters. 0 until a fetch succeeds.",
    example: 5120,
  }),
  fetchedAt: responseTimestamp.openapi({
    description:
      "When the page was last fetched. Equal to createdAt until the first fetch attempt; a failed refresh leaves it unchanged.",
    example: "2026-11-30T14:06:12.000Z",
  }),
  createdAt: responseTimestamp.openapi({
    description: "When the source was added",
    example: "2026-11-30T14:05:00.000Z",
  }),
});
const columns = {
  id: assistantWebSources.id,
  url: assistantWebSources.url,
  title: assistantWebSources.title,
  enabled: assistantWebSources.enabled,
  status: sql<
    "pending" | "ready" | "failed"
  >`CASE WHEN ${assistantWebSources.content} <> '' THEN 'ready' WHEN ${assistantWebSources.fetchedAt} > ${assistantWebSources.createdAt} THEN 'failed' ELSE 'pending' END`,
  characters: sql<number>`char_length(${assistantWebSources.content})::int`,
  fetchedAt: assistantWebSources.fetchedAt,
  createdAt: assistantWebSources.createdAt,
};
const notFound = () =>
  new HTTPException(404, { message: "Web source not found" });

/** An http(s) URL without credentials. The worker checks the address it resolves to. */
const pageUrl = z
  .string()
  .trim()
  .max(2000)
  .url()
  .refine((value) => {
    // Zod runs this check even after .max() or .url() failed, so a bad value must not throw.
    if (!URL.canParse(value)) return false;
    const url = new URL(value);
    return (
      ["http:", "https:"].includes(url.protocol) &&
      !url.username &&
      !url.password
    );
  }, "Enter an http or https URL without credentials")
  .transform((value) => {
    const url = new URL(value);
    url.hash = "";
    return url.href;
  })
  .openapi({
    description:
      "Public http or https page URL without credentials. The fragment is dropped.",
    example: "https://docs.example.com/billing/refunds",
  });

const listSources = defineQuillsRoute({
  method: "get",
  path: "/assistant/web-sources",
  operationId: "listQuillsWebSources",
  summary: "List the assistant web sources",
  description: `Lists the public web pages that the assistant grounds answers on, newest first, up to ${MAX_SOURCES}. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  response: z.object({
    items: z
      .array(sourceSchema)
      .openapi({ description: "The web sources, newest first" }),
  }),
  responseDescription: "The web sources, newest first",
  handler: async ({ db }) => ({
    items: await db
      .select(columns)
      .from(assistantWebSources)
      .orderBy(desc(assistantWebSources.createdAt))
      .limit(MAX_SOURCES),
  }),
});

const addSource = defineQuillsRoute({
  method: "post",
  path: "/assistant/web-sources",
  operationId: "addQuillsWebSource",
  summary: "Add a public web page as an assistant source",
  description: `Adds a public web page as an assistant source and returns it as pending. Records an \`assistant_web_source.added\` event; a worker then fetches the page after commit. A page that resolves to a private address, needs sign-in or is not text fails. A workspace has at most ${MAX_SOURCES} web sources. Requires the \`manage_settings\` permission.`,
  action: "manage_settings",
  body: z.object({
    url: pageUrl,
    crawl: z.boolean().default(false).openapi({
      description:
        "Also add the page's links under its own folder as sources (one level, at most 20, within the workspace limit). Default: false.",
      example: false,
    }),
  }),
  response: sourceSchema,
  responseDescription: "The new source",
  errors: {
    409: `This URL is already a web source, or the workspace already has ${MAX_SOURCES} web sources`,
  },
  event: ({ body }, source) => ({
    type: "assistant_web_source.added",
    entityType: "assistant_web_source",
    entityId: source.id,
    payload: { crawl: String(body.crawl) },
  }),
  handler: async ({ db, actor, body }) => {
    if ((await db.$count(assistantWebSources)) >= MAX_SOURCES)
      throw new HTTPException(409, {
        message: `A workspace has at most ${MAX_SOURCES} web sources`,
      });
    const now = new Date();
    const [row] = await db
      .insert(assistantWebSources)
      .values({
        url: body.url,
        title: new URL(body.url).hostname,
        content: "",
        fetchedAt: now,
        createdAt: now,
        createdById: actor.principalId,
      })
      .onConflictDoNothing()
      .returning(columns);
    if (!row)
      throw new HTTPException(409, {
        message: "This URL is already a source",
      });
    return row;
  },
});

const setEnabled = defineQuillsRoute({
  method: "patch",
  path: "/assistant/web-sources/{webSourceId}",
  operationId: "setQuillsWebSourceEnabled",
  summary: "Turn an assistant web source on or off",
  description:
    "Turns the source on or off; a disabled source keeps its text but is not searched. Records an `assistant_web_source.updated` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  body: z.object({
    enabled: z.boolean().openapi({
      description: "true: the assistant searches the page. false: it does not.",
      example: false,
    }),
  }),
  response: sourceSchema,
  responseDescription: "The updated source",
  errors: { 404: "No web source with this ID in the workspace" },
  event: ({ params, body }) => ({
    type: "assistant_web_source.updated",
    entityType: "assistant_web_source",
    entityId: params.webSourceId,
    payload: { enabled: String(body.enabled) },
  }),
  handler: async ({ db, params, body }) => {
    const [row] = await db
      .update(assistantWebSources)
      .set({ enabled: body.enabled, updatedAt: new Date() })
      .where(eq(assistantWebSources.id, params.webSourceId))
      .returning(columns);
    if (!row) throw notFound();
    return row;
  },
});

const refreshSource = defineQuillsRoute({
  method: "post",
  path: "/assistant/web-sources/{webSourceId}/refresh",
  operationId: "refreshQuillsWebSource",
  summary: "Fetch an assistant web source again",
  description:
    "Queues a new fetch of the page and returns the source as it is now. Records an `assistant_web_source.updated` event; a worker fetches the page again after commit. A failed fetch keeps the text from the last successful one. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: sourceSchema,
  responseDescription: "The source, before the new fetch",
  errors: { 404: "No web source with this ID in the workspace" },
  event: ({ params }) => ({
    type: "assistant_web_source.updated",
    entityType: "assistant_web_source",
    entityId: params.webSourceId,
    payload: { refresh: "true" },
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .select(columns)
      .from(assistantWebSources)
      .where(eq(assistantWebSources.id, params.webSourceId));
    if (!row) throw notFound();
    return row;
  },
});

const deleteSource = defineQuillsRoute({
  method: "delete",
  path: "/assistant/web-sources/{webSourceId}",
  operationId: "deleteQuillsWebSource",
  summary: "Delete an assistant web source",
  description:
    "Deletes the source and its stored text. Records an `assistant_web_source.deleted` event. Requires the `manage_settings` permission.",
  action: "manage_settings",
  params,
  response: z.object({
    id: z.string().openapi({
      description: "The deleted source's ID",
      example: "assistant_web_source_01m8rxfrbhfzr9r837k90wcggm",
    }),
  }),
  responseDescription: "The deleted source's ID",
  errors: { 404: "No web source with this ID in the workspace" },
  event: ({ params }) => ({
    type: "assistant_web_source.deleted",
    entityType: "assistant_web_source",
    entityId: params.webSourceId,
  }),
  handler: async ({ db, params }) => {
    const [row] = await db
      .delete(assistantWebSources)
      .where(eq(assistantWebSources.id, params.webSourceId))
      .returning({ id: assistantWebSources.id });
    if (!row) throw notFound();
    return { id: row.id };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...listSources)
  .openapi(...addSource)
  .openapi(...setEnabled)
  .openapi(...refreshSource)
  .openapi(...deleteSource);
