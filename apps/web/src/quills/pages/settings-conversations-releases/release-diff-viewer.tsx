import { useTranslation } from "react-i18next";
import type { DiffAssistantReleaseResponse } from "../../api/team/assistant-releases";
import type { PortalProblem } from "../../core/types";
import { TeamStateView } from "../../team/team-state-view";
import { Badge } from "../../ui/upstream";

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

function DiffSectionBlock({
  sectionKey,
  section,
}: {
  sectionKey: DiffSectionKey;
  section: { added: string[]; removed: string[]; changed: string[] };
}) {
  const { t } = useTranslation("quills");
  const count =
    section.added.length + section.removed.length + section.changed.length;
  if (count === 0) return null;

  return (
    <div className="space-y-1.5 rounded-lg border border-border p-3">
      <p className="text-xs font-medium text-foreground">
        {t(`qa-releases.releases.diff.sections.${sectionKey}`)}
      </p>
      <div className="flex flex-wrap gap-1.5">
        {section.added.map((item) => (
          <Badge key={`add-${item}`} variant="success" className="font-mono">
            + {item}
          </Badge>
        ))}
        {section.changed.map((item) => (
          <Badge key={`chg-${item}`} variant="warning" className="font-mono">
            ~ {item}
          </Badge>
        ))}
        {section.removed.map((item) => (
          <Badge key={`rem-${item}`} variant="error" className="font-mono">
            - {item}
          </Badge>
        ))}
      </div>
    </div>
  );
}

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
            {DIFF_SECTIONS.map((key) => (
              <DiffSectionBlock
                key={key}
                sectionKey={key}
                section={diff[key]}
              />
            ))}
          </div>
        )}
      </TeamStateView>
    </div>
  );
}
