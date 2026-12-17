import { z } from "zod";
import DOMPurify from "dompurify";
import type { ListUsersResponse } from "../../api/team/list-users";

// TanStack Router decodes numeric and boolean query strings before validation.
const scalar = z
  .union([z.string(), z.number(), z.boolean()])
  .optional()
  .catch(undefined);
export const composeSearchFields = {
  compose: scalar,
  to: z.string().optional().catch(undefined),
  subject: scalar,
  body: scalar,
};
type Customer = ListUsersResponse["items"][number];

export function composeLink(search: Record<string, unknown>) {
  if (!new Set<unknown>(["", true, "true", 1, "1"]).has(search.compose))
    return undefined;
  const value = (key: string) =>
    typeof search[key] === "string" ||
    typeof search[key] === "number" ||
    typeof search[key] === "boolean"
      ? String(search[key])
      : "";
  const clean = DOMPurify.sanitize(
    value("body").replace(/<br\s*\/?>|<\/(?:p|div|li)>/gi, "\n"),
    { ALLOWED_TAGS: [], ALLOWED_ATTR: [], RETURN_DOM_FRAGMENT: true },
  );
  return {
    to: /[\r\n\0]/.test(value("to")) ? "" : value("to").trim(),
    subject: value("subject")
      .replace(/[\r\n\0]+/g, " ")
      .trim(),
    body: clean.textContent?.trim() ?? "",
  };
}

export function composeRecipient(customers: Customer[], address: string) {
  if (!address || !address.includes("@")) return null;
  const matches = customers.filter(
    (item) =>
      !item.isLead &&
      !item.blockedAt &&
      (item.contactEmail ?? item.email)?.toLowerCase() ===
        address.toLowerCase(),
  );
  return matches.length === 1 ? matches[0]! : null;
}
