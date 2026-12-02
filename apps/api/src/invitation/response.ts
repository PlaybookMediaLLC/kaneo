import { responseTimestamp, z } from "../openapi";

export const pendingInvitationSchema = z
  .object({
    id: z.string().openapi({
      description: "ID of the invitation.",
      example: "mjblnmjeznypc1wu03lscipk",
    }),
    email: z.string().openapi({
      description: "Email address the invitation was sent to.",
      example: "jane@example.com",
    }),
    workspaceId: z.string().openapi({
      description: "ID of the workspace the invitation is for.",
      example: "cfklow33tpuxgpxko9nxqllg",
    }),
    workspaceName: z.string().openapi({
      description: "Name of the workspace the invitation is for.",
      example: "Acme",
    }),
    inviterName: z.string().openapi({
      description: "Display name of the user who sent the invitation.",
      example: "Sam Lee",
    }),
    expiresAt: responseTimestamp.openapi({
      description: "Time the invitation expires, in UTC.",
      example: "2026-12-08T10:42:00.000Z",
    }),
    createdAt: responseTimestamp.openapi({
      description: "Time the invitation was sent, in UTC.",
      example: "2026-12-01T10:42:00.000Z",
    }),
    status: z.string().openapi({
      description:
        "Always `pending` here; expired and accepted ones are filtered out.",
      example: "pending",
    }),
  })
  .openapi("PendingInvitation", {
    description:
      "An invitation to join a workspace that the current user can still accept.",
  });

export const pendingInvitationListSchema = z.array(pendingInvitationSchema);

export const invitationDetailsSchema = z
  .object({
    valid: z.boolean().openapi({
      description: "True only when the invitation can still be accepted.",
      example: true,
    }),
    invitation: z
      .object({
        id: z.string().openapi({
          description: "ID of the invitation.",
          example: "mjblnmjeznypc1wu03lscipk",
        }),
        email: z.string().openapi({
          description: "Email address the invitation was sent to.",
          example: "jane@example.com",
        }),
        workspaceName: z.string().openapi({
          description: "Name of the workspace the invitation is for.",
          example: "Acme",
        }),
        inviterName: z.string().openapi({
          description: "Display name of the user who sent the invitation.",
          example: "Sam Lee",
        }),
        expiresAt: responseTimestamp.openapi({
          description: "Time the invitation expires, in UTC.",
          example: "2026-12-08T10:42:00.000Z",
        }),
        status: z.string().openapi({
          description:
            "Status of the invitation as stored, normally `pending`. Accepted and canceled invitations never include this object.",
          example: "pending",
        }),
        expired: z.boolean().openapi({
          description:
            "True when `expiresAt` has passed. An expired invitation is returned with `valid` set to false.",
          example: false,
        }),
      })
      .optional()
      .openapi({
        description:
          "Omitted when the invitation does not exist, belongs to an archived workspace, was already accepted, or was canceled -- the details are withheld rather than leaked. Included for an expired invitation.",
      }),
    error: z.string().optional().openapi({
      description:
        "Why the invitation is unusable, when valid is false: `Invitation not found`, `This invitation has already been accepted`, `This invitation has been canceled` or `This invitation has expired`.",
      example: "This invitation has expired",
    }),
  })
  .openapi("InvitationDetails", {
    description:
      "Whether an invitation can be accepted, with its details when they can be shown.",
  });
