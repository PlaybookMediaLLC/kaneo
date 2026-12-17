import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type {
  Conversation,
  ListContext,
} from "../team-conversations/conversation-list";
import { BulkList } from "./bulk-list";
export function ConversationBulkList({
  items,
  context,
  active,
  children,
}: {
  items: readonly Conversation[];
  context: ListContext;
  active: string | null;
  children: ReactNode;
}) {
  const { t } = useTranslation("quills");
  const rows = items.map((item) => ({
    id: item.id,
    label:
      item.subject ||
      item.visitorName ||
      item.visitorEmail ||
      t("team-conversations.unknown"),
  }));
  return (
    <BulkList
      rows={rows}
      scope={JSON.stringify(context)}
      active={active}
      kind={context.status === "spam" ? "spam" : "conversations"}
    >
      {children}
    </BulkList>
  );
}
