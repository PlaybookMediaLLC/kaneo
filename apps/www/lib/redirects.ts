// Pages retired in Round 3 (REDESIGN_PLAN.md §3.2 B3): project-management content that brought
// searches for Jira or Gantt charts to a customer support product. Each old URL still answers,
// as a page that moves the visitor on at once (any static host) and, where the host reads
// `_redirects`, as a 301. Their source files stay unlisted in lib/comparisons and lib/guides,
// and the blog posts sit in content/retired.

const projects = "/product/projects";
const guides = "/guides";

const comparisons = [
  "jira",
  "trello",
  "linear",
  "asana",
  "clickup",
  "monday",
  "notion",
  "basecamp",
  "wrike",
  "shortcut",
  "youtrack",
  "azure-devops",
  "github-projects",
  "planka",
  "plane",
  "openproject",
  "redmine",
  "vikunja",
  "taiga",
  "huly",
  "leantime",
  "focalboard",
  "wekan",
  "kanboard",
];

// Guides about choosing a project tool land on the projects page; the rest on the guide index.
// The support guides built on open source or self-hosting went when albus stopped offering
// either; their readers land on the closest comparison or the guide index.
const supportGuides: Record<string, string> = {
  "open-source-intercom-alternatives": "/intercom-alternative",
  "self-hosted-help-desk": "/guides",
};
const toolGuides = [
  "best-open-source-project-management-software",
  "open-source-jira-alternatives",
  "self-hosted-trello-alternatives",
  "best-free-kanban-board-software",
  "project-management-tools-with-free-sso",
  "project-management-tool-for-startups",
  "project-management-for-small-teams",
  "project-management-for-software-teams",
  "it-project-management",
  "project-management-for-agencies",
  "eu-hosted-project-management-gdpr",
  "cloud-vs-on-premise-project-management",
  "gitea-project-management",
  "self-host-project-management-docker",
];
const practiceGuides = [
  "project-management-mcp-ai-agents",
  "what-is-project-planning",
  "what-is-project-scope",
  "what-is-a-project-timeline",
  "what-is-a-gantt-chart",
  "definition-of-done-checklist",
  "work-breakdown-structure",
  "what-is-kanban",
  "backlog-grooming",
  "task-dependencies",
  "kanban-vs-scrum",
  "agile-vs-scrum",
  "raci-chart",
  "how-to-prioritize-tasks",
  "moscow-prioritization",
  "project-charter",
  "scope-of-work",
  "project-life-cycle",
  "critical-path-method",
  "acceptance-criteria",
  "project-milestones",
  "project-kickoff-meeting",
];

export const retiredPosts = [
  "best-jira-alternatives",
  "best-trello-alternatives",
  "best-asana-alternatives",
  "best-monday-alternatives",
];
export const retiredCategories = [
  "alternatives",
  "evergreens",
  "product",
  "updates",
];

export const retiredComparisons: Record<string, string> = Object.fromEntries(
  comparisons.map((slug) => [slug, projects]),
);

export const retiredGuides: Record<string, string> = Object.fromEntries([
  ...toolGuides.map((slug) => [slug, projects]),
  ...practiceGuides.map((slug) => [slug, guides]),
  ...Object.entries(supportGuides),
]);

// Every retired path and where it now goes, for `_redirects` and the sitemap check.
export const redirects: Record<string, string> = {
  ...Object.fromEntries(
    comparisons.map((slug) => [`/${slug}-alternative`, projects]),
  ),
  ...Object.fromEntries(
    Object.entries(retiredGuides).map(([slug, to]) => [`/guides/${slug}`, to]),
  ),
  "/blog": guides,
  "/community": "/",
  "/plugins": "/integrations",
  "/mobile": "/features",
  "/solutions/oss": "/solutions/developer-tools",
  ...Object.fromEntries(
    retiredPosts.map((slug) => [`/blog/${slug}`, projects]),
  ),
  ...Object.fromEntries(
    retiredCategories.map((slug) => [`/blog/category/${slug}`, guides]),
  ),
};
