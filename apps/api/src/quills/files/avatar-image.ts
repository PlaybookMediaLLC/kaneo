import { eq } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z } from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { imageRedirect } from "../framework/files";

const notFound = () =>
  new HTTPException(404, { message: "No uploaded avatar" });

const avatarImage = defineQuillsRoute({
  audience: "public",
  method: "get",
  path: "/avatars/{principalId}",
  operationId: "getQuillsAvatarImage",
  summary: "Open a person's uploaded avatar",
  description:
    "Redirects (302) to a short-lived signed URL of a person's uploaded avatar image. Needs no credential: the principal ID is unguessable and the URL carries a version that changes with the picture. The redirect is privately cached until shortly before the signed URL expires. Avatar URLs in other responses point here unless the storage serves objects from a public base URL.",
  action: "read",
  params: z.object({
    principalId: flexibleToTypeIdSchema("principal").openapi({
      description: "The ID of the person (principal) whose avatar to open",
      example: "principal_01m8rxfrbhfzr9r84aes8ej5z4",
    }),
  }),
  query: z.object({
    v: z.string().max(64).optional().openapi({
      description:
        "The avatar version from the avatar URL, derived from the stored picture. It is not checked; it only makes the URL change when the picture changes, so caches never serve an old picture.",
      example: "3f9a1c2b7d4e",
    }),
  }),
  response: z.object({
    key: z.string().openapi({
      description:
        "The avatar's object key. Never sent: the route answers with the redirect.",
    }),
  }),
  responseDescription: "Redirect to the avatar image",
  errors: {
    404: "The person has no uploaded avatar, or file storage cannot produce a URL for it",
  },
  handler: async ({ db, params }) => {
    const [row] = await db
      .select({ key: principal.avatarKey })
      .from(principal)
      .where(
        eq(
          principal.id,
          params.principalId as typeof principal.$inferSelect.id,
        ),
      )
      .limit(1);
    if (!row?.key) throw notFound();
    return { key: row.key };
  },
  location: async ({ key }) => {
    const target = await imageRedirect(key);
    if (!target) throw notFound();
    return target;
  },
});

export default apiRouter().openapi(...avatarImage);
