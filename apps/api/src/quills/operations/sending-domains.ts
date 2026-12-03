import { and, asc, eq, isNull } from "drizzle-orm";
import { apiRouter, z, type BaseVariables } from "../../openapi";
import {
  channelAccounts,
  emailSendingDomains,
} from "../../database/quills/schema/channel-accounts";
import { defineQuillsRoute } from "../framework/define-route";

// The sending domains of the Domains settings page, with the addresses that send from each.
// Setup (DNS records, checks) stays with the support channel routes.

const localPart = (address: string) => {
  const at = address.lastIndexOf("@");
  return at > 0 ? `${address.slice(0, at).toLowerCase()}@` : null;
};

const list = defineQuillsRoute({
  method: "get",
  path: "/operations/domains/sending",
  operationId: "listQuillsSendingDomains",
  summary: "List the email sending domains",
  description:
    "Lists up to 100 email sending domains, ordered by domain, each with the local parts of the sending addresses (not deleted) that send from it. Read-only: DNS setup and checks are on the support channel routes. Requires the `manage_settings` permission.",
  action: "manage_settings",
  response: z.object({
    domains: z
      .array(
        z.object({
          id: z.string().openapi({
            description: "The sending domain ID",
            example: "sending_domain_01m8rxfrbhfzr9r837k90wcggm",
          }),
          domain: z.string().openapi({
            description: "The domain that mail is sent from",
            example: "example.com",
          }),
          status: z.string().openapi({
            description:
              "The DNS verification status: `pending`, `verified` or `failed`",
            example: "verified",
          }),
          dkimSelector: z.string().nullable().openapi({
            description:
              "The DKIM selector for DNS-only or SMTP verification. Null when the provider's own selectors apply.",
            example: "s1",
          }),
          provider: z.string().nullable().openapi({
            description:
              "The mail provider mode that set up or verified the domain: `ses`, `resend`, `smtp` or `dns_only`. Null when not recorded.",
            example: "ses",
          }),
          failureReason: z.string().nullable().openapi({
            description:
              "A machine-readable code for the last verification failure, such as `claimed_elsewhere` or `dns_missing`. Null when there is none.",
            example: "dns_missing",
          }),
          sendsFromPlatform: z.boolean().openapi({
            description:
              "True while mail still goes out from the platform's own address because the domain is not verified yet.",
            example: false,
          }),
          verifiedAt: z.string().nullable().openapi({
            description:
              "When the domain was verified (ISO 8601). Null while it is not verified.",
            example: "2026-11-30T14:05:00.000Z",
          }),
          autoCheckUntil: z.string().nullable().openapi({
            description:
              "End of the 72-hour check window that the last check restart opened (ISO 8601). Null when the checks were never restarted.",
            example: "2026-12-03T14:05:00.000Z",
          }),
          /** The local parts of the addresses that send from it, as "help@". */
          localParts: z.array(z.string()).openapi({
            description:
              'The local parts of the sending addresses on this domain (not deleted), lower case with a trailing "@", sorted. An address without a stored domain link counts for the domain after its "@".',
            example: ["help@", "support@"],
          }),
        }),
      )
      .openapi({ description: "The sending domains, ordered by domain" }),
  }),
  responseDescription: "The sending domains",
  handler: async ({ db }) => {
    // ponytail: 100 domains and 1,000 sending addresses per workspace; page it if a workspace outgrows that.
    const domains = await db
      .select({
        id: emailSendingDomains.id,
        domain: emailSendingDomains.domain,
        status: emailSendingDomains.status,
        dkimSelector: emailSendingDomains.dkimSelector,
        provider: emailSendingDomains.provider,
        failureReason: emailSendingDomains.failureReason,
        verifiedAt: emailSendingDomains.verifiedAt,
        autoCheckUntil: emailSendingDomains.autoCheckUntil,
      })
      .from(emailSendingDomains)
      .orderBy(asc(emailSendingDomains.domain), asc(emailSendingDomains.id))
      .limit(100);
    const senders = await db
      .select({
        address: channelAccounts.address,
        sendingDomainId: channelAccounts.sendingDomainId,
      })
      .from(channelAccounts)
      .where(
        and(
          eq(channelAccounts.role, "sending"),
          isNull(channelAccounts.deletedAt),
        ),
      )
      .limit(1000);
    return {
      domains: domains.map((d) => {
        const parts = new Set<string>();
        for (const { address, sendingDomainId } of senders) {
          if (!address) continue;
          // An address without a stored link belongs to the domain after its @.
          const linked = sendingDomainId
            ? sendingDomainId === d.id
            : address.slice(address.lastIndexOf("@") + 1).toLowerCase() ===
              d.domain.toLowerCase();
          const part = linked ? localPart(address) : null;
          if (part) parts.add(part);
        }
        return {
          id: d.id,
          domain: d.domain,
          status: d.status,
          dkimSelector: d.dkimSelector,
          provider: d.provider,
          failureReason: d.failureReason,
          sendsFromPlatform: !(
            d.status === "verified" && d.verifiedAt !== null
          ),
          verifiedAt: d.verifiedAt?.toISOString() ?? null,
          autoCheckUntil: d.autoCheckUntil?.toISOString() ?? null,
          localParts: [...parts].sort(),
        };
      }),
    };
  },
});

export default apiRouter<BaseVariables & { workspaceId: string }>().openapi(
  ...list,
);
