export const AGENT_INTAKE_LABEL_RE = /^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,49}$/;
export const GITHUB_LOGIN_RE =
  /^[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,37}[a-zA-Z0-9])?$/;

export const AGENT_INTAKE_BRIEF_MARKER = "<!-- quills-agent-intake-brief -->";

const EMAIL_RE = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const BEARER_RE = /\b(Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi;
const TOKEN_RE =
  /\b(?:gh[pousr]_[A-Za-z0-9_]{16,}|github_pat_[A-Za-z0-9_]{20,}|sk_(?:live|test)_[A-Za-z0-9]{12,}|xox[baprs]-[A-Za-z0-9-]{10,}|AKIA[0-9A-Z]{16})\b/g;
const PHONE_RE =
  /(?<!\w)(?:\+?\d{1,3}[-.\s]?)?(?:\(\d{3}\)|\d{3})[-.\s]\d{3}[-.\s]\d{4}(?!\w)/g;
const IPV4_RE =
  /\b(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)\b/g;

export interface BriefPublicPost {
  title: string;
  boardName: string;
  voteCount: number;
}

export interface AgentIntakeBriefInput {
  taskKey: string | null;
  taskTitle: string;
  taskDescription: string | null;
  publicPosts: readonly BriefPublicPost[];
  extraContext?: string | null;
}

/** Redacts customer emails, phone numbers, credentials, and IPv4 addresses before posting to GitHub. */
export function scrubBriefPii(raw: string): string {
  return raw
    .replace(EMAIL_RE, "[redacted-email]")
    .replace(BEARER_RE, "$1 [redacted-token]")
    .replace(TOKEN_RE, "[redacted-token]")
    .replace(PHONE_RE, "[redacted-phone]")
    .replace(IPV4_RE, "[redacted-ip]");
}

/**
 * Formats the founder-approved implementation brief posted as a GitHub App `[bot]` comment.
 * Posting as a bot comment avoids overwriting `task.description` and is skipped by
 * `issue-comment-created.ts` (zero echo loop).
 */
export function buildAgentIntakeBrief(input: AgentIntakeBriefInput): string {
  const heading = input.taskKey
    ? `## Approved Agent Intake Brief (${input.taskKey})`
    : "## Approved Agent Intake Brief";
  const lines: string[] = [
    AGENT_INTAKE_BRIEF_MARKER,
    heading,
    "",
    `**Task:** ${scrubBriefPii(input.taskTitle.trim())}`,
  ];

  const desc = input.taskDescription?.trim();
  if (desc) {
    lines.push("", "### Scope", "", scrubBriefPii(desc.slice(0, 4000)));
  }

  if (input.publicPosts.length > 0) {
    lines.push("", "### Linked public customer requests", "");
    for (const post of input.publicPosts.slice(0, 20)) {
      const votes = post.voteCount === 1 ? "1 vote" : `${post.voteCount} votes`;
      lines.push(
        `- **${scrubBriefPii(post.title)}** (${scrubBriefPii(post.boardName)} · ${votes})`,
      );
    }
  }

  const extra = input.extraContext?.trim();
  if (extra) {
    lines.push("", "### Additional founder guidance", "", scrubBriefPii(extra));
  }

  lines.push(
    "",
    "---",
    "_Posted after explicit teammate approval for external GitHub agent intake._",
  );
  return lines.join("\n");
}
