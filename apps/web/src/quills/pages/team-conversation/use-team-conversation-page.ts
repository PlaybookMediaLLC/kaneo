import { useNavigate } from "@tanstack/react-router";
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
  // ponytail: the newest 100 messages only; page with `before` when longer threads matter.
  const messages = useListConversationMessages(
    { param, query: { includeInternal: "true", limit: "100" } },
    team.viewer,
  );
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
    replyingThreadId,
    setReplyingThreadId,
    restoredDraft,
    setRestoredDraft,
    conversation,
    messages,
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
