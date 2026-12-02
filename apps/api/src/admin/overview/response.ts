import { z } from "../../openapi";
import { adminAuditLogEntrySchema, adminUserSchema } from "../response";
import { serviceStatusSchema } from "../system/service-status";

export const overviewWarningSchema = z
  .enum([
    "smtp_not_configured",
    "smtp_unreachable",
    "redis_unreachable",
    "storage_incomplete",
    "storage_unreachable",
    "registration_without_email",
    "no_second_admin",
  ])
  .openapi({
    description:
      "Configuration warning. `smtp_not_configured`: email delivery is not set up. `smtp_unreachable`: the SMTP server is configured but not reachable. `redis_unreachable`: Redis is configured but not healthy. `storage_incomplete`: object storage is only partly configured. `storage_unreachable`: object storage is configured but not reachable. `registration_without_email`: registration is open without email delivery. `no_second_admin`: fewer than two active administrators.",
    example: "no_second_admin",
  });

export const adminOverviewSchema = z
  .object({
    users: z
      .object({
        total: z.number().int().openapi({
          description: "Number of user accounts, guests included.",
          example: 42,
        }),
        activeLast30Days: z.number().int().openapi({
          description:
            "Non-deactivated users with a session refreshed in the last 30 days, counted once per user. Expired bans do not deactivate an account. Revoked or removed sessions do not contribute.",
          example: 31,
        }),
        deactivated: z.number().int().openapi({
          description: "Number of accounts that are deactivated.",
          example: 2,
        }),
      })
      .openapi({ description: "User counts." }),
    workspaces: z
      .object({
        total: z.number().int().openapi({
          description: "Number of workspaces, archived ones included.",
          example: 6,
        }),
        archived: z.number().int().openapi({
          description: "Number of archived workspaces.",
          example: 1,
        }),
      })
      .openapi({ description: "Workspace counts." }),
    recentUsers: z
      .array(
        adminUserSchema.pick({
          id: true,
          name: true,
          email: true,
          image: true,
          createdAt: true,
        }),
      )
      .max(5)
      .openapi({ description: "Up to five newest accounts, newest first." }),
    recentActions: z
      .array(
        adminAuditLogEntrySchema.pick({
          id: true,
          createdAt: true,
          action: true,
          actor: true,
          targetType: true,
          targetId: true,
          targetLabel: true,
        }),
      )
      .max(5)
      .openapi({
        description:
          "Up to five newest audit log entries, newest first, without metadata, IP address or user agent.",
      }),
    services: z
      .object({
        checkedAt: z.string().openapi({
          format: "date-time",
          description: "Time the checks ran, in UTC.",
          example: "2026-12-01T10:15:30.000Z",
        }),
        api: serviceStatusSchema,
        database: serviceStatusSchema,
        realtime: serviceStatusSchema,
        redis: serviceStatusSchema,
        email: serviceStatusSchema,
        storage: serviceStatusSchema,
      })
      .openapi({
        description:
          "Status of each service, as in the system status response without details.",
      }),
    warnings: z.array(overviewWarningSchema).openapi({
      description: "Configuration problems to fix. Empty when there are none.",
    }),
  })
  .openapi("AdminOverview", {
    description: "Summary of the instance for the administration home page.",
  });
