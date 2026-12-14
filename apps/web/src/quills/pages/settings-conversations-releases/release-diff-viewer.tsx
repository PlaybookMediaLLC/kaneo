import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import { Badge } from "../../ui/upstream";
import type { DiffAssistantReleaseResponse } from "./release-types";

export interface ReleaseDiffViewerProps {
  diff: DiffAssistantReleaseResponse | undefined;
  baseVersionLabel: string | null;
  loading: boolean;
  problem: PortalProblem | null;
  onRetry: () => void;
}

const DIFF_SECTIONS = [
  "skills",
  "guidanceRules",
  "declineTopics",
  "channelConfigs",
  "assistantSettings",
] as const;

type DiffSectionKey = (typeof DIFF_SECTIONS)[number];

const DIFF_SECTION_KEY: Record<DiffSectionKey, string> = {
  skills: "qa-releases.releases.diff.sections.skills",
  guidanceRules: "qa-releases.releases.diff.sections.guidanceRules",
  declineTopics: "qa-releases.releases.diff.sections.declineTopics",
  channelConfigs: "qa-releases.releases.diff.sections.channelConfigs",
  assistantSettings: "qa-releases.releases.diff.sections.assistantSettings",
};

export function ReleaseDiffViewer({
  diff,
  baseVersionLabel,
  loading,
  problem,
  onRetry,
}: ReleaseDiffViewerProps) {
  const { t } = useTranslation("quills");

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-medium text-foreground">
          {t("qa-releases.releases.diff.title")}
        </p>
        <p className="text-xs text-muted-foreground">
          {baseVersionLabel
            ? t("qa-releases.releases.diff.vsBase", {
                base: baseVersionLabel,
              })
            : t("qa-releases.releases.diff.vsEmpty")}
        </p>
      </div>
      <TeamStateView loading={loading} problem={problem} onRetry={onRetry}>
        {!diff || !diff.hasChanges ? (
          <p className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
            {t("qa-releases.releases.diff.noChanges")}
          </p>
        ) : (
          <div className="space-y-2">
            {DIFF_SECTIONS.map((key) => {
              const section = diff[key];
              const count =
                section.added.length +
                section.removed.length +
                section.changed.length;
              if (count === 0) return null;
              return (
                <div
                  key={key}
                  className="space-y-1.5 rounded-lg border border-border p-3"
                >
                  <p className="text-xs font-medium text-foreground">
                    {t(DIFF_SECTION_KEY[key])}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {section.added.map((item) => (
                      <Badge
                        key={`add-${item}`}
                        variant="success"
                        className="font-mono"
                      >
                        {`${t("qa-releases.releases.diff.added")}: ${item}`}
                      </Badge>
                    ))}
                    {section.changed.map((item) => (
                      <Badge
                        key={`chg-${item}`}
                        variant="warning"
                        className="font-mono"
                      >
                        {`${t("qa-releases.releases.diff.changed")}: ${item}`}
                      </Badge>
                    ))}
                    {section.removed.map((item) => (
                      <Badge
                        key={`rem-${item}`}
                        variant="error"
                        className="font-mono"
                      >
                        {`${t("qa-releases.releases.diff.removed")}: ${item}`}
                      </Badge>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
