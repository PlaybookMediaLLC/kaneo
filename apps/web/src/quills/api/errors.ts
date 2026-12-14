import type { PortalProblem } from "../core/types";
import { HttpError } from "../ui/upstream";
import { retryAfterAt } from "../core/retry-after";

function mapValidationError(error: HttpError, token: boolean): PortalProblem {
  // Only a path ID, or a token link's token, is wrong: the link is bad, not a form value.
  if (
    error.issues?.length &&
    error.issues.every(
      (issue) =>
        issue.path.startsWith("params.") ||
        (token && /(?:^|\.)token$/.test(issue.path)),
    )
  )
    return { kind: token ? "gone" : "notFound" };
  return {
    kind: "invalid",
    // The API's issue text is zod's English: keep its code and bounds, and the form translates them.
    issues: error.issues?.map((issue) => ({
      // The API puts the request part first ("body.title"). A form field is "title".
      path: issue.path.replace(/^(?:body|query|params)\./, ""),
      ...(typeof issue.code === "string" && { code: issue.code }),
      ...(typeof issue.origin === "string" && { origin: issue.origin }),
      ...(typeof issue.minimum === "number" && { minimum: issue.minimum }),
      ...(typeof issue.maximum === "number" && { maximum: issue.maximum }),
    })),
  };
}

function mapHttpError(
  error: HttpError,
  response: Response,
  target: "record" | "collection" | "teammate",
  token: boolean,
): PortalProblem {
  if (error.status === 401) return { kind: "authRequired" };
  if (error.status === 403)
    return { kind: target === "record" ? "notFound" : "noAccess" };
  if (error.status === 404) return { kind: token ? "gone" : "notFound" };
  if (error.status === 410) return { kind: "gone" };
  if (error.status === 409) return { kind: "conflict" };
  if (error.status === 429)
    return {
      kind: "rateLimited",
      retryAt: retryAfterAt(response.headers.get("retry-after")),
    };
  if (
    error.status === 422 ||
    (error.status === 400 && error.code === "VALIDATION_ERROR")
  )
    return mapValidationError(error, token);
  return { kind: "failed" };
}

function structuredTeammateDetail(error: HttpError): string {
  return (error.status === 400 && error.code === "BAD_REQUEST") ||
    (error.status === 409 && error.code === "CONFLICT") ||
    (error.status === 502 && error.code === "BAD_GATEWAY")
    ? error.message.trim()
    : "";
}

// A portal 403 on a record hides the record. A teammate 403 is a denied action.
export async function toPortalProblem(
  response: Response,
  target: "record" | "collection" | "teammate" = "record",
  token = false,
  includeDetail = false,
): Promise<PortalProblem> {
  const error = await HttpError.fromResponse(response);
  const problem = mapHttpError(error, response, target, token);
  if (!includeDetail || target !== "teammate") return problem;
  const detail = structuredTeammateDetail(error);
  return detail ? { ...problem, detail } : problem;
}

/**
 * Like `toPortalProblem(response, "teammate", false)`, plus the API's structured message on
 * 400 BAD_REQUEST, 409 CONFLICT, and 502 BAD_GATEWAY responses (such as SSRF blocks, missing
 * encryption key, or unreachable remote MCP servers). Never surfaces 500 or unstructured text.
 */
export async function toDetailedTeammateProblem(
  response: Response,
): Promise<PortalProblem> {
  return toPortalProblem(response, "teammate", false, true);
}

export function networkPortalProblem(): PortalProblem {
  return { kind: "failed" };
}
