type Row = Record<string, unknown>;
type Sanitizer = (row: Row, mapTask: (id: string) => string) => void;

function resetActiveSyncOperation(row: Row) {
  if (!["queued", "running", "retry_wait"].includes(String(row.state))) return;
  row.state = row.dispatched_at ? "uncertain" : "cancelled";
  row.cancel_requested = true;
  row.lease_token = null;
  row.lease_expires_at = null;
  row.finished_at = new Date().toISOString();
}

function resetEmailSendingDomain(row: Row) {
  row.status = "pending";
  row.verified_at = null;
  row.provider = null;
  row.provider_region = null;
  row.provider_ref = null;
  row.failure_reason = null;
  row.failing_since = null;
  row.last_checked_at = null;
  row.auto_check_until = null;
  row.pending_signing_key = null;
}

function sanitizeVerifiedReleaseRow(row: Row, mapTask: (id: string) => string) {
  if (row.task_ids !== undefined && row.task_ids !== null) {
    if (
      !Array.isArray(row.task_ids) ||
      !row.task_ids.every((id) => typeof id === "string")
    ) {
      throw new Error("verified_releases.task_ids must be an array of strings");
    }
    row.task_ids = [...new Set(row.task_ids.map(mapTask))];
  }
  row.shipped_refs = [];
}

const TABLE_SANITIZERS: Record<string, Sanitizer> = {
  integration_sync_operations: resetActiveSyncOperation,
  webhooks: (row) => {
    row.status = "disabled";
    if (row.secret == null) row.secret = "";
  },
  integrations: (row) => {
    row.status = "paused";
  },
  connectors: (row) => {
    row.enabled = false;
  },
  portal_invites: (row) => {
    row.token_hashes = [];
    if (row.status === "pending") row.status = "expired";
  },
  workflows: (row) => {
    if (row.status === "live") row.status = "paused";
  },
  workflow_runs: (row) => {
    if (!["running", "waiting"].includes(String(row.state))) return;
    row.state = "interrupted";
    row.ended_at = new Date().toISOString();
  },
  assistant_pending_actions: (row) => {
    row.approval_token_hash = null;
    if (["proposed", "approved"].includes(String(row.status))) {
      row.status = "expired";
    }
  },
  verified_releases: sanitizeVerifiedReleaseRow,
  email_sending_domains: resetEmailSendingDomain,
  channel_accounts: (row) => {
    row.config = {};
  },
};

/** Sanitize table-specific operational & security fields during workspace archive import. */
export function sanitizeImportedTableRow(
  name: string,
  row: Row,
  mapTask: (id: string) => string,
) {
  TABLE_SANITIZERS[name]?.(row, mapTask);
}
