import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { EvalRunItem } from "../../../api/team/eval-runs";
import { Alert, AlertDescription, AlertTitle } from "../../../ui/upstream";

export interface EvalStatusBannerProps {
  latest: EvalRunItem | null;
}

export function EvalStatusBanner({ latest }: EvalStatusBannerProps) {
  const { t } = useTranslation("quills");

  if (!latest) {
    return (
      <Alert variant="warning">
        <ShieldQuestion aria-hidden="true" className="size-4" />
        <AlertTitle>{t("ai-studio.evals.statusNone")}</AlertTitle>
        <AlertDescription>
          {t("ai-studio.evals.statusNoneDetail")}
        </AlertDescription>
      </Alert>
    );
  }

  if (latest.passed) {
    return (
      <Alert variant="success">
        <ShieldCheck aria-hidden="true" className="size-4" />
        <AlertTitle>{t("ai-studio.evals.statusPassed")}</AlertTitle>
        <AlertDescription>
          {t("ai-studio.evals.statusPassedDetail", {
            passed: latest.passedCases,
            total: latest.totalCases,
            channel: latest.channel,
          })}
        </AlertDescription>
      </Alert>
    );
  }

  return (
    <Alert variant="error">
      <ShieldAlert aria-hidden="true" className="size-4" />
      <AlertTitle>{t("ai-studio.evals.statusFailed")}</AlertTitle>
      <AlertDescription>
        {t("ai-studio.evals.statusFailedDetail", {
          passed: latest.passedCases,
          total: latest.totalCases,
        })}
      </AlertDescription>
    </Alert>
  );
}
