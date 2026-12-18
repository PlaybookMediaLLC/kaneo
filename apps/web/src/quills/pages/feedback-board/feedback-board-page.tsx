import { useBoardDirectory } from "./use-board-directory";
import { useSearchPatch } from "../../core/use-search-patch";
import { useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import type { FeedbackStage } from "../../core/feedback-stages";
import { portalProduct, portalHref } from "../../core/portal-href";
import { useFindPortalSimilarPosts } from "../../hooks/feedback/use-find-portal-similar-posts";
import { useListPortalPosts } from "../../hooks/feedback/use-list-portal-posts";
import { useSetPortalVote } from "../../hooks/feedback/use-set-portal-vote";
import { FeedbackComposer } from "../../portal/feedback-composer";
import { HelpSuggestions } from "../../portal/help-suggestions";
import { usePortalRuntime } from "../../portal/runtime";
import { SimilarRequests } from "../../portal/similar-requests";
import { BoardFilters } from "../../ui/board-filters";
import { BoardNavigation } from "../../ui/board-navigation";
import { PageFrame } from "../../ui/page-frame";
import { PortalGate } from "../../ui/portal-gate";
import { PostList } from "../../ui/post/post-list";
import { PostSort } from "../../ui/post/post-sort";
import { StateView } from "../../ui/state-view";
import { meta } from "./meta";
export interface FeedbackBoardPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}
export function FeedbackBoardPage(props: FeedbackBoardPageProps) {
  const navigate = useNavigate();
  const remember = useSearchPatch();
  const portal = usePortalRuntime();
  const { viewer } = portal;
  const boardId = props.params.boardId ?? "";
  const search =
    typeof props.search.search === "string" ? props.search.search : undefined;
  // Null follows the board's default sort, which the portal knows once the board loads.
  const [sort, setSort] = useState(
    typeof props.search.sort === "string" ? props.search.sort : null,
  );
  const [title, setTitle] = useState("");
  const [votePostId, setVotePostId] = useState<string | null>(null);
  const canLoad = !portal.accessLoading && portal.access?.granted === true;
  const workspace = canLoad ? props.workspaceId : "";
  const product = portalProduct(props.search);
  const { profile, boards, visible, statuses, stats, stage, rail } =
    useBoardDirectory({
      workspace,
      viewer,
      boardId,
      initialStage: props.search.stage,
      remember,
      product,
    });
  const board = visible?.find((item) => item.id === boardId);
  const defaultSort = board?.defaultSort ?? "votes";
  const activeSort = sort ?? defaultSort;
  const posts = useListPortalPosts(
    {
      param: { workspace: board ? workspace : "" },
      query: {
        boardId,
        search,
        stage: (stage || undefined) as FeedbackStage | undefined,
        sort: activeSort as "newest" | "oldest" | "votes" | "random",
        limit: "20",
      },
    },
    viewer,
  );
  const similar = useFindPortalSimilarPosts(
    {
      param: {
        workspace: !product && title.trim().length >= 3 ? workspace : "",
      },
      query: { title: title.trim(), limit: "5" },
    },
    viewer,
  );
  const vote = useSetPortalVote(viewer);
  return (
    <PageFrame
      hub
      titleKey="feedback.title"
      mobileAside={false}
      displayTitle={canLoad ? board?.name : undefined}
      description={board?.description || undefined}
      aside={rail ? <BoardNavigation {...rail} stats={stats.data} /> : null}
    >
      <StateView
        loading={portal.accessLoading}
        problem={portal.accessProblem}
        onRetry={portal.retryAccess}
      >
        <PortalGate
          workspaceId={props.workspaceId}
          currentPath={portalHref(props.workspaceId, `boards/${boardId}`, {
            product,
          })}
          audience={
            boards.data &&
            !profile.isLoading &&
            !board &&
            viewer.kind !== "user"
              ? "signed-in"
              : meta.audience
          }
          portalEnabled
          accessGranted={portal.access?.granted ?? false}
          signedIn={viewer.kind === "user"}
        >
          <StateView
            loading={
              boards.isLoading || statuses.isLoading || profile.isLoading
            }
            problem={
              profile.error ??
              boards.error ??
              statuses.error ??
              (boards.data && !board ? { kind: "notFound" } : null)
            }
            onRetry={() => {
              if (product) void profile.refetch();
              void boards.refetch();
              void statuses.refetch();
            }}
          >
            {board && (viewer.kind !== "user" || board.canSubmit) ? (
              <FeedbackComposer
                key={board.id}
                workspaceId={props.workspaceId}
                boards={[board]}
                defaultBoardId={board.id}
                signInReturn={{
                  path: `boards/${boardId}`,
                  search: { product },
                }}
                onTitleChange={setTitle}
              />
            ) : null}
            <SimilarRequests
              workspaceId={props.workspaceId}
              title={title}
              posts={similar.data?.items ?? []}
              stages={rail?.stages}
              canVote={(id) =>
                visible?.some((b) => b.id === id && b.canVote) ?? false
              }
            />
            {!product && (
              <HelpSuggestions workspaceId={props.workspaceId} title={title} />
            )}
            <PostSort
              sort={activeSort}
              random={defaultSort === "random"}
              filters={rail ? <BoardFilters {...rail} /> : null}
              onSortChange={(value) => {
                setSort(value);
                remember({ sort: value === defaultSort ? "" : value });
              }}
            />
            <StateView
              loading={posts.isLoading}
              problem={posts.error ?? null}
              onRetry={() => void posts.refetch()}
              rows={5}
            >
              <PostList
                product={product}
                posts={posts.data?.pages.flatMap((page) => page.items) ?? []}
                workspaceId={props.workspaceId}
                canVote={Boolean(board?.canVote) && votePostId === null}
                canLoadMore={Boolean(posts.hasNextPage)}
                loadingMore={posts.isFetchingNextPage}
                votePostId={votePostId}
                voteProblem={vote.error}
                onLoadMore={() => void posts.fetchNextPage()}
                onNavigate={(href) => void navigate({ href })}
                onRetryVote={() => {
                  vote.reset();
                  setVotePostId(null);
                }}
                onVote={async (post, voted) => {
                  setVotePostId(post.id);
                  await vote.mutateAsync({
                    param: { workspace: props.workspaceId, postId: post.id },
                    json: { voted },
                  });
                  setVotePostId(null);
                }}
              />
            </StateView>
          </StateView>
        </PortalGate>
      </StateView>
    </PageFrame>
  );
}
