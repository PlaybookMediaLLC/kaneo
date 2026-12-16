import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useGetPost } from "../../../hooks/team/use-get-post";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { TeamStateView } from "../../../team/team-state-view";
import { MarkdownContent } from "../../../ui/markdown-content";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
} from "../../../ui/upstream";

export interface RequestPreviewProps {
  id: string;
  close: () => void;
}

export function RequestPreview({ id, close }: RequestPreviewProps) {
  const { workspaceId, viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const query = useGetPost({ param: { workspaceId, postId: id } }, viewer);
  const post = query.error ? undefined : query.data;
  return (
    <Sheet
      open
      onOpenChange={(open) => {
        if (!open) close();
      }}
    >
      <SheetContent className="transition-none">
        <SheetHeader>
          <SheetTitle className="pe-8 [overflow-wrap:anywhere]">
            {post?.title ?? t("team.desk.preview")}
          </SheetTitle>
        </SheetHeader>
        <SheetPanel>
          <TeamStateView
            loading={query.isLoading}
            problem={query.error}
            onRetry={() => void query.refetch()}
          >
            {post && (
              <div className="grid gap-5">
                <div className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground">
                  {post.authorName}
                  <span>{t("team.home.votes", { count: post.voteCount })}</span>
                  <span>
                    {t("team.desk.comments")} {post.commentCount}
                  </span>
                </div>
                <MarkdownContent customer content={post.content} />
                <Link
                  className="text-sm font-medium text-muted-foreground hover:text-foreground hover:underline"
                  to={teamHref(workspaceId, "/posts/" + id)}
                >
                  {t("team.desk.full")}
                </Link>
              </div>
            )}
          </TeamStateView>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
