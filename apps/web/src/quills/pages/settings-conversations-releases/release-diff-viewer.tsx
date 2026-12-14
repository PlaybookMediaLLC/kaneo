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

const DIFF_CHANGE_KINDS = [
  {
    field: "added",
    prefix: "add",
    variant: "success",
    labelKey: "qa-releases.releases.diff.added",
  },
  {
    field: "changed",
    prefix: "chg",
    variant: "warning",
    labelKey: "qa-releases.releases.diff.changed",
  },
  {
    field: "removed",
    prefix: "rem",
    variant: "error",
    labelKey: "qa-releases.releases.diff.removed",
  },
] as const;

type DiffEntry = string | { id: string; label?: string };

interface DiffSectionLike {
  added: ReadonlyArray<DiffEntry>;
  removed: ReadonlyArray<DiffEntry>;
  changed: ReadonlyArray<DiffEntry>;
  labels?: Record<string, string>;
}

function resolveDiffEntry(
  entry: DiffEntry,
  labels?: Record<string, string>,
): { id: string; display: string; hasHumanLabel: boolean } {
  if (typeof entry === "string") {
    const mapped = labels?.[entry]?.trim();
    return {
      id: entry,
      display: mapped || entry,
      hasHumanLabel: Boolean(mapped && mapped !== entry),
    };
  }
  const label = entry.label?.trim() || labels?.[entry.id]?.trim();
  return {
    id: entry.id,
    display: label || entry.id,
    hasHumanLabel: Boolean(label && label !== entry.id),
  };
}

function flattenSectionBadges(section: DiffSectionLike) {
  return DIFF_CHANGE_KINDS.flatMap((kind) =>
    section[kind.field].map((raw) => ({
      ...resolveDiffEntry(raw, section.labels),
      prefix: kind.prefix,
      variant: kind.variant,
      labelKey: kind.labelKey,
    })),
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
        {!loading && !problem ? (
          <p className="text-xs text-muted-foreground">
            {baseVersionLabel
              ? t("qa-releases.releases.diff.vsBase", {
                  base: baseVersionLabel,
                })
              : t("qa-releases.releases.diff.vsEmpty")}
          </p>
        ) : null}
      </div>
      <TeamStateView loading={loading} problem={problem} onRetry={onRetry}>
        {!diff || !diff.hasChanges ? (
          <p className="rounded-lg border border-border px-3 py-2 text-xs text-muted-foreground">
            {t("qa-releases.releases.diff.noChanges")}
          </p>
        ) : (
          <div className="space-y-2">
            {DIFF_SECTIONS.map((key) => {
              const badges = flattenSectionBadges(diff[key] as DiffSectionLike);
              if (badges.length === 0) return null;
              return (
                <div
                  key={key}
                  className="space-y-1.5 rounded-lg border border-border p-3"
                >
                  <p className="text-xs font-medium text-foreground">
                    {t(DIFF_SECTION_KEY[key])}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {badges.map((item) => (
                      <Badge
                        key={`${item.prefix}-${item.id}`}
                        variant={item.variant}
                        title={item.hasHumanLabel ? item.id : undefined}
                        className={item.hasHumanLabel ? undefined : "font-mono"}
                      >
                        {`${t(item.labelKey)}: ${item.display}`}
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
