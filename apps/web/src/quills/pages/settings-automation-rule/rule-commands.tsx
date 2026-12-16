import { Keyboard } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { CommandPalette } from "../../ui/inbox/command-palette";
import type { InboxAction } from "../../ui/inbox/inbox-types";
import { IconButton } from "../../ui/inbox/icon-button";
import { useKeyShortcuts } from "../../ui/inbox/use-key-shortcuts";
import { Kbd } from "../../ui/upstream";

export interface RuleCommandsProps {
  actions: InboxAction[];
  help?: string;
  disabled?: boolean;
}

export function RuleCommands({ actions, help, disabled }: RuleCommandsProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const enabled = actions.filter((action) => !action.disabled);
  const show = () => {
    setQuery("");
    setOpen(true);
  };
  useKeyShortcuts(
    {
      ...Object.fromEntries(
        enabled
          .filter((action) => action.shortcut)
          .map((action) => [action.shortcut!, action.onSelect]),
      ),
      "mod+k": show,
      "?": show,
    },
    !open && !disabled,
  );
  return (
    <>
      <IconButton
        label={t("automation.commands")}
        aria-keyshortcuts="?"
        disabled={disabled}
        onClick={show}
      >
        <Keyboard />
      </IconButton>
      {open && (
        <CommandPalette
          open
          onOpenChange={setOpen}
          label={t("automation.commands")}
          placeholder={t("automation.findCommand")}
          query={query}
          onQueryChange={setQuery}
          description={help ?? t("automation.commandHelp")}
          items={enabled.filter((action) =>
            action.label
              .toLocaleLowerCase()
              .includes(query.trim().toLocaleLowerCase()),
          )}
          getKey={(action) => action.id}
          renderItem={(action) => (
            <span className="flex items-center justify-between gap-2">
              {action.label}
              {action.shortcut && (
                <Kbd>
                  {action.shortcut
                    .replace("mod+", t("automation.modKey"))
                    .toUpperCase()}
                </Kbd>
              )}
            </span>
          )}
          onSelect={(action) => {
            setOpen(false);
            action.onSelect();
          }}
        />
      )}
    </>
  );
}
