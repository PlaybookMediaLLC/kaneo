import { and, eq, isNull, sql } from "drizzle-orm";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import {
  apiRouter,
  nullableResponseTimestamp,
  z,
  type BaseVariables,
} from "../../openapi";
import { principal } from "../../database/quills/schema/auth";
import { defineQuillsRoute } from "../framework/define-route";
import { loadCustomer } from "./customer";

// Only customers can be blocked: loadCustomer rejects teammates, service principals and test customers.
const params = z.object({
  principalId: flexibleToTypeIdSchema("principal").openapi({
    description:
      "Principal ID of the customer or lead. Accepts the TypeID or its UUID. Teammates, test customers and service principals answer 404.",
    example: "principal_01m8rz9gc9fztr3vaz4e3hnkwt",
  }),
});
const status = z.object({
  blockedAt: nullableResponseTimestamp.openapi({
    description:
      "Time the person was blocked, in ISO 8601 UTC. Null when not blocked.",
    example: "2026-03-14T09:26:53.000Z",
  }),
});
const errors = {
  404: "Person not found: no customer or lead of this workspace has this principal ID",
};
const effect =
  "A blocked person's portal and widget requests are refused with 403.";

const getBlock = defineQuillsRoute({
  method: "get",
  path: "/users/{principalId}/block",
  operationId: "getQuillsUserBlock",
  summary: "Get whether a customer is blocked",
  description: `Returns when the customer or lead was blocked, or null when they aren't. ${effect} Requires the \`read\` permission.`,
  action: "read",
  params,
  response: status,
  responseDescription: "Block status",
  errors,
  handler: async ({ db, params }) => ({
    blockedAt: (await loadCustomer(db, params.principalId)).blockedAt,
  }),
});

const block = defineQuillsRoute({
  method: "put",
  path: "/users/{principalId}/block",
  operationId: "blockQuillsUser",
  summary: "Block a customer",
  description: `Blocks the customer or lead and records the caller as the teammate who blocked them. ${effect} Idempotent: an existing block keeps its original time and teammate. Requires the \`update\` permission. Records a \`user.blocked\` event.`,
  action: "update",
  params,
  response: status,
  responseDescription: "Block status",
  errors,
  event: ({ params }) => ({
    type: "user.blocked",
    entityType: "principal",
    entityId: params.principalId,
  }),
  handler: async ({ db, actor, params }) => {
    await loadCustomer(db, params.principalId, true);
    // An existing block keeps its original time and actor.
    await db
      .update(principal)
      .set({
        blockedAt: sql`now()`,
        blockedByPrincipalId: actor.principalId,
      })
      .where(
        and(eq(principal.id, params.principalId), isNull(principal.blockedAt)),
      );
    return {
      blockedAt: (await loadCustomer(db, params.principalId)).blockedAt,
    };
  },
});

const unblock = defineQuillsRoute({
  method: "delete",
  path: "/users/{principalId}/block",
  operationId: "unblockQuillsUser",
  summary: "Unblock a customer",
  description:
    "Lifts the block on the customer or lead, so their portal and widget requests are accepted again. Idempotent: unblocking a person who isn't blocked changes nothing. Requires the `update` permission. Records a `user.unblocked` event.",
  action: "update",
  params,
  response: status,
  responseDescription: "Block status",
  errors,
  event: ({ params }) => ({
    type: "user.unblocked",
    entityType: "principal",
    entityId: params.principalId,
  }),
  handler: async ({ db, params }) => {
    await loadCustomer(db, params.principalId, true);
    await db
      .update(principal)
      .set({ blockedAt: null, blockedByPrincipalId: null })
      .where(eq(principal.id, params.principalId));
    return { blockedAt: null };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...getBlock)
  .openapi(...block)
  .openapi(...unblock);
