import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";

export interface HelpCenterActionProblemProps {
  /** The API error of the last Help Center action, or null. */
  problem: PortalProblem | null;
}

const problemKeys: Partial<Record<PortalProblem["kind"], string>> = {
  noAccess: "team-help-center.problem.noAccess",
  conflict: "team-help-center.problem.conflict",
  invalid: "team-help-center.problem.invalid",
  notFound: "team-help-center.problem.notFound",
  rateLimited: "team-help-center.problem.rateLimited",
};

/** Displays an accessible error alert when a Help Center mutation is refused or fails. */
export function HelpCenterActionProblem({
  problem,
}: HelpCenterActionProblemProps) {
  const { t } = useTranslation("quills");
  if (!problem) return null;
  const fallback = t(
    problemKeys[problem.kind] ?? "team-help-center.problem.failed",
  );
  const issueText = problem.issues?.[0]?.message;
  const text =
    problem.kind === "invalid" || problem.kind === "conflict"
      ? issueText || fallback
      : fallback;
  return (
    <p role="alert" className="text-sm text-destructive">
      {text}
    </p>
  );
}
