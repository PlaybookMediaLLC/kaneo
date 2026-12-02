import { apiRouter, z, type BaseVariables } from "../../openapi";
import { defineQuillsRoute } from "../framework/define-route";
import { isQuillsStorageConfigured } from "../framework/files";
import files from "./files";
import settingsKeys from "./settings-keys";
import uploads from "./uploads";

const status = defineQuillsRoute({
  method: "get",
  path: "/storage",
  operationId: "checkQuillsS3Configured",
  summary: "Check whether file storage is configured",
  description:
    "Reports whether the instance can store uploads: always true with local storage, otherwise true when the object storage settings are complete. Upload routes need it. Requires the `read` permission.",
  action: "read",
  response: z.object({
    configured: z.boolean().openapi({
      description: "Whether file storage is configured",
      example: true,
    }),
  }),
  responseDescription: "Storage status",
  handler: async () => ({ configured: isQuillsStorageConfigured() }),
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...status)
  .route("/", uploads)
  .route("/", files)
  .route("/", settingsKeys);
