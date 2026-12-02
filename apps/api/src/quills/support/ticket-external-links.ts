import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { HTTPException } from "hono/http-exception";
import type { TypeId } from "@kaneo/ids";
import { flexibleToTypeIdSchema } from "@kaneo/ids/zod";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import { ticketExternalLinks as links } from "../../database/quills/schema/external-links";
import { integrationSyncOperations as operations } from "../../database/quills/schema/integration-sync";
import {
  integrationEventMappings as mappings,
  integrations,
} from "../../database/quills/schema/integrations";
import { defineQuillsRoute, type Database } from "../framework/define-route";
import { httpsUrl, installationOf, provider } from "../integrations/catalog";
import { DEFAULT_TARGET } from "../integrations/channels";
import { githubRepo } from "../integrations/oauth-providers";
import { validTarget } from "../integrations/providers";
import { findTicket, systemMessage, ticketParams } from "./ticket-view";
import { assertTeamVisible, resolveAllowedTeamIds } from "./team-scope";

// A ticket's links to issues in the connected trackers that P7b built (GitHub, GitLab): list, link an
// existing issue, create a new one, unlink. The issue must be in one of the connection's channels
// (a repository or project), as for item search. Creating calls the provider after commit: the
// request queues one sync operation per ticket and channel, and the integration worker sends it.

const TRACKERS = ["github", "gitlab"] as const;
const integrationTypeDescription =
  "Issue tracker the link points into: `github` or `gitlab`.";
const integrationIdField = flexibleToTypeIdSchema("integration").openapi({
  description:
    "Active GitHub or GitLab connection of the workspace (TypeID or UUID).",
  example: "integration_01m8rza3saferr4fq7m4tsszcr",
});
const linkView = z.object({
  id: z.string().openapi({
    description: "Link ID (TypeID).",
    example: "ticket_external_link_01m8rza3sbferr4fq8ezt1wj7s",
  }),
  integrationType: z.string().openapi({
    description: integrationTypeDescription,
    example: "github",
  }),
  externalId: z.string().openapi({
    description:
      "Issue reference in the tracker: `owner/repo#number` on GitHub, `<project ID>#number` on GitLab.",
    example: "acme/website#128",
  }),
  externalDisplayId: z.string().nullable().openapi({
    description: "Reference shown to teammates. Null when the link has none.",
    example: "acme/website#128",
  }),
  externalUrl: z.string().nullable().openapi({
    description:
      "HTTPS URL of the issue. Null when unknown, for example for a GitLab reference linked by hand.",
    example: "https://github.com/acme/website/issues/128",
  }),
  createdAt: z.string().openapi({
    description: "Time the link was created, in ISO 8601 UTC.",
    example: "2026-03-14T11:05:00.000Z",
  }),
});
const linkColumns = {
  id: links.id,
  integrationType: links.integrationType,
  externalId: links.externalId,
  externalDisplayId: links.externalDisplayId,
  externalUrl: links.externalUrl,
  createdAt: links.createdAt,
};
type LinkRow = {
  id: string;
  integrationType: string;
  externalId: string;
  externalDisplayId: string | null;
  externalUrl: string | null;
  createdAt: Date;
};
const toView = (row: LinkRow) => ({
  ...row,
  externalUrl: httpsUrl(row.externalUrl),
  createdAt: row.createdAt.toISOString(),
});
const name = (type: string) => provider(type)?.name ?? type;
const bad = (message: string) => new HTTPException(400, { message });

/** The channels (repositories or projects) of a connection. */
async function channelsOf(db: Database, integrationId: TypeId<"integration">) {
  const rows = await db
    .selectDistinct({ target: mappings.targetKey })
    .from(mappings)
    .where(
      and(
        eq(mappings.integrationId, integrationId),
        ne(mappings.targetKey, DEFAULT_TARGET),
      ),
    )
    .orderBy(asc(mappings.targetKey))
    .limit(200);
  return rows.map((row) => row.target);
}

/** An active issue-tracker connection of this workspace and its channels. 404 otherwise. */
async function findTracker(db: Database, id: TypeId<"integration">) {
  const [row] = await db
    .select({
      id: integrations.id,
      type: integrations.integrationType,
      connectedAt: integrations.connectedAt,
    })
    .from(integrations)
    .where(
      and(
        eq(integrations.id, id),
        eq(integrations.status, "active"),
        inArray(integrations.integrationType, TRACKERS),
      ),
    );
  if (!row) throw new HTTPException(404, { message: "Connection not found" });
  return { ...row, channels: await channelsOf(db, row.id) };
}

/**
 * An issue reference in one of the channels: GitHub `owner/repo#12` or its issue URL, GitLab
 * `<project ID>#12`. Undefined otherwise.
 */
function parseIssue(type: string, value: string, channels: string[]) {
  if (type === "github") {
    const match =
      /^(?:https:\/\/github\.com\/)?([A-Za-z0-9_.-]{1,100})\/([A-Za-z0-9_.-]{1,100})(?:#|\/issues\/)(\d{1,10})\/?$/.exec(
        value.trim(),
      );
    const target = match && `${match[1]}:${match[2]}`;
    if (!target || !validTarget(type, target) || !channels.includes(target))
      return undefined;
    const externalId = `${githubRepo(target)}#${match[3]}`;
    return {
      externalId,
      externalUrl: `https://github.com/${githubRepo(target)}/issues/${match[3]}`,
      target,
    };
  }
  const match = /^(\d{1,20})#(\d{1,10})$/.exec(value.trim());
  if (!match || !channels.includes(match[1]!)) return undefined;
  return {
    externalId: `${match[1]}#${match[2]}`,
    externalUrl: null,
    target: match[1]!,
  };
}

const list = defineQuillsRoute({
  method: "get",
  path: "/tickets/{ticketId}/external-links",
  operationId: "listQuillsTicketExternalLinks",
  summary: "List a ticket's linked tracker issues",
  description:
    "Returns the ticket's active issue links, oldest first (at most 100), and the workspace's active GitHub and GitLab connections with the channels (repositories or projects) an issue can be linked in or created in. Callers without the `update` permission who belong to teams only reach tickets assigned to those teams. Requires the `read` permission.",
  action: "read",
  callerActions: true,
  params: ticketParams,
  response: z.object({
    links: z
      .array(linkView)
      .openapi({ description: "Active issue links, oldest first." }),
    trackers: z
      .array(
        z.object({
          integrationId: z.string().openapi({
            description: "Connection ID (TypeID).",
            example: "integration_01m8rza3saferr4fq7m4tsszcr",
          }),
          integrationType: z.string().openapi({
            description: "Tracker type: `github` or `gitlab`.",
            example: "github",
          }),
          name: z.string().openapi({
            description: "Display name of the tracker.",
            example: "GitHub",
          }),
          channels: z.array(z.string()).openapi({
            description:
              "Channels configured on the connection, up to 200: `owner:repo` for GitHub, the numeric project ID for GitLab.",
            example: ["acme:website", "acme:api"],
          }),
        }),
      )
      .openapi({
        description:
          "Active issue-tracker connections an issue can be linked or created in.",
      }),
  }),
  responseDescription: "Links and linkable trackers",
  errors: {
    400: "Not returned by this route",
    404: "Ticket not found, deleted, or hidden from the caller",
  },
  handler: async ({ db, workspaceId, actor, actions, params }) => {
    const allowedTeams = await resolveAllowedTeamIds(
      db,
      workspaceId,
      actor,
      actions,
    );
    const ticket = await findTicket(db, params.ticketId);
    assertTeamVisible(allowedTeams, ticket.assigneeTeamId, "Ticket");
    const rows = await db
      .select(linkColumns)
      .from(links)
      .where(
        and(eq(links.ticketId, params.ticketId), eq(links.status, "active")),
      )
      .orderBy(asc(links.createdAt), asc(links.id))
      .limit(100);
    const trackers = await db
      .select({ id: integrations.id, type: integrations.integrationType })
      .from(integrations)
      .where(
        and(
          eq(integrations.status, "active"),
          inArray(integrations.integrationType, TRACKERS),
        ),
      );
    return {
      links: rows.map(toView),
      trackers: await Promise.all(
        trackers.map(async (row) => ({
          integrationId: row.id,
          integrationType: row.type,
          name: name(row.type),
          channels: await channelsOf(db, row.id),
        })),
      ),
    };
  },
});

const link = defineQuillsRoute({
  method: "put",
  path: "/tickets/{ticketId}/external-links",
  operationId: "linkQuillsTicketIssue",
  summary: "Link a ticket to an existing tracker issue",
  description:
    "Links the ticket to an issue that already exists in a connected tracker. The repository or project must be one of the connection's channels. Linking the same issue again changes nothing. No provider call is made, so the reference isn't checked remotely. A new link posts an internal system note on the ticket. Requires the `update` permission. Records a `ticket.external_linked` event when a link was created.",
  action: "update",
  params: ticketParams,
  body: z.object({
    integrationId: integrationIdField,
    issue: z.string().trim().min(1).max(500).openapi({
      description:
        "Issue reference, up to 500 characters. GitHub: `owner/repo#12` or `https://github.com/owner/repo/issues/12`; GitLab: `<project ID>#12`.",
      example: "acme/website#128",
    }),
  }),
  response: linkView.extend({
    changed: z.boolean().openapi({
      description:
        "Whether a new link was created. False when the ticket was already linked to the issue.",
      example: true,
    }),
  }),
  responseDescription: "The link",
  errors: {
    400: "The reference doesn't name an issue in one of the connection's channels",
    404: "Ticket not found or deleted, or no active GitHub or GitLab connection with this ID",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "ticket.external_linked",
      entityType: "ticket",
      entityId: params.ticketId,
      payload: { linkId: result.id, integrationType: result.integrationType },
    },
  handler: async ({ db, actor, params, body }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    const tracker = await findTracker(db, body.integrationId);
    const issue = parseIssue(tracker.type, body.issue, tracker.channels);
    if (!issue)
      throw bad(
        `Enter a ${name(tracker.type)} issue in one of the connection's channels`,
      );
    const syncScope = `${installationOf(tracker)}:${issue.target}`;
    const [created] = await db
      .insert(links)
      .values({
        ticketId: ticket.id,
        integrationId: tracker.id,
        integrationType: tracker.type,
        externalId: issue.externalId,
        externalDisplayId: issue.externalId,
        externalUrl: issue.externalUrl,
        syncScope,
        origin: "reference",
        createdByPrincipalId: actor.principalId,
      })
      .onConflictDoNothing()
      .returning(linkColumns);
    if (created)
      // Team-only: never on the customer's thread.
      await systemMessage(
        db,
        ticket.id,
        `Linked ${name(tracker.type)} issue ${issue.externalId}`,
        {
          kind: "external_linked",
          externalReference: issue.externalId,
          ...(issue.externalUrl && { externalUrl: issue.externalUrl }),
        },
        true,
      );
    const [row] = created
      ? [created]
      : await db
          .select(linkColumns)
          .from(links)
          .where(
            and(
              eq(links.ticketId, ticket.id),
              eq(links.integrationType, tracker.type),
              eq(links.externalId, issue.externalId),
              eq(links.syncScope, syncScope),
            ),
          );
    return { ...toView(row!), changed: Boolean(created) };
  },
});

const create = defineQuillsRoute({
  method: "post",
  path: "/tickets/{ticketId}/external-links/issue",
  operationId: "createQuillsTicketIssue",
  summary: "Create a tracker issue from a ticket",
  description:
    "Queues a new issue for the ticket in a connected tracker. The integration worker creates the issue after this request commits and then links it to the ticket. One create per ticket and channel: asking again returns the same operation instead of queuing another. Follow the operation in the connection's sync history. Requires the `update` permission. Records a `ticket.issue_requested` event when an operation was queued.",
  action: "update",
  params: ticketParams,
  body: z.object({
    integrationId: integrationIdField,
    target: z.string().min(1).max(100).openapi({
      description:
        "Channel to create the issue in, one of the connection's `channels`: `owner:repo` for GitHub, the numeric project ID for GitLab.",
      example: "acme:website",
    }),
  }),
  response: z.object({
    operationId: z.string().openapi({
      description: "ID of the queued sync operation.",
      example: "6f0c2a8e-4b1d-4c55-9a7e-2d3f1b8c9e01",
    }),
    state: z.string().openapi({
      description:
        "Current state of the operation; `queued` until the worker picks it up.",
      example: "queued",
    }),
    changed: z.boolean().openapi({
      description:
        "Whether this call queued the operation. False when it already existed.",
      example: true,
    }),
  }),
  responseDescription: "The queued operation",
  errors: {
    400: "The target isn't one of the connection's channels",
    404: "Ticket not found or deleted, or no active GitHub or GitLab connection with this ID",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "ticket.issue_requested",
      entityType: "ticket",
      entityId: params.ticketId,
      payload: { operationId: result.operationId },
    },
  handler: async ({ db, actor, params, body }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    const tracker = await findTracker(db, body.integrationId);
    if (
      !validTarget(tracker.type, body.target) ||
      !tracker.channels.includes(body.target)
    )
      throw bad("Choose one of the connection's channels");
    const installation = installationOf(tracker);
    // One create per installation, ticket and channel.
    const key = `sync:ticket-create:${installation}:${ticket.id}:${body.target}`;
    const [queued] = await db
      .insert(operations)
      .values({
        operationKey: key,
        integrationId: tracker.id,
        installation,
        provider: tracker.type,
        direction: "outbound",
        kind: "create",
        sourceType: "ticket",
        sourceId: ticket.id,
        destination: { target: body.target, event: "ticket.issue_requested" },
        destinationKey: body.target,
        requestedBy: actor.principalId,
      })
      .onConflictDoNothing()
      .returning({ id: operations.id, state: operations.state });
    const [op] = queued
      ? [queued]
      : await db
          .select({ id: operations.id, state: operations.state })
          .from(operations)
          .where(eq(operations.operationKey, key));
    return { operationId: op!.id, state: op!.state, changed: Boolean(queued) };
  },
});

const unlink = defineQuillsRoute({
  method: "delete",
  path: "/tickets/{ticketId}/external-links/{linkId}",
  operationId: "unlinkQuillsTicketIssue",
  summary: "Remove a ticket's tracker issue link",
  description:
    "Deletes the link between the ticket and a tracker issue and posts an internal system note on the ticket. The issue itself stays in the tracker. Requires the `update` permission. Records a `ticket.external_unlinked` event.",
  action: "update",
  params: ticketParams.extend({
    linkId: flexibleToTypeIdSchema("ticket_external_link").openapi({
      description: "Link ID (TypeID or UUID).",
      example: "ticket_external_link_01m8rza3sbferr4fq8ezt1wj7s",
    }),
  }),
  response: z.object({
    changed: z.boolean().openapi({
      description: "Always true: a missing link is a 404.",
      example: true,
    }),
  }),
  responseDescription: "Whether a link was removed",
  errors: {
    400: "Not returned by this route",
    404: "Ticket not found or deleted, or the link doesn't belong to it",
  },
  event: ({ params }, result) =>
    result.changed && {
      type: "ticket.external_unlinked",
      entityType: "ticket",
      entityId: params.ticketId,
      payload: { linkId: params.linkId },
    },
  handler: async ({ db, params }) => {
    const ticket = await findTicket(db, params.ticketId, true);
    const [removed] = await db
      .delete(links)
      .where(and(eq(links.id, params.linkId), eq(links.ticketId, ticket.id)))
      .returning({
        integrationType: links.integrationType,
        externalId: links.externalId,
        externalDisplayId: links.externalDisplayId,
      });
    if (!removed) throw new HTTPException(404, { message: "Link not found" });
    const reference = removed.externalDisplayId ?? removed.externalId;
    await systemMessage(
      db,
      ticket.id,
      `Unlinked ${name(removed.integrationType)} issue ${reference}`,
      { kind: "external_unlinked", externalReference: reference },
      true,
    );
    return { changed: true };
  },
});

/** Teammate routes for a ticket's tracker issue links. */
export default apiRouter<BaseVariables & { workspaceId: string }>()
  .openapi(...list)
  .openapi(...link)
  .openapi(...create)
  .openapi(...unlink);
