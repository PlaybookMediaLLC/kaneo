export const EXTRA_RESOURCE_LABELS: Record<string, string> = {
  shared_item: "Shared items",
};

export const EXTRA_PERMISSION_LABELS: Record<
  string,
  { label: string; description: string }
> = {
  "task:comment": {
    label: "Comment on tasks",
    description:
      "Post, edit, and delete own comments on tasks without broader task edit permissions.",
  },
  "shared_item:read": {
    label: "View shared items",
    description:
      "View tasks, feedback posts, tickets, and conversations explicitly shared with this member.",
  },
  "shared_item:comment": {
    label: "Comment on shared items",
    description: "Post comments and internal notes on explicitly shared items.",
  },
};
