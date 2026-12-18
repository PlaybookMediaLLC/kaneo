import { MoreHorizontal, Save, Zap } from "lucide-react";
import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { CommandPalette } from "../../../ui/inbox/command-palette";
import { IconButton } from "../../../ui/inbox/icon-button";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";
import {
  Menu,
  MenuItem,
  MenuPopup,
  MenuTrigger,
  toast,
  useCommandPaletteStore,
} from "../../../ui/upstream";
import type { useSavedReplies } from "../use-saved-replies";
import { MacroActionChips } from "../../settings-conversations-macros/macro-action-chips";
import { MacroEditorDialog } from "../../settings-conversations-macros/macro-editor-dialog";
import { useMacroActionOptions } from "../../settings-conversations-macros/use-macro-action-options";
import { useCreateMacro } from "../../../hooks/team/use-create-macro";

export interface MacroPickerButtonProps {
  replies: ReturnType<typeof useSavedReplies>;
  text: string;
  disabled: boolean;
}

const shortcutLabels = { "alt+c": "team-conversations.keys.macro" };

export function MacroPickerButton({
  replies,
  text,
  disabled,
}: MacroPickerButtonProps) {
  const { t } = useTranslation("quills");
  const { workspaceId, permissions, viewer } = useTeamRuntime();
  const [draft, setDraft] = useState<string | null>(null);
  const editing = permissions.manageSettings && draft !== null;
  const options = useMacroActionOptions(editing ? workspaceId : "");
  const create = useCreateMacro(viewer);
  const { setSearch, search, query, macros, choose, close } = replies;
  const open = () => {
    replies.dismissSlash();
    setSearch("");
  };
  useKeyShortcuts({ "alt+c": open }, !disabled && !editing, shortcutLabels);
  useEffect(() => {
    if (disabled || editing) return;
    const insertSavedReply = () => setSearch("");
    useCommandPaletteStore.setState({ insertSavedReply });
    return () => {
      if (
        useCommandPaletteStore.getState().insertSavedReply === insertSavedReply
      )
        useCommandPaletteStore.setState({ insertSavedReply: undefined });
    };
  }, [disabled, editing, setSearch]);

  return (
    <>
      <Menu>
        <MenuTrigger
          render={
            <IconButton
              label={t("support-ops.macros.picker.button")}
              aria-keyshortcuts="Alt+C"
              disabled={disabled}
            />
          }
        >
          <MoreHorizontal aria-hidden="true" />
        </MenuTrigger>
        <MenuPopup align="start">
          <MenuItem onClick={open}>
            <Zap aria-hidden="true" />
            {t("support-ops.macros.picker.insert")}
          </MenuItem>
          {permissions.manageSettings ? (
            <MenuItem
              disabled={!text.trim()}
              onClick={() => {
                create.reset();
                setDraft(text);
              }}
            >
              <Save aria-hidden="true" />
              {t("support-ops.macros.picker.save")}
            </MenuItem>
          ) : null}
        </MenuPopup>
      </Menu>
      <CommandPalette
        open={search !== null}
        onOpenChange={(next) => {
          if (!next) close();
        }}
        label={t("support-ops.macros.picker.insert")}
        placeholder={t("support-ops.macros.picker.searchPlaceholder")}
        description={t("support-ops.macros.picker.lastOnly")}
        emptyLabel={t("support-ops.macros.picker.empty")}
        query={search ?? ""}
        onQueryChange={setSearch}
        items={macros}
        getKey={(macro) => macro.id}
        loading={query.isPending}
        problem={query.error}
        onRetry={() => void query.refetch()}
        onSelect={choose}
        renderItem={(macro) => (
          <div className="grid gap-1">
            <span className="font-medium">{macro.name}</span>
            <span className="line-clamp-2 text-xs text-muted-foreground">
              {macro.body}
            </span>
            <MacroActionChips
              actions={macro.actions}
              options={replies.options}
            />
          </div>
        )}
      />
      {editing ? (
        <MacroEditorDialog
          open
          macro={null}
          initialBody={draft}
          options={options}
          saving={create.isPending}
          problem={create.error}
          onOpenChange={(next) => {
            if (!next) setDraft(null);
          }}
          onSubmit={(json) =>
            create.mutate(
              { param: { workspaceId }, json },
              {
                onSuccess: () => {
                  toast.success(t("support-ops.macros.created"));
                  setDraft(null);
                },
              },
            )
          }
        />
      ) : null}
    </>
  );
}
