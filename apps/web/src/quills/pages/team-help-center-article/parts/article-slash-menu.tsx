import { isValidUrl } from "@kaneo/editor";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, Input } from "../../../ui/upstream";
import {
  filterSlashCommands,
  type ArticleSlashCommand,
} from "../article-slash-commands";

export interface ArticleSlashMenuProps {
  query: string;
  onSelect: (command: ArticleSlashCommand) => void;
  onInsertImage: (url: string, alt: string) => void;
  onClose: () => void;
}

/** Slash (`/`) block menu for inserting headings, callouts, lists, code, images, dividers, and tables. */
export function ArticleSlashMenu({
  query,
  onSelect,
  onInsertImage,
  onClose,
}: ArticleSlashMenuProps) {
  const { t } = useTranslation("quills");
  const [imageMode, setImageMode] = useState(false);
  const [imageUrl, setImageUrl] = useState("");
  const [imageAlt, setImageAlt] = useState("");
  const [invalidUrl, setInvalidUrl] = useState(false);
  const commands = filterSlashCommands(query);

  if (imageMode) {
    return (
      <div
        role="dialog"
        aria-label={t("team-help-center.slash.image")}
        className="grid gap-2 rounded-lg border border-border bg-popover p-3 shadow-md"
      >
        <Input
          dir="ltr"
          aria-label={t("team-help-center.slash.imageUrl")}
          placeholder={t("team-help-center.slash.imageUrlPlaceholder")}
          value={imageUrl}
          onChange={(event) => {
            setImageUrl(event.target.value);
            setInvalidUrl(false);
          }}
        />
        <Input
          aria-label={t("team-help-center.slash.imageAlt")}
          placeholder={t("team-help-center.slash.imageAltPlaceholder")}
          value={imageAlt}
          onChange={(event) => setImageAlt(event.target.value)}
        />
        {invalidUrl ? (
          <p role="alert" className="text-xs text-destructive">
            {t("team-help-center.slash.imageUrlInvalid")}
          </p>
        ) : null}
        <div className="flex justify-end gap-1.5">
          <Button size="xs" variant="ghost" onClick={onClose}>
            {t("team-help-center.cancel")}
          </Button>
          <Button
            size="xs"
            onClick={() => {
              const trimmed = imageUrl.trim();
              if (!isValidUrl(trimmed)) {
                setInvalidUrl(true);
                return;
              }
              onInsertImage(trimmed, imageAlt.trim());
            }}
          >
            {t("team-help-center.slash.insertImage")}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="listbox"
      aria-label={t("team-help-center.slash.menuLabel")}
      className="grid max-w-xs gap-0.5 rounded-lg border border-border bg-popover p-1.5 shadow-md"
    >
      {commands.length ? (
        commands.map((command) => (
          <button
            key={command.id}
            type="button"
            role="option"
            aria-selected={false}
            className="flex items-center justify-between rounded-md px-2.5 py-1.5 text-start text-sm hover:bg-accent focus-visible:bg-accent focus-visible:outline-none"
            onClick={() => {
              if (command.needsImageUrl) setImageMode(true);
              else onSelect(command);
            }}
          >
            <span>{t(command.labelKey)}</span>
          </button>
        ))
      ) : (
        <p className="px-2.5 py-1.5 text-xs text-muted-foreground">
          {t("team-help-center.slash.empty")}
        </p>
      )}
    </div>
  );
}
