import { Package } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  SettingsCard,
  SettingsEmpty,
  SettingsRow,
  SettingsSection,
  StatusBadge,
  cn,
} from "../../ui/upstream";
import {
  EVAL_GATE_KEY,
  EVAL_GATE_TONE,
  RELEASE_STATUS_KEY,
  RELEASE_STATUS_TONE,
  resolveEvalGateState,
  type KnownEvalRun,
} from "./release-helpers";
import type { AssistantReleaseSummary } from "./release-types";

export interface ReleaseListProps {
  releases: AssistantReleaseSummary[];
  selectedId: string | null;
  evalRunsById: Map<string, KnownEvalRun>;
  onSelect: (releaseId: string) => void;
}

export function ReleaseList({
  releases,
  selectedId,
  evalRunsById,
  onSelect,
}: ReleaseListProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsSection
      title={t("qa-releases.releases.list.title")}
      description={t("qa-releases.releases.list.description")}
    >
      <SettingsCard>
        {releases.length === 0 ? (
          <div role="status">
            <SettingsEmpty
              icon={<Package aria-hidden="true" />}
              title={t("qa-releases.releases.list.emptyTitle")}
              description={t("qa-releases.releases.list.emptyDescription")}
            />
          </div>
        ) : (
          releases.map((release) => {
            const active = release.id === selectedId;
            const evalState = resolveEvalGateState(release, evalRunsById);
            return (
              <button
                key={release.id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelect(release.id)}
                className={cn(
                  "block w-full text-left transition-colors hover:bg-muted/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active && "bg-muted/60",
                )}
              >
                <SettingsRow
                  title={t("qa-releases.releases.detail.title", {
                    version: release.version,
                    name: release.name,
                  })}
                  description={t("qa-releases.releases.list.digestShort", {
                    digest: release.snapshotDigest.slice(0, 12),
                  })}
                  badge={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone={RELEASE_STATUS_TONE[release.status]}>
                        {t(RELEASE_STATUS_KEY[release.status])}
                      </StatusBadge>
                      {release.rolloutPercent > 0 ? (
                        <Badge variant="outline" className="tabular-nums">
                          {t("qa-releases.releases.list.rolloutBadge", {
                            percent: release.rolloutPercent,
                          })}
                        </Badge>
                      ) : null}
                      <StatusBadge tone={EVAL_GATE_TONE[evalState]}>
                        {t(EVAL_GATE_KEY[evalState])}
                      </StatusBadge>
                    </div>
                  }
                />
              </button>
            );
          })
        )}
      </SettingsCard>
    </SettingsSection>
  );
}
