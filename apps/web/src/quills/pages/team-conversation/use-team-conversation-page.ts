import { useLocation, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useSearchPatch } from "../../core/use-search-patch";
import { useGetConversation } from "../../hooks/team/use-get-conversation";
import { useListConversationMessages } from "../../hooks/team/use-list-conversation-messages";
import { useListConversationViews } from "../../hooks/team/use-list-conversation-views";
import { useListConversations } from "../../hooks/team/use-list-conversations";
import { useListPrincipals } from "../../hooks/team/use-list-principals";
import { useGetWorkspaceContext } from "../../hooks/team/use-get-workspace-context";
import { inboxIdentity } from "../../team/inbox-identity";
import { useMarkConversationRead } from "../../hooks/team/use-mark-conversation-read";
import { useThreadPresence } from "../../hooks/team/use-thread-presence";
import { useTeamRuntime } from "../../team/runtime";

import { useListNavigation } from "../../ui/inbox/use-list-navigation";

import {
  conversationHref,
  listHref,
  listQuery,
  readContext,
} from "../team-conversations/conversation-list";

import { listTitle } from "../team-conversations/list-filters";

import { useKeptOpen } from "./keep-open";

import type { TeamConversationPageProps } from "./team-conversation-page";

export function useTeamConversationPage(props: TeamConversationPageProps) {
  const { t } = useTranslation("quills");
  const team = useTeamRuntime();
  const navigate = useNavigate();
  const remember = useSearchPatch();
  const { workspaceId } = props;
  const conversationId = props.params.conversationId ?? "";
  const context = readContext(props.search);
  const [saving, setSaving] = useState(false);
  const [replyingThreadId, setReplyingThreadId] = useState<string | null>(null);
  const [restoredDraft, setRestoredDraft] = useState<{
    conversationId: string;
    text: string;
    seq: number;
  } | null>(null);
  const param = { workspaceId, conversationId };
  const conversation = useGetConversation({ param }, team.viewer);
  const target = useLocation({
    select: (l) => (l.hash.startsWith("conversation_msg_") ? l.hash : ""),
  });
  const messages = useListConversationMessages(
    { param, query: { includeInternal: "true", limit: "100" } },
    team.viewer,
  );
  const missing =
    target &&
    messages.data &&
    !messages.data.items.some((m) => m.id === target);
  const older = useListConversationMessages(
    {
      param: { workspaceId, conversationId: missing ? conversationId : "" },
      query: { messageId: target, includeInternal: "true", limit: "1" },
    },
    team.viewer,
  );
  const threadItems =
    missing && !older.isError && older.data?.items.length
      ? [...messages.data!.items, ...older.data.items]
      : messages.data?.items;
  const views = useListConversationViews(
    { param: { workspaceId } },
    team.viewer,
  );
  const saved = views.data?.items.find((view) => view.id === context.savedView);
  const waiting = Boolean(context.savedView) && views.isLoading;
  const query = listQuery(context, saved);
  const list = useListConversations(
    { param: { workspaceId: waiting ? "" : workspaceId }, query },
    team.viewer,
  );
  const principals = useListPrincipals(
    { param: { workspaceId }, query: { limit: "100" } },
    team.viewer,
  );
  const identity = inboxIdentity(team, principals);
  const { people } = identity;
  const myPrincipalId = identity.resolve(
    useGetWorkspaceContext(identity.input, team.viewer),
  );
  const viewers = useThreadPresence(
    "conversation",
    workspaceId,
    conversationId,
    team.viewer,
    replyingThreadId === conversationId ? "replying" : "viewing",
  );
  const data = conversation.data;
  const items = useKeptOpen(
    list.data?.pages,
    conversationId,
    data,
    query,
    query.status === "open",
  );
  const { mutate: markRead } = useMarkConversationRead(team.viewer);

  // An open conversation is read: one request each time it gets unread messages.
  // The read route needs the update permission.
  const marked = useRef("");
  const unread = team.permissions.update && (data?.unreadCount ?? 0) > 0;
  useEffect(() => {
    if (!unread) marked.current = "";
    if (!unread || marked.current === conversationId) return;
    marked.current = conversationId;
    markRead({ param: { workspaceId, conversationId } });
  }, [unread, conversationId, workspaceId, markRead]);

  const go = (id: string) =>
    void navigate({ href: conversationHref(workspaceId, id, context) });
  const back = () => void navigate({ href: listHref(workspaceId, context) });
  const nav = useListNavigation({
    ids: items.map((item) => item.id),
    activeId: conversationId,
    onMove: go,
    onBack: back,
    enabled: !saving,
  });
  const customer =
    data?.visitorName ?? data?.visitorEmail ?? t("team-conversations.unknown");
  const problem = conversation.error ?? messages.error ?? null;
  const title = listTitle(context, views.data?.items ?? [], t);

  return {
    t,
    team,
    remember,
    workspaceId,
    conversationId,
    context,
    saving,
    setSaving,
    onReplyingChange: (replying: boolean) =>
      setReplyingThreadId(replying ? conversationId : null),
    restoredDraft:
      restoredDraft?.conversationId === conversationId ? restoredDraft : null,
    onRestoredDraftConsumed: () => setRestoredDraft(null),
    conversation,
    messages,
    messageList:
      data && threadItems
        ? {
            workspaceId,
            conversationId,
            closed: data.status === "closed",
            messages: threadItems,
            target,
            customerName: customer,
            customerAvatarUrl: data.visitorAvatarUrl,
            people,
            myPrincipalId,
            onRestoreDraft: (text: string) =>
              setRestoredDraft((previous) => ({
                conversationId,
                text,
                seq: (previous?.seq ?? 0) + 1,
              })),
          }
        : null,
    targetStatus: missing ? targetNotice(older, t) : null,
    views,
    waiting,
    list,
    people,
    myPrincipalId,
    viewers,
    data,
    items,
    go,
    back,
    nav,
    customer,
    problem,
    title,
  };
}

function targetNotice(
  older: ReturnType<typeof useListConversationMessages>,
  t: (key: string) => string,
) {
  if (older.isLoading) return t("team-conversations.threadActions.loading");
  return !older.isError && older.data?.items.length
    ? t("team-conversations.threadActions.earlier")
    : t("team-conversations.threadActions.unavailable");
}
