import { useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { CommandPalette } from "../../../ui/inbox/command-palette";
import { useKeyShortcuts } from "../../../ui/inbox/use-key-shortcuts";

interface EditorCommand {
  id: string;
  label: string;
  run: () => void;
}

export interface ArticleCommandPaletteProps {
  isNew: boolean;
  published: boolean;
  canEdit: boolean;
  publicUrl: string | null;
  onSaveDraft: () => void;
  onTogglePublish: () => void;
  onSwitchTab: (tab: "content" | "translations") => void;
  onBack: () => void;
}

/** Scoped Cmd+K command palette inside the Help Center article editor. */
export function ArticleCommandPalette(props: ArticleCommandPaletteProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  useKeyShortcuts({ "mod+k": () => setOpen((current) => !current) });

  const commands = useMemo<EditorCommand[]>(() => {
    const items: EditorCommand[] = [
      ...(props.canEdit
        ? [
            {
              id: "save",
              label: t("team-help-center.editor.saveDraft"),
              run: props.onSaveDraft,
            },
          ]
        : []),
      ...(props.canEdit && !props.isNew
        ? [
            {
              id: "publish",
              label: t(
                props.published
                  ? "team-help-center.actions.unpublish"
                  : "team-help-center.actions.publish",
              ),
              run: props.onTogglePublish,
            },
          ]
        : []),
      ...(!props.isNew
        ? [
            {
              id: "tab-content",
              label: t("team-help-center.editor.contentTab"),
              run: () => props.onSwitchTab("content"),
            },
            {
              id: "tab-translations",
              label: t("team-help-center.editor.translationsTab"),
              run: () => props.onSwitchTab("translations"),
            },
          ]
        : []),
      ...(props.publicUrl
        ? [
            {
              id: "open-public",
              label: t("team-help-center.viewOnHelpCenter"),
              run: () => window.open(props.publicUrl!, "_blank", "noopener"),
            },
          ]
        : []),
      {
        id: "back",
        label: t("team-help-center.editor.back"),
        run: props.onBack,
      },
    ];
    const needle = query.trim().toLowerCase();
    return needle
      ? items.filter((item) => item.label.toLowerCase().includes(needle))
      : items;
  }, [props, query, t]);

  return (
    <CommandPalette
      open={open}
      onOpenChange={(next) => {
        setOpen(next);
        if (!next) setQuery("");
      }}
      label={t("team-help-center.palette.editorLabel")}
      chip={t("team-help-center.nav")}
      placeholder={t("team-help-center.palette.editorPlaceholder")}
      query={query}
      onQueryChange={setQuery}
      items={commands}
      getKey={(item) => item.id}
      renderItem={(item) => <span className="text-sm">{item.label}</span>}
      onSelect={(item) => {
        setOpen(false);
        setQuery("");
        item.run();
      }}
    />
  );
}
