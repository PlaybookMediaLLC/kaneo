import { Package } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { AssistantReleaseSummary } from "../../api/team/assistant-releases";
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
  EVAL_GATE_TONE,
  RELEASE_STATUS_TONE,
  resolveEvalGateState,
  type KnownEvalRun,
} from "./release-helpers";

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
          <SettingsEmpty
            icon={<Package aria-hidden="true" />}
            title={t("qa-releases.releases.list.emptyTitle")}
            description={t("qa-releases.releases.list.emptyDescription")}
          />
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
                  title={`v${release.version} · ${release.name}`}
                  description={t("qa-releases.releases.list.digestShort", {
                    digest: release.snapshotDigest.slice(0, 12),
                  })}
                  badge={
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge tone={RELEASE_STATUS_TONE[release.status]}>
                        {t(`qa-releases.releases.statuses.${release.status}`)}
                      </StatusBadge>
                      {release.rolloutPercent > 0 ? (
                        <Badge variant="outline" className="tabular-nums">
                          {t("qa-releases.releases.list.rolloutBadge", {
                            percent: release.rolloutPercent,
                          })}
                        </Badge>
                      ) : null}
                      <StatusBadge tone={EVAL_GATE_TONE[evalState]}>
                        {t(`qa-releases.releases.evalGate.${evalState}`)}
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
