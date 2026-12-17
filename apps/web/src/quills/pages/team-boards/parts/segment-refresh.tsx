import { useTranslation } from "react-i18next";
import type { ListSegmentsResponse } from "../../../api/team/list-segments";
import { relativeTime } from "../../../core/relative-time";
import { useUpdateSegment } from "../../../hooks/team/use-update-segment";
import { useTeamRuntime } from "../../../team/runtime";
import { SettingSelect } from "../../../ui/setting-select";

export interface SegmentRefreshProps {
  segment: Pick<
    ListSegmentsResponse["segments"][number],
    | "id"
    | "name"
    | "memberCount"
    | "lastEvaluatedAt"
    | "evaluationStatus"
    | "evaluationInterval"
  >;
  editable: boolean;
}

const warnings = {
  invalid_rules: "boards.segments.invalidRules",
  too_large: "boards.segments.tooLarge",
  failed: "boards.segments.failed",
} as const;
const periods = ["15m", "1h", "6h", "24h", "off"] as const;
const labels = {
  "15m": "boards.segments.quarterHour",
  "1h": "boards.segments.hour",
  "6h": "boards.segments.sixHours",
  "24h": "boards.segments.day",
  off: "boards.segments.off",
} as const;

export function SegmentRefresh({ segment, editable }: SegmentRefreshProps) {
  const { t, i18n } = useTranslation("quills");
  const { viewer, permissions, permissionsLoading, workspaceId } =
    useTeamRuntime();
  const update = useUpdateSegment(viewer);
  const status = segment.evaluationStatus;
  const interval = segment.evaluationInterval;
  if (!interval) return null;
  const at = segment.lastEvaluatedAt;
  return (
    <div className="ms-6 flex flex-wrap items-center justify-between gap-2 text-sm">
      <div className="text-muted-foreground">
        <span className="me-2">
          {t("boards.segments.members", { count: segment.memberCount })}
        </span>
        {at ? (
          <time
            dateTime={at}
            title={new Date(at).toLocaleString(i18n.language)}
          >
            {t("boards.segments.updated", {
              time: relativeTime(at, i18n.language),
            })}
          </time>
        ) : (
          t("boards.segments.notEvaluated")
        )}
        {status && status !== "ok" && (
          <p className="text-warning-foreground">{t(warnings[status])}</p>
        )}
      </div>
      {editable && permissions.manageSettings && !permissionsLoading ? (
        <SettingSelect
          label={t("boards.segments.frequency", { name: segment.name })}
          value={interval}
          options={periods.map((value) => ({ value, label: t(labels[value]) }))}
          onValueChange={async (evaluationInterval) => {
            await update.mutateAsync({
              param: { workspaceId, segmentId: segment.id },
              json: { evaluationInterval },
            });
          }}
        />
      ) : (
        <span className="me-2">{t(labels[interval])}</span>
      )}
    </div>
  );
}
