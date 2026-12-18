import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo } from "react";
import { useTeamRuntime } from "../../team/runtime";
import { composeLink } from "./compose-link";
import {
  conversationHref,
  listHref,
  type ListContext,
} from "./conversation-list";

type Entry = {
  search: Record<string, unknown>;
  context: ListContext;
  loading: boolean;
  firstId?: string;
};

export function useConversationEntry({
  search,
  context,
  loading,
  firstId,
}: Entry) {
  const { workspaceId, permissions, permissionsLoading } = useTeamRuntime();
  const navigate = useNavigate();
  const draft = useMemo(() => composeLink(search), [search]);
  const fromLink = Boolean(draft);
  const composing = (search.new === true || fromLink) && permissions.update;
  // Consume a draft before queue navigation, including when compose is denied.
  const next =
    search.next === true && !fromLink && !loading
      ? firstId
        ? conversationHref(workspaceId, firstId, context)
        : listHref(workspaceId, context)
      : null;
  useEffect(() => {
    if (next) void navigate({ href: next, replace: true });
  }, [next, navigate]);
  useEffect(() => {
    if (!fromLink || permissionsLoading) return;
    void navigate({
      to: ".",
      replace: true,
      resetScroll: false,
      search: (previous: Record<string, unknown>) => ({
        ...previous,
        compose: undefined,
        to: undefined,
        cc: undefined,
        bcc: undefined,
        subject: undefined,
        body: undefined,
        next: undefined,
        new: permissions.update || undefined,
      }),
    });
  }, [fromLink, navigate, permissions.update, permissionsLoading]);
  return { draft, composing };
}
