import { useTranslation } from "react-i18next";
import { Badge } from "../../ui/upstream";
import type { GetAssistantReleaseResponse } from "./release-types";

export interface ReleaseSnapshotSummaryProps {
  summary: NonNullable<GetAssistantReleaseResponse["snapshotSummary"]>;
}

export function ReleaseSnapshotSummary({
  summary,
}: ReleaseSnapshotSummaryProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="space-y-1.5">
      <p className="text-xs font-medium text-muted-foreground">
        {t("qa-releases.releases.detail.snapshotSummaryTitle")}
      </p>
      <div className="flex flex-wrap items-center gap-1.5">
        <Badge variant="outline">
          {t("qa-releases.releases.detail.skillsCount", {
            count: summary.skillCount,
          })}
        </Badge>
        <Badge variant="outline">
          {t("qa-releases.releases.detail.guidanceCount", {
            count: summary.guidanceRuleCount,
          })}
        </Badge>
        <Badge variant="outline">
          {t("qa-releases.releases.detail.declineCount", {
            count: summary.declineTopicCount,
          })}
        </Badge>
        <Badge variant="outline">
          {t("qa-releases.releases.detail.channelsCount", {
            count: summary.channelCount,
          })}
        </Badge>
      </div>
    </div>
  );
}
