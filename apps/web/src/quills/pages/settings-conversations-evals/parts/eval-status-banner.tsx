import { ShieldAlert, ShieldCheck, ShieldQuestion } from "lucide-react";
import { useTranslation } from "react-i18next";
import { evalChannelLabelKey } from "../eval-channels";
import type { EvalRunItem } from "../eval-run.type";
import { Alert, AlertDescription, AlertTitle } from "../../../ui/upstream";

export interface EvalStatusBannerProps {
  latest: EvalRunItem | null;
}

export function EvalStatusBanner({ latest }: EvalStatusBannerProps) {
  const { t } = useTranslation("quills");

  if (!latest) {
    return (
      <Alert variant="warning" role="status">
        <ShieldQuestion aria-hidden="true" className="size-4" />
        <AlertTitle>{t("ai-studio.evals.statusNone")}</AlertTitle>
        <AlertDescription>
          {t("ai-studio.evals.statusNoneDetail")}
        </AlertDescription>
      </Alert>
    );
  }

  if (latest.passed) {
    const channelKey = evalChannelLabelKey(latest.channel);
    return (
      <Alert variant="success" role="status">
        <ShieldCheck aria-hidden="true" className="size-4" />
        <AlertTitle>{t("ai-studio.evals.statusPassed")}</AlertTitle>
        <AlertDescription>
          {t("ai-studio.evals.statusPassedDetail", {
            passed: latest.passedCases,
            total: latest.totalCases,
            channel: channelKey ? t(channelKey) : latest.channel,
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
