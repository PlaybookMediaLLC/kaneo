import { Rocket } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "../../ui/upstream";
import type { AssistantReleaseSummary } from "./release-types";

export interface ReleasePromoteButtonsProps {
  release: AssistantReleaseSummary;
  disabledReason: string | null;
  promoteDisabled: boolean;
  onPromote: (
    releaseId: string,
    targetStatus: "canary" | "live",
    rolloutPercent: 10 | 50 | 100,
  ) => void;
}

export function ReleasePromoteButtons({
  release,
  disabledReason,
  promoteDisabled,
  onPromote,
}: ReleasePromoteButtonsProps) {
  const { t } = useTranslation("quills");

  const actions: Array<{
    key: string;
    label: string;
    disabled: boolean;
    variant: "default" | "outline";
    onClick: () => void;
  }> = [
    {
      key: "canary-10",
      label: t("qa-releases.releases.detail.promoteCanary10"),
      disabled:
        promoteDisabled ||
        (release.status === "canary" && release.rolloutPercent === 10),
      variant: "outline",
      onClick: () => onPromote(release.id, "canary", 10),
    },
    {
      key: "canary-50",
      label: t("qa-releases.releases.detail.promoteCanary50"),
      disabled:
        promoteDisabled ||
        (release.status === "canary" && release.rolloutPercent === 50),
      variant: "outline",
      onClick: () => onPromote(release.id, "canary", 50),
    },
    {
      key: "live-100",
      label: t("qa-releases.releases.detail.promoteLive100"),
      disabled: promoteDisabled,
      variant: "default",
      onClick: () => onPromote(release.id, "live", 100),
    },
  ];

  return (
    <>
      {actions.map((action) => {
        const button = (
          <Button
            key={action.key}
            type="button"
            size="sm"
            variant={action.variant}
            disabled={action.disabled}
            onClick={action.onClick}
          >
            <Rocket className="size-3.5" aria-hidden="true" />
            {action.label}
          </Button>
        );
        if (!disabledReason) return button;
        return (
          <Tooltip key={action.key}>
            <TooltipTrigger asChild>
              <span className="inline-flex">{button}</span>
            </TooltipTrigger>
            <TooltipContent>{disabledReason}</TooltipContent>
          </Tooltip>
        );
      })}
    </>
  );
}
