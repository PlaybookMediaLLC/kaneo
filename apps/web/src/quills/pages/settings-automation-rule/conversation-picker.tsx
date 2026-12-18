import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListConversations } from "../../hooks/team/use-list-conversations";
import { useTeamRuntime } from "../../team/runtime";
import { CommandPalette } from "../../ui/inbox/command-palette";
import { useDebouncedValue } from "../../ui/upstream";
import type { Conversation } from "../team-conversations/conversation-list";

export interface ConversationPickerProps {
  onClose: () => void;
  onPick: (item: { id: string; name: string }) => void;
}
export function ConversationPicker({
  onClose,
  onPick,
}: ConversationPickerProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, viewer } = useTeamRuntime();
  const [query, setQuery] = useState("");
  const search = useDebouncedValue(query.trim(), 250);
  const list = useListConversations(
    {
      param: { workspaceId },
      query: { limit: "20", search: search || undefined },
    },
    viewer,
  );
  const waiting = list.isPending || query.trim() !== search;
  const name = (item: Conversation) =>
    item.subject ||
    item.visitorName ||
    item.visitorEmail ||
    t("team-conversations.unknown");
  const items =
    list.data?.pages.flatMap((page) =>
      page.items.filter((item) => item.visibility === "shared"),
    ) ?? [];
  return (
    <CommandPalette
      open
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
      label={t("automation.test")}
      placeholder={t("automation.searchConversations")}
      emptyLabel={t("automation.noConversations")}
      description={t("automation.testHelp")}
      query={query}
      onQueryChange={(text) => setQuery(text.slice(0, 200))}
      items={waiting || list.error ? [] : items}
      loading={waiting}
      problem={list.error}
      onRetry={() => void list.refetch()}
      getKey={(item) => item.id}
      onSelect={(item) => onPick({ id: item.id, name: name(item) })}
      renderItem={(item) => (
        <div className="min-w-0">
          <p className="truncate font-medium">{name(item)}</p>
          <p className="truncate text-xs text-muted-foreground">
            {[
              item.subject && (item.visitorName || item.visitorEmail),
              item.lastMessagePreview,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
        </div>
      )}
    />
  );
}
