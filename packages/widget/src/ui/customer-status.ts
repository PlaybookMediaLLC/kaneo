const LABELS: Record<string, string> = {
  received: "Received",
  in_progress: "In progress",
  awaiting_requester: "Waiting for your reply",
  resolved: "Resolved",
};

/** Maps API snake_case customerStatus enums to readable customer-facing labels. */
export function formatCustomerStatus(status: string): string {
  return LABELS[status] ?? status.replace(/_/g, " ");
}
