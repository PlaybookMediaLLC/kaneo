import { adminAuditRequest } from "../admin/audit/admin-audit-request";
import {
  apiRouter,
  type BaseVariables,
  createRoute,
  errorResponse,
  jsonResponse,
  responseTimestamp,
  z,
} from "../openapi";
import { requireUserSession } from "../utils/require-user-session";
import { workspaceAccess } from "../utils/workspace-access-middleware";
import { confirmWorkspaceOwnershipTransfer } from "./ownership-transfer-confirm";
import {
  cancelWorkspaceOwnershipTransfer,
  declineWorkspaceOwnershipTransfer,
  getWorkspaceOwnershipTransfer,
  initiateWorkspaceOwnershipTransfer,
} from "./ownership-transfer-service";
import { workspaceIdParam } from "./schema";

const transferPartySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
});

const ownershipTransferSchema = z
  .object({
    id: z.string(),
    workspaceId: z.string(),
    fromUserId: z.string().nullable(),
    toUserId: z.string().nullable(),
    fromUser: transferPartySchema.nullable(),
    toUser: transferPartySchema.nullable(),
    status: z.enum(["pending", "accepted", "declined", "canceled", "expired"]),
    revokeOldOwnerTokens: z.boolean(),
    expiresAt: responseTimestamp,
    createdAt: responseTimestamp,
    resolvedAt: responseTimestamp.nullable(),
  })
  .openapi("WorkspaceOwnershipTransfer");

const sanitizedApiKeySchema = z
  .object({
    id: z.string(),
    name: z.string().nullable(),
    start: z.string().nullable(),
    createdAt: responseTimestamp,
    lastRequest: responseTimestamp.nullable(),
    expiresAt: responseTimestamp.nullable(),
  })
  .openapi("OwnershipTransferApiKey");

const transferIdParam = workspaceIdParam.extend({
  transferId: z.string().trim().min(1).max(128),
});

const getTransferRoute = createRoute({
  method: "get",
  operationId: "getWorkspaceOwnershipTransfer",
  path: "/{workspaceId}/ownership-transfer",
  tags: ["Workspaces"],
  summary: "Get active workspace ownership transfer",
  description:
    "Returns the active pending ownership transfer only to the initiating owner or nominated recipient. Returns the initiating owner's sanitized active API keys strictly to the initiating owner.",
  middleware: [
    requireUserSession,
    workspaceAccess.fromParam("workspaceId"),
  ] as const,
  request: { params: workspaceIdParam },
  responses: {
    200: jsonResponse(
      "Pending ownership transfer state",
      z.object({
        transfer: ownershipTransferSchema.nullable(),
        activeApiKeys: z.array(sanitizedApiKeySchema).optional(),
        confirmUrl: z.string().optional(),
      }),
    ),
    403: errorResponse(
      "User session required, workspace archived, or caller is not a workspace member",
    ),
    404: errorResponse("Workspace not found"),
  },
});

const initiateTransferRoute = createRoute({
  method: "post",
  operationId: "initiateWorkspaceOwnershipTransfer",
  path: "/{workspaceId}/ownership-transfer",
  tags: ["Workspaces"],
  summary: "Initiate workspace ownership transfer",
  description:
    "Start a two-step ownership transfer to another active workspace member. Ownership does not change until the recipient confirms.",
  middleware: [
    requireUserSession,
    workspaceAccess.fromParam("workspaceId"),
  ] as const,
  request: {
    params: workspaceIdParam,
    body: {
      required: true,
      content: {
        "application/json": {
          schema: z.object({
            toUserId: z.string().trim().min(1).max(128),
            revokeOldOwnerTokens: z.boolean().optional().default(false),
          }),
        },
      },
    },
  },
  responses: {
    201: jsonResponse(
      "Pending ownership transfer created",
      z.object({
        transfer: ownershipTransferSchema,
        emailSent: z.boolean(),
        confirmUrl: z.string(),
      }),
    ),
    400: errorResponse(
      "Invalid target user (self, already sole owner, banned, or anonymous)",
    ),
    403: errorResponse(
      "User session required, workspace archived, or caller is not a workspace owner",
    ),
    404: errorResponse("Workspace or target member not found"),
    409: errorResponse("An ownership transfer is already pending"),
    429: errorResponse("Too many ownership transfer requests"),
  },
});

const confirmTransferRoute = createRoute({
  method: "post",
  operationId: "confirmWorkspaceOwnershipTransfer",
  path: "/{workspaceId}/ownership-transfer/{transferId}/confirm",
  tags: ["Workspaces"],
  summary: "Confirm workspace ownership transfer",
  description:
    "Accept a pending ownership transfer as the nominated recipient, promoting the recipient to owner and demoting previous owners to admin.",
  middleware: [
    requireUserSession,
    workspaceAccess.fromParam("workspaceId"),
  ] as const,
  request: { params: transferIdParam },
  responses: {
    200: jsonResponse(
      "Ownership transfer completed",
      z.object({
        transfer: ownershipTransferSchema,
        revokedKeyCount: z.number().int().nonnegative(),
      }),
    ),
    403: errorResponse("User session required or caller is not the recipient"),
    404: errorResponse("Workspace or ownership transfer not found"),
    409: errorResponse("Ownership transfer is no longer pending or valid"),
    410: errorResponse("Ownership transfer has expired"),
  },
});

const declineTransferRoute = createRoute({
  method: "post",
  operationId: "declineWorkspaceOwnershipTransfer",
  path: "/{workspaceId}/ownership-transfer/{transferId}/decline",
  tags: ["Workspaces"],
  summary: "Decline workspace ownership transfer",
  description:
    "Decline a pending ownership transfer as the nominated recipient.",
  middleware: [
    requireUserSession,
    workspaceAccess.fromParam("workspaceId"),
  ] as const,
  request: { params: transferIdParam },
  responses: {
    200: jsonResponse(
      "Ownership transfer declined",
      z.object({ transfer: ownershipTransferSchema }),
    ),
    403: errorResponse("User session required or caller is not the recipient"),
    404: errorResponse("Workspace or ownership transfer not found"),
    409: errorResponse("Ownership transfer is no longer pending"),
    410: errorResponse("Ownership transfer has expired"),
  },
});

const cancelTransferRoute = createRoute({
  method: "delete",
  operationId: "cancelWorkspaceOwnershipTransfer",
  path: "/{workspaceId}/ownership-transfer/{transferId}",
  tags: ["Workspaces"],
  summary: "Cancel workspace ownership transfer",
  description:
    "Cancel a pending ownership transfer as the initiating workspace owner.",
  middleware: [
    requireUserSession,
    workspaceAccess.fromParam("workspaceId"),
  ] as const,
  request: { params: transferIdParam },
  responses: {
    200: jsonResponse(
      "Ownership transfer canceled",
      z.object({ transfer: ownershipTransferSchema }),
    ),
    403: errorResponse("User session required or caller is not the initiator"),
    404: errorResponse("Workspace or ownership transfer not found"),
    409: errorResponse("Ownership transfer is no longer pending"),
  },
});

const ownershipTransferRoutes = apiRouter<
  BaseVariables & { workspaceId: string }
>()
  .openapi(getTransferRoute, async (c) =>
    c.json(
      await getWorkspaceOwnershipTransfer({
        workspaceId: c.get("workspaceId"),
        callerUserId: c.get("userId"),
      }),
      200,
    ),
  )
  .openapi(initiateTransferRoute, async (c) => {
    const body = c.req.valid("json");
    return c.json(
      await initiateWorkspaceOwnershipTransfer({
        workspaceId: c.get("workspaceId"),
        callerUserId: c.get("userId"),
        toUserId: body.toUserId,
        revokeOldOwnerTokens: body.revokeOldOwnerTokens,
      }),
      201,
    );
  })
  .openapi(confirmTransferRoute, async (c) => {
    const { transferId } = c.req.valid("param");
    return c.json(
      await confirmWorkspaceOwnershipTransfer({
        workspaceId: c.get("workspaceId"),
        transferId,
        callerUserId: c.get("userId"),
        audit: adminAuditRequest(c),
      }),
      200,
    );
  })
  .openapi(declineTransferRoute, async (c) => {
    const { transferId } = c.req.valid("param");
    return c.json(
      await declineWorkspaceOwnershipTransfer({
        workspaceId: c.get("workspaceId"),
        transferId,
        callerUserId: c.get("userId"),
      }),
      200,
    );
  })
  .openapi(cancelTransferRoute, async (c) => {
    const { transferId } = c.req.valid("param");
    return c.json(
      await cancelWorkspaceOwnershipTransfer({
        workspaceId: c.get("workspaceId"),
        transferId,
        callerUserId: c.get("userId"),
      }),
      200,
    );
  });

export default ownershipTransferRoutes;
