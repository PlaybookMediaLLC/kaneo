import { githubRetryAt } from "../github/utils/restore-retry";

type FailureShape = {
  status?: unknown;
  response?: { status?: unknown };
  name?: unknown;
  code?: unknown;
};

const AUTH_STATUSES = new Set([401, 403]);
const NOT_FOUND_STATUSES = new Set([404, 410]);
const TIMEOUT_NAMES = new Set(["TimeoutError", "AbortError"]);
const NETWORK_CODES = new Set([
  "ECONNRESET",
  "ECONNREFUSED",
  "ENOTFOUND",
  "EAI_AGAIN",
]);

function extractHttpStatus(failure: FailureShape | null): number | undefined {
  const raw = failure?.status ?? failure?.response?.status;
  return typeof raw === "number" &&
    Number.isInteger(raw) &&
    raw >= 400 &&
    raw < 600
    ? raw
    : undefined;
}

function classifyNetworkFailure(failure: FailureShape | null) {
  if (
    (typeof failure?.name === "string" && TIMEOUT_NAMES.has(failure.name)) ||
    failure?.code === "ETIMEDOUT"
  )
    return "timeout";
  if (typeof failure?.code === "string" && NETWORK_CODES.has(failure.code))
    return "network";
  return "unexpected";
}

// Provider errors may contain tokens, URLs and private issue bodies. Log
// only the caller's stage and fixed categories derived from the failure.
export function issueSyncFailure(error: unknown, stage: string) {
  const failure = error as FailureShape | null;
  const status = extractHttpStatus(failure);
  const retryAt = githubRetryAt(error);
  if (retryAt || status === 429)
    return { stage, category: "rate_limit", status, retryAt };
  if (status !== undefined && AUTH_STATUSES.has(status))
    return { stage, category: "authorization", status };
  if (status !== undefined && NOT_FOUND_STATUSES.has(status))
    return { stage, category: "not_found", status };
  if (status) return { stage, category: "provider", status };
  return { stage, category: classifyNetworkFailure(failure) };
}
