import { apiRouter, z } from "../../../../openapi";
import { defineQuillsRoute } from "../../../framework/define-route";
import { settings } from "../../../../database/quills/schema/auth";
import {
  savedScript,
  scriptCollector,
  verifiedHelpCenter,
} from "../../../settings/help-center-script";
import { openHelpCenter } from "./visibility";

const script = defineQuillsRoute({
  method: "get",
  audience: "public",
  action: "read",
  path: "/hc/script",
  operationId: "getQuillsPublicHelpCenterScript",
  summary: "Read the verified Help Center host's sandboxed script",
  description:
    "Returns a public script only on its matching verified Help Center domain, over an anonymous request without credentials or tracking opt-outs, while the portal and Help Center are publicly readable. The script is bound to the verification under which it was saved. Never run this as application code.",
  cacheControl: "no-store",
  response: z.object({
    script: z
      .object({
        domain: z.string().openapi({
          description: "The only authorized HTTPS hostname for this script.",
          example: "help.acme.org",
        }),
        code: z.string().openapi({
          description:
            "UTF-8 JavaScript to run only inside the restricted, opaque sandbox.",
          example: "document.title='Ready'",
        }),
        collector: z.string().nullable().openapi({
          description:
            "HTTPS analytics origin for connect-src, or null to block fetches. The sandboxed frame can still navigate itself.",
          example: null,
        }),
      })
      .nullable()
      .openapi({
        description: "Empty when this request cannot run the script.",
      }),
  }),
  responseDescription: "Restricted Help Center script or null",
  errors: { 404: "The Help Center is unavailable to an anonymous visitor" },
  handler: async ({ db, caller, request }) => {
    await openHelpCenter(db, caller, "portal", undefined, { anonymous: true });
    if (!request.anonymousHost || request.doNotTrack) return { script: null };
    const binding = await verifiedHelpCenter(db);
    if (!binding || binding.domain !== request.anonymousHost)
      return { script: null };
    const [row] = await db
      .select({ metadata: settings.metadata })
      .from(settings)
      .limit(1);
    const source = savedScript(row?.metadata ?? null);
    if (
      !source ||
      source.domain !== binding.domain ||
      source.verifiedAt !== binding.verifiedAt ||
      source.claim !== binding.claim
    )
      return { script: null };
    return {
      script: {
        code: source.code,
        domain: source.domain,
        collector: scriptCollector(),
      },
    };
  },
});
export default apiRouter().openapi(...script);
