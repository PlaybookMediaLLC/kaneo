import { useTranslation } from "react-i18next";
import { Badge, StatusBadge, type StatusTone } from "../../ui/upstream";
import type { AssistantReleaseSummary } from "./release-types";

export interface ReleaseStatusSlotProps {
  label: string;
  tone: StatusTone;
  release: AssistantReleaseSummary | null;
  emptyText: string;
}

export function ReleaseStatusSlot({
  label,
  tone,
  release,
  emptyText,
}: ReleaseStatusSlotProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="space-y-1 rounded-lg border border-border p-3">
      <div className="flex items-center justify-between gap-2">
        <StatusBadge tone={release ? tone : "neutral"}>{label}</StatusBadge>
        {release ? (
          <Badge variant="outline" className="font-mono">
            {t("qa-releases.releases.banner.versionBadge", {
              version: release.version,
            })}
          </Badge>
        ) : null}
      </div>
      <p className="text-xs text-muted-foreground">
        {release ? release.name : emptyText}
      </p>
    </div>
  );
}
