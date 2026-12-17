import { z } from "zod";
import type { UpdateConversationViewRequest } from "../../api/team/update-conversation-view";
import {
  conversationStatuses,
  priorities,
  type SavedView,
} from "./conversation-list";

export const filterSchema = z.object({
  status: z.enum(["any", ...conversationStatuses]),
  priority: z.enum(["any", ...priorities]),
  assignee: z.string().min(1),
  source: z.string().trim().max(32),
  sort: z.enum(["recent", "oldest", "created", "waiting", "priority"]),
  waiting: z.boolean(),
  unread: z.boolean(),
  archived: z.boolean(),
});
type Values = z.infer<typeof filterSchema>;
type Rules = NonNullable<
  UpdateConversationViewRequest["json"]["filters"]
>["rules"];

export function currentFilters(view: SavedView): Values {
  const values = Object.fromEntries(
    view.filters.rules.map(({ field, value }) => [field, value]),
  );
  return filterSchema.parse({
    status: "any",
    priority: "any",
    assignee: "any",
    source: "",
    waiting: false,
    unread: false,
    archived: false,
    ...values,
    sort: view.sort ?? "recent",
  });
}

export function updatedFilters(view: SavedView, values: Values) {
  const { sort, assignee, priority, status, source } = values;
  // The list response flattens the validated rule union. Preserve rules this form cannot edit.
  const rules = view.filters.rules.filter(
    (rule) => !Object.hasOwn(filterSchema.shape, rule.field),
  ) as Rules;
  if (status !== "any") rules.push({ field: "status", value: status });
  if (priority !== "any") rules.push({ field: "priority", value: priority });
  if (assignee !== "any") rules.push({ field: "assignee", value: assignee });
  if (source) rules.push({ field: "source", value: source });
  for (const field of ["waiting", "unread", "archived"] as const) {
    if (values[field]) rules.push({ field, value: true });
  }
  return { sort, filters: { rules } };
}
