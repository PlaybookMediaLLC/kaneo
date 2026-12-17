import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../team/runtime";
import { toast } from "../../ui/upstream";
import {
  listHref,
  type Conversation,
} from "../team-conversations/conversation-list";
import { BulkDialog } from "../inbox-bulk/bulk-dialog";
import type { BulkMenu, BulkAction } from "../inbox-bulk/bulk-types";
import { useBulkUpdate } from "../inbox-bulk/use-bulk-update";
import { ShortcutHelp } from "./shortcut-help";
import { Peek } from "./peek";
import { useInboxCommands, type InboxCommand } from "./use-inbox-commands";

export function InboxShortcuts({
  item,
  onOpen,
}: {
  item?: Conversation;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions, permissionsLoading } = useTeamRuntime();
  const navigate = useNavigate();
  const [menu, setMenu] = useState<BulkMenu | "help" | "peek" | null>(null);
  const { pending, update } = useBulkUpdate("conversations");
  const dismiss = () => setMenu(null);
  const run = async (action: BulkAction) => {
    dismiss();
    if (!item) return;
    try {
      const failures = await update([item.id], action);
      if (failures.length) toast.error(t("team-conversations.keys.blocked"));
    } catch {
      toast.error(t("core.problem.failed"));
    }
  };
  const commands: InboxCommand[] = [
    {
      key: "?",
      label: t("team-conversations.keys.help"),
      run: () => setMenu("help"),
    },
    {
      key: "g i",
      label: t("team-conversations.keys.inbox"),
      run: () =>
        void navigate({
          href: listHref(workspaceId, { view: "open", status: "open" }),
        }),
    },
  ];
  if (item)
    commands.push({
      key: "space",
      label: t("team-conversations.keys.peek"),
      run: () => setMenu("peek"),
    });
  const editable =
    item &&
    permissions.update &&
    !permissionsLoading &&
    !pending &&
    item.endReason !== "spam";
  if (editable)
    commands.push(
      {
        key: "a",
        label: t("team-conversations.bulk.assign"),
        run: () => setMenu("assign"),
      },
      {
        key: "s",
        label: t("team-conversations.keys.status"),
        run: () => setMenu("conversation-status"),
      },
      {
        key: "p",
        label: t("team-conversations.bulk.priority"),
        run: () => setMenu("priority"),
      },
      {
        key: "l",
        label: t("team-conversations.bulk.tag"),
        run: () => setMenu("tag"),
      },
    );
  useInboxCommands(commands);
  if (menu === "help") return <ShortcutHelp dismiss={dismiss} />;
  if (!menu || !item) return null;
  if (menu === "peek")
    return (
      <Peek
        item={item}
        close={dismiss}
        open={() => {
          dismiss();
          onOpen(item.id);
        }}
      />
    );
  return editable ? (
    <BulkDialog
      key={menu}
      count={1}
      menu={menu}
      kind="conversations"
      show={setMenu}
      canDelete={false}
      run={run}
      dismiss={dismiss}
    />
  ) : null;
}
