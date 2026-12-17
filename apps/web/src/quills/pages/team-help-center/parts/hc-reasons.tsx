import { useTranslation } from "react-i18next";
import { useListHelpCenterArticleFeedbackReasons } from "../../../hooks/team/use-list-help-center-article-feedback-reasons";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
  SheetPanel,
} from "../../../ui/upstream";
export interface HcReasonsProps {
  article: { id: string; title: string };
  days: string;
  close: () => void;
}
export function HcReasons({ article, days, close }: HcReasonsProps) {
  const { t, i18n } = useTranslation("quills");
  const { viewer, workspaceId } = useTeamRuntime();
  const query = useListHelpCenterArticleFeedbackReasons(
    {
      param: { workspaceId, articleId: article.id },
      query: { days, limit: "100" },
    },
    viewer,
  );
  const reasons = query.data?.reasons ?? [];
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{article.title}</SheetTitle>
          <SheetDescription>{t("hcInsights.reasons")}</SheetDescription>
        </SheetHeader>
        <SheetPanel>
          <TeamStateView
            loading={query.isLoading}
            problem={query.error}
            onRetry={() => void query.refetch()}
          >
            {reasons.length ? (
              <ul className="divide-y">
                {reasons.map((reason) => (
                  <li key={reason.id} className="grid gap-2 py-4 text-sm">
                    <time
                      className="text-xs text-muted-foreground"
                      dateTime={reason.createdAt}
                    >
                      {new Date(reason.createdAt).toLocaleDateString(
                        i18n.language,
                      )}
                    </time>
                    <span className="whitespace-pre-wrap break-words">
                      {reason.reason}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p role="status">{t("hcInsights.noReasons")}</p>
            )}
          </TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
