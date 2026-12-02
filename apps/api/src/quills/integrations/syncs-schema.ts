// Request and response schemas of the integration sync history and recovery routes.
// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import { z } from "../../openapi";

const syncAction = z.enum(["retry", "cancel"]).openapi({
  description:
    "Recovery action. `retry`: queue the delivery again. `cancel`: stop a queued delivery, or record that a teammate checked a failed or uncertain one.",
  example: "retry",
});

const syncItem = z
  .object({
    id: z.string().openapi({
      description: "Sync operation ID (a UUID).",
      example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
    }),
    provider: z.string().openapi({
      description:
        "Provider key of the integration that the operation sends to.",
      example: "github",
    }),
    direction: z.string().openapi({
      description: "Direction of the operation. Currently always `outbound`.",
      example: "outbound",
    }),
    kind: z.string().openapi({
      description:
        "`create`: creates an item in the provider, such as an issue for a new post. `notify`: sends a message about an event.",
      example: "create",
    }),
    state: z.string().openapi({
      description:
        "Delivery state. `queued`, `running` and `retry_wait`: in progress. `succeeded`: delivered. `failed`: certainly not delivered. `auth_required`: not delivered because the credentials were refused or unreadable. `uncertain`: may have reached the provider (no answer, or a run that stopped after its claim); never sent again automatically. `cancelled`: stopped before delivery.",
      example: "succeeded",
    }),
    version: z.number().openapi({
      description:
        "Revision of the operation, incremented by each change. Send it with a recovery action.",
      example: 1,
    }),
    sourceType: z.string().openapi({
      description:
        "What triggered the delivery: `post`, `comment` or `ticket`.",
      example: "post",
    }),
    post: z
      .object({
        id: z.string().openapi({
          description: "Post ID.",
          example: "post_01m8rxs5z8e8mtfnj9zmkr0n4g",
        }),
        title: z.string().openapi({
          description: "Post title.",
          example: "Export boards to CSV",
        }),
      })
      .nullable()
      .openapi({
        description:
          "The post that the operation is about (for a comment, its post). Null when the caller cannot see the post's board, or the source is not a post or comment.",
      }),
    destination: z.string().openapi({
      description:
        "Target of the delivery: a channel of the integration, or `default` for the connection itself.",
      example: "acme:roadmap",
    }),
    remoteUrl: z.string().nullable().openapi({
      description:
        "HTTPS link to the created item in the provider. Null when there is none, or when `post` is null.",
      example: "https://github.com/acme/roadmap/issues/142",
    }),
    remoteDisplayId: z.string().nullable().openapi({
      description:
        "Provider's label for the created item, such as `#142` or `QUA-24`, else its external ID. Null when there is none, or when `post` is null.",
      example: "#142",
    }),
    attempts: z.number().openapi({
      description: "Delivery attempts made so far.",
      example: 1,
    }),
    error: z.string().nullable().openapi({
      description:
        "Fixed, human-readable reason for the current state, such as `The provider rejected the saved credentials.` Provider and SQL errors never appear here. Null when there is no error.",
      example: null,
    }),
    cancelRequested: z.boolean().openapi({
      description: "True when a teammate cancelled the operation.",
    }),
    createdAt: z.string().openapi({
      description: "When the operation was queued (ISO 8601, UTC).",
      example: "2026-11-30T14:05:00.000Z",
    }),
    updatedAt: z.string().openapi({
      description: "When the operation last changed (ISO 8601, UTC).",
      example: "2026-11-30T14:05:03.000Z",
    }),
    actions: z.array(syncAction).openapi({
      description:
        "Recovery actions available now. `retry` only for `failed` or `auth_required` on the active connection that the operation was made for; `cancel` for those and for `queued`, `retry_wait` or `uncertain` operations not yet cancelled. Empty when `post` is null.",
      example: ["retry", "cancel"],
    }),
  })
  .openapi("QuillsIntegrationSync", {
    description:
      "An outbound sync operation to an integration's provider, with its delivery state and the recovery actions available now",
  });

export const syncParams = z.object({
  syncId: z.uuid().openapi({
    description: "Sync operation ID (a UUID).",
    example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
  }),
});

export const listSyncsQuery = z.object({
  filter: z
    .enum(["all", "attention", "progress", "successful"])
    .default("all")
    .openapi({
      description:
        "`all`: every operation. `attention`: `failed`, `auth_required` or `uncertain`. `progress`: `queued`, `running` or `retry_wait`. `successful`: `succeeded`.",
    }),
  cursor: z.uuid().optional().openapi({
    description: "`nextCursor` of the previous page. Omitted: the first page.",
    example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
  }),
  limit: z.coerce
    .number()
    .int()
    .min(1)
    .max(50)
    .default(25)
    .openapi({ description: "Page size.", example: 25 }),
});

export const listSyncsResponse = z.object({
  items: z
    .array(syncItem)
    .openapi({ description: "Operations, newest first." }),
  nextCursor: z.string().nullable().openapi({
    description:
      "Cursor for the next page (the last item's ID). Null on the last page.",
    example: "0193f6a2-7c4e-7b1a-9d3e-5f2a8c1b4e6d",
  }),
});

export const inspectSyncResponse = z.object({
  item: syncItem.openapi({ description: "The operation." }),
  attempts: z
    .array(
      z.object({
        number: z.number().openapi({
          description: "Attempt number, starting at 1.",
          example: 1,
        }),
        state: z.string().openapi({
          description:
            "Attempt state: `running` while it runs, then its outcome, such as `succeeded`, `retry_wait`, `failed` or `uncertain`.",
          example: "succeeded",
        }),
        error: z.string().nullable().openapi({
          description:
            "Fixed, human-readable reason when the attempt did not succeed. Null otherwise.",
          example: null,
        }),
        startedAt: z.string().openapi({
          description: "When the attempt started (ISO 8601, UTC).",
          example: "2026-11-30T14:05:01.000Z",
        }),
        finishedAt: z.string().nullable().openapi({
          description:
            "When the attempt finished (ISO 8601, UTC). Null while it runs.",
          example: "2026-11-30T14:05:03.000Z",
        }),
      }),
    )
    .openapi({ description: "The newest 50 attempts, newest first." }),
});

export const recoverSyncBody = z.object({
  action: syncAction,
  version: z.number().int().positive().openapi({
    description:
      "The operation's `version` as last read. A different current version gives 409.",
    example: 1,
  }),
  idempotencyKey: z.uuid().openapi({
    description:
      "Client-generated UUID for this action. Reusing it for another operation or action gives 409.",
    example: "4f6c1a2e-8b3d-4e7f-9a1c-2d5e6f708192",
  }),
});

export const recoverSyncResponse = z.object({
  item: syncItem.openapi({ description: "The operation after the action." }),
  replayed: z.boolean().openapi({
    description:
      "True when the idempotency key was already used: nothing changed and `item` is the current state.",
  }),
});
