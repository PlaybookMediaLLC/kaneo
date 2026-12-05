import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Inbox, MessageSquare, Share2, Ticket } from "lucide-react";
import { useTranslation } from "react-i18next";
import PageTitle from "@/components/page-title";
import { useAuth } from "@/components/providers/auth-provider/hooks/use-auth";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  listQuillsSharedWithMe,
  listSharedTasks,
  type QuillsSharedWithMe,
  type SharedTaskSummary,
} from "@/fetchers/task/task-shares";

export const Route = createFileRoute(
  "/_layout/_authenticated/dashboard/workspace/$workspaceId/shared",
)({
  component: SharedWithMePage,
});

function SharedTasksSection({
  workspaceId,
  tasks,
}: {
  workspaceId: string;
  tasks: SharedTaskSummary[];
}) {
  const { t } = useTranslation();
  if (tasks.length === 0) return null;
  return (
    <section className="space-y-2">
      <h2 className="font-medium text-sm text-muted-foreground">
        {t("team:sharedWithMe.tasksHeading", { defaultValue: "Tasks" })}
      </h2>
      <ul className="divide-y rounded-lg border">
        {tasks.map((item) => (
          <li key={item.id}>
            <Link
              to="/dashboard/workspace/$workspaceId/project/$projectId/task/$taskId"
              params={{
                workspaceId,
                projectId: item.projectId,
                taskId: item.taskId,
              }}
              className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-muted/50"
            >
              <div className="min-w-0">
                <p className="truncate font-medium text-sm">{item.title}</p>
                <p className="text-xs text-muted-foreground">
                  {item.projectName}
                  {item.number != null
                    ? ` · ${item.projectSlug}-${item.number}`
                    : ""}
                </p>
              </div>
              <Badge variant="secondary">
                {item.columnName || item.status}
              </Badge>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

function SharedQuillsSections({
  workspaceId,
  data,
}: {
  workspaceId: string;
  data: QuillsSharedWithMe;
}) {
  const { t } = useTranslation();
  return (
    <>
      {data.posts.length > 0 ? (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 font-medium text-sm text-muted-foreground">
            <MessageSquare className="size-3.5" aria-hidden="true" />
            {t("team:sharedWithMe.postsHeading", {
              defaultValue: "Feedback posts",
            })}
          </h2>
          <ul className="divide-y rounded-lg border">
            {data.posts.map((post) => (
              <li key={post.id}>
                <Link
                  to="/feedback/$workspaceId/posts/$postId"
                  params={{ workspaceId, postId: post.id }}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="truncate font-medium">{post.title}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.tickets.length > 0 ? (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 font-medium text-sm text-muted-foreground">
            <Ticket className="size-3.5" aria-hidden="true" />
            {t("team:sharedWithMe.ticketsHeading", {
              defaultValue: "Support tickets",
            })}
          </h2>
          <ul className="divide-y rounded-lg border">
            {data.tickets.map((ticket) => (
              <li key={ticket.id}>
                <Link
                  to="/feedback/$workspaceId/tickets/$ticketId"
                  params={{ workspaceId, ticketId: ticket.id }}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="truncate font-medium">
                    #{ticket.number} {ticket.title}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {data.conversations.length > 0 ? (
        <section className="space-y-2">
          <h2 className="flex items-center gap-1.5 font-medium text-sm text-muted-foreground">
            <Inbox className="size-3.5" aria-hidden="true" />
            {t("team:sharedWithMe.conversationsHeading", {
              defaultValue: "Conversations",
            })}
          </h2>
          <ul className="divide-y rounded-lg border">
            {data.conversations.map((conversation) => (
              <li key={conversation.id}>
                <Link
                  to="/feedback/$workspaceId/conversations/$conversationId"
                  params={{ workspaceId, conversationId: conversation.id }}
                  className="flex items-center justify-between gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted/50"
                >
                  <span className="truncate font-medium">
                    {conversation.subject || conversation.id}
                  </span>
                  <Badge variant="secondary">{conversation.status}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

const EMPTY_QUILLS: QuillsSharedWithMe = {
  posts: [],
  tickets: [],
  conversations: [],
};

function SharedWithMeStatus({
  isLoading,
  isError,
  isEmpty,
  onRetry,
}: {
  isLoading: boolean;
  isError: boolean;
  isEmpty: boolean;
  onRetry: () => void;
}) {
  const { t } = useTranslation();
  if (isLoading) {
    return (
      <div
        role="status"
        className="rounded-lg border p-8 text-center text-sm text-muted-foreground"
      >
        {t("team:sharedWithMe.loading", {
          defaultValue: "Loading shared items…",
        })}
      </div>
    );
  }
  if (isError) {
    return (
      <div
        role="alert"
        className="flex flex-col items-center gap-3 rounded-lg border border-destructive/40 p-6 text-center text-sm"
      >
        <p className="text-destructive">
          {t("team:sharedWithMe.error", {
            defaultValue: "Could not load items shared with you.",
          })}
        </p>
        <Button type="button" variant="outline" size="sm" onClick={onRetry}>
          {t("common:actions.retry", { defaultValue: "Retry" })}
        </Button>
      </div>
    );
  }
  if (!isEmpty) return null;
  return (
    <div className="rounded-lg border border-dashed p-8 text-center text-sm text-muted-foreground">
      {t("team:sharedWithMe.empty", {
        defaultValue: "Nothing has been shared with you in this workspace yet.",
      })}
    </div>
  );
}

function SharedWithMePage() {
  const { workspaceId } = Route.useParams();
  const { user: currentUser } = useAuth();
  const { t } = useTranslation();
  const enabled = Boolean(workspaceId && currentUser?.id);

  const tasksQuery = useQuery({
    queryKey: ["shared-tasks", workspaceId, currentUser?.id],
    queryFn: () => listSharedTasks(workspaceId),
    enabled,
  });
  const quillsQuery = useQuery({
    queryKey: ["quills-shared-with-me", workspaceId, currentUser?.id],
    queryFn: () => listQuillsSharedWithMe(workspaceId),
    enabled,
  });

  const sharedTasks = tasksQuery.data ?? [];
  const quillsShared = quillsQuery.data ?? EMPTY_QUILLS;
  const isLoading = !enabled || tasksQuery.isLoading || quillsQuery.isLoading;
  const isError = tasksQuery.isError || quillsQuery.isError;
  const totalCount =
    sharedTasks.length +
    quillsShared.posts.length +
    quillsShared.tickets.length +
    quillsShared.conversations.length;

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-6 px-6 py-8">
      <PageTitle
        title={t("team:sharedWithMe.pageTitle", {
          defaultValue: "Shared with me",
        })}
      />
      <header className="space-y-1">
        <h1 className="flex items-center gap-2 font-semibold text-xl">
          <Share2 className="size-5 text-muted-foreground" aria-hidden="true" />
          {t("team:sharedWithMe.title", { defaultValue: "Shared with me" })}
        </h1>
        <p className="text-sm text-muted-foreground">
          {t("team:sharedWithMe.subtitle", {
            defaultValue:
              "Tasks, feedback posts, tickets, and conversations explicitly shared with you in this workspace.",
          })}
        </p>
      </header>
      <SharedWithMeStatus
        isLoading={isLoading}
        isError={isError}
        isEmpty={totalCount === 0}
        onRetry={() => {
          void tasksQuery.refetch();
          void quillsQuery.refetch();
        }}
      />
      <SharedTasksSection workspaceId={workspaceId} tasks={sharedTasks} />
      <SharedQuillsSections workspaceId={workspaceId} data={quillsShared} />
    </div>
  );
}
