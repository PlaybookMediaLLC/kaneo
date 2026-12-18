import { ChevronLeft } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../../core/types";
import { TeamStateView } from "../../../team/team-state-view";
import { IconButton } from "../../../ui/inbox/icon-button";

export interface ArticleLoadingStateProps {
  loading: boolean;
  problem: PortalProblem | null;
  onBack: () => void;
  onRetry: () => void;
}

/** Loading and error shell shown while an existing Help Center article is fetched. */
export function ArticleLoadingState(props: ArticleLoadingStateProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-4 px-3 py-2">
      <IconButton
        label={t("team-help-center.editor.back")}
        onClick={props.onBack}
      >
        <ChevronLeft aria-hidden="true" />
      </IconButton>
      <div className="mx-auto w-full max-w-3xl px-3">
        <TeamStateView
          loading={props.loading}
          problem={props.problem}
          onRetry={props.onRetry}
        >
          {null}
        </TeamStateView>
      </div>
    </div>
  );
}
