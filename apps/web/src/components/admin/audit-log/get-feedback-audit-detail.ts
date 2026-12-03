type Translate = (key: string, values?: Record<string, unknown>) => string;

const readText = (value: unknown): string | null =>
  typeof value === "string" && value.trim() !== "" ? value.trim() : null;

const readPersonLabel = (value: unknown): string | null => {
  if (!value || typeof value !== "object") return null;
  const person = value as Record<string, unknown>;
  return readText(person.name) ?? readText(person.email) ?? readText(person.id);
};

const OWNER_TRANSFER_ACTIONS = new Set([
  "workspace.owner_transferred",
  "workspace.owner_transfer_initiated",
  "workspace.owner_transfer_accepted",
  "workspace.owner_transfer_declined",
  "workspace.owner_transfer_canceled",
]);

/** Format `previousOwner -> newOwner` when present, falling back to `member`. */
export function getOwnerTransferDetail(
  metadata: Record<string, unknown>,
  t: Translate,
): string | null {
  const from = readPersonLabel(metadata.previousOwner);
  const to = readPersonLabel(metadata.newOwner);
  if (from && to) {
    return t("settings:adminAuditLog.details.change", { from, to });
  }
  return to ?? from ?? readPersonLabel(metadata.member);
}

function formatStructuralSummary(
  metadata: Record<string, unknown>,
): string | null {
  const parts: string[] = [];
  const keys = [
    "integrationType",
    "providerName",
    "slug",
    "channel",
    "kind",
    "format",
    "status",
    "canonicalPostId",
    "keyId",
  ];
  for (const key of keys) {
    const value = readText(metadata[key]);
    if (value) parts.push(value);
  }
  return parts.length > 0 ? parts.join(" · ") : null;
}

/** Detail formatter for feedback.* and workspace.owner_transfer_* entries. */
export function getExtendedAuditEntryDetail(
  action: string,
  metadata: Record<string, unknown>,
  t: Translate,
): string | null {
  if (OWNER_TRANSFER_ACTIONS.has(action)) {
    return getOwnerTransferDetail(metadata, t);
  }
  if (action === "api_key.created") {
    return readText(metadata.keyName) ?? readText(metadata.name);
  }
  if (!action.startsWith("feedback.")) return null;

  const fields = readText(metadata.fields);
  if (fields) {
    return t("settings:adminAuditLog.details.fields", {
      fields: fields.split(",").join(", "),
    });
  }
  if (metadata.requireApproval !== undefined) {
    return t("settings:adminAuditLog.details.moderationApproval", {
      mode: String(metadata.requireApproval),
    });
  }
  return formatStructuralSummary(metadata);
}
