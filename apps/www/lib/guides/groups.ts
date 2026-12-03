import { type Guide, guideList, guides } from "./index";

export type GuideGroup = {
  id: string;
  title: string;
  /** Short name for the section bar and the label on each card. */
  label: string;
  guides: Guide[];
};

const groups: { id: string; title: string; label: string; slugs: string[] }[] =
  [
    {
      id: "support-and-product-apart",
      title: "The problem: support and product apart",
      label: "The problem",
      slugs: [
        "why-customer-requests-get-lost",
        "turn-support-conversations-into-product-feedback",
        "tell-customers-when-their-request-ships",
        "how-many-support-tools-do-you-need",
      ],
    },
    {
      id: "choosing-support-software",
      title: "Choosing support software",
      label: "Choosing software",
      slugs: ["shared-inbox-for-small-teams", "ai-customer-support-pricing"],
    },
    {
      id: "running-support",
      title: "Running support",
      label: "Running support",
      slugs: [
        "how-to-set-up-a-help-center",
        "ai-support-agent-on-your-own-docs",
        "connect-support-to-engineering",
        "support-metrics-for-product-teams",
      ],
    },
    {
      id: "feedback-and-roadmap",
      title: "Feedback, roadmap and changelog",
      label: "Feedback and roadmap",
      slugs: [
        "customer-feedback-board",
        "prioritize-feature-requests",
        "public-roadmap",
        "changelog-that-notifies-customers",
        "close-the-feedback-loop",
      ],
    },
    {
      id: "projects",
      title: "Projects",
      label: "Projects",
      slugs: ["github-issues-kanban-board"],
    },
  ];

const grouped = new Set(groups.flatMap((group) => group.slugs));
const ungrouped = guideList.filter((guide) => !grouped.has(guide.slug));

export const guideGroups: GuideGroup[] = [
  ...groups.map(({ id, title, label, slugs }) => ({
    id,
    title,
    label,
    guides: slugs.flatMap((slug) => (guides[slug] ? [guides[slug]] : [])),
  })),
  ...(ungrouped.length > 0
    ? [
        {
          id: "more-guides",
          title: "More guides",
          label: "More guides",
          guides: ungrouped,
        },
      ]
    : []),
];
