// Route-module helper: framework/boundaries.test.ts checks its imports like a module that uses ../framework/define-route.
import type {
  ReleasePostNode,
  ReleaseRequesterDigest,
  ReleaseTicketNode,
} from "../integrations/work-item-graph";

/**
 * Generates an approval-pending customer-facing changelog draft grouped by board/audience.
 */
export function buildChangelogDraftMarkdown(
  version: string,
  title: string,
  shippedPosts: readonly ReleasePostNode[],
  shippedTickets: readonly ReleaseTicketNode[],
): string {
  const lines: string[] = [`# ${title || `Release ${version}`}`, ""];
  if (shippedPosts.length > 0) {
    const byBoard = new Map<string, ReleasePostNode[]>();
    for (const post of shippedPosts) {
      const list = byBoard.get(post.boardName) ?? [];
      list.push(post);
      byBoard.set(post.boardName, list);
    }
    for (const [boardName, items] of byBoard) {
      lines.push(`## ${boardName}`, "");
      for (const item of items) {
        lines.push(`- **${item.title}**`);
      }
      lines.push("");
    }
  }
  if (shippedTickets.length > 0) {
    lines.push("## Fixes & support requests", "");
    for (const ticket of shippedTickets) {
      lines.push(`- ${ticket.title}`);
    }
    lines.push("");
  }
  if (shippedPosts.length === 0 && shippedTickets.length === 0) {
    lines.push(`Release ${version} is live.`);
  }
  return lines.join("\n").trim();
}

/**
 * Builds ONE personal, consolidated message per customer quoting their own original request words
 * and summarizing every request/ticket shipped in this release.
 */
export function buildPersonalReleaseMessage(
  version: string,
  title: string,
  digest: ReleaseRequesterDigest,
  postTitlesById: ReadonlyMap<string, string>,
): { subject: string; body: string } {
  const subject = `Shipped in ${version}: ${title}`;
  const greeting = digest.displayName
    ? `Hi ${digest.displayName},`
    : "Hi there,";
  const shippedTitles = digest.postIds
    .map((id) => postTitlesById.get(id))
    .filter((t): t is string => Boolean(t));

  const parts: string[] = [
    greeting,
    "",
    `Good news — ${title} (${version}) just shipped to production.`,
  ];

  if (digest.quotedText) {
    parts.push("", `You previously asked: "${digest.quotedText}"`);
  }

  if (shippedTitles.length === 1) {
    parts.push("", `Your request "${shippedTitles[0]}" is now live.`);
  } else if (shippedTitles.length > 1) {
    parts.push(
      "",
      "These requests you followed are now live:",
      ...shippedTitles.map((t) => `- ${t}`),
    );
  }

  if (digest.ticketIds.length > 0) {
    parts.push(
      "",
      "We've marked your related support ticket as resolved. Reply anytime if anything still needs attention and it will reopen automatically.",
    );
  }

  return { subject, body: parts.join("\n") };
}
