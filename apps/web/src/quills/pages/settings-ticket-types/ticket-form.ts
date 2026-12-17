import { z } from "zod";
import type { ListTicketTypesResponse } from "../../api/team/list-ticket-types";
import type { ListTicketStatusesResponse } from "../../api/team/list-ticket-statuses";

export type TicketType = ListTicketTypesResponse["items"][number];
export type TicketStatus = ListTicketStatusesResponse["items"][number];
export type FormField = TicketType["fields"][number];
export type FieldDraft = FormField & { row: string };

export const stages = [
  "received",
  "in_progress",
  "awaiting_requester",
  "resolved",
] as const;
export function moveRow<T>(rows: T[], from: number, to: number) {
  if (from < 0 || to < 0 || from >= rows.length || to >= rows.length)
    return rows;
  const copy = [...rows];
  copy.splice(to, 0, ...copy.splice(from, 1));
  return copy;
}
export function fieldsToSave(rows: FieldDraft[]): FormField[] {
  return rows.map(
    ({ key, label, type, required, visibleToCustomer, options }, order) => ({
      key,
      label,
      type,
      required,
      visibleToCustomer,
      order,
      ...(type === "select"
        ? {
            options:
              options?.map((value) => value.trim()).filter(Boolean) ?? [],
          }
        : {}),
    }),
  );
}

export function newField(order: number): FieldDraft {
  const row = crypto.randomUUID();
  return {
    row,
    key: "field_" + row.slice(0, 8),
    label: "",
    order,
    type: "text",
    required: false,
    visibleToCustomer: true,
  };
}

export function draftFields(item?: TicketType): FieldDraft[] {
  return [...(item?.fields ?? [])]
    .sort((a, b) => a.order - b.order)
    .map((field) => ({ ...field, row: field.key }));
}

export const typeSchema = z.object({
  name: z.string().trim().min(1).max(50),
  slug: z
    .string()
    .trim()
    .regex(/^([a-z0-9][a-z0-9_]*)?$/)
    .max(50),
  color: z.string(),
  icon: z.string().trim().max(50),
});
export type TypeInput = z.infer<typeof typeSchema>;
