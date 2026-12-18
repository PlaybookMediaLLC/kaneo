import { Check, Pencil, Trash2, X } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { IconButton } from "../../../ui/inbox/icon-button";
import {
  Badge,
  Input,
  RowActionsMenu,
  TableCell,
  TableRow,
} from "../../../ui/upstream";
import { MacroActionChips } from "../macro-action-chips";
import type { MacroActionOptions } from "../macro-action-row";
import { MACRO_SCOPE_KEYS } from "../macro-helpers";
import type { Macro } from "../macro-types";

export interface MacroListRowProps {
  macro: Macro;
  options?: MacroActionOptions;
  canManage: boolean;
  onEdit: (macro: Macro) => void;
  onDelete: (macro: Macro) => void;
  onRename?: (macro: Macro, name: string) => Promise<boolean>;
}

export function MacroListRow({
  macro,
  options,
  canManage,
  onEdit,
  onDelete,
  onRename,
}: MacroListRowProps) {
  const { t } = useTranslation("quills");
  const [name, setName] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const trigger = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = () => {
    setName(null);
    requestAnimationFrame(() => trigger.current?.focus());
  };
  const rename = async () => {
    const trimmed = name?.trim();
    if (!trimmed || pending || !onRename) return;
    setPending(true);
    if (trimmed === macro.name || (await onRename(macro, trimmed))) close();
    else input.current?.focus();
    setPending(false);
  };
  return (
    <TableRow className="align-middle">
      <TableCell className="min-w-44 whitespace-normal px-3 py-2 leading-normal">
        {canManage && onRename && name !== null ? (
          <div className="flex items-center gap-1">
            <Input
              ref={input}
              autoFocus
              size="sm"
              aria-label={t("support-ops.macros.nameLabel")}
              readOnly={pending}
              value={name}
              maxLength={80}
              onChange={(event) => setName(event.target.value)}
              onKeyDown={(event) => {
                if (event.nativeEvent.isComposing || pending) return;
                if (event.key === "Escape") close();
                if (event.key === "Enter") void rename();
              }}
            />
            <IconButton
              size="icon-xs"
              label={t("support-ops.common.save")}
              disabled={!name.trim() || pending}
              onClick={() => void rename()}
            >
              <Check aria-hidden="true" />
            </IconButton>
            <IconButton
              size="icon-xs"
              label={t("support-ops.common.cancel")}
              disabled={pending}
              onClick={close}
            >
              <X aria-hidden="true" />
            </IconButton>
          </div>
        ) : canManage && onRename ? (
          <button
            ref={trigger}
            type="button"
            className="max-w-full truncate rounded text-start font-medium hover:underline focus-visible:ring-2 focus-visible:ring-ring"
            aria-label={t("support-ops.macros.rename", { name: macro.name })}
            onClick={() => setName(macro.name)}
          >
            {macro.name}
          </button>
        ) : (
          <p className="truncate font-medium">{macro.name}</p>
        )}
        <p className="truncate text-xs text-muted-foreground">{macro.body}</p>
      </TableCell>
      <TableCell className="px-2 py-2">
        <Badge variant="secondary" size="sm">
          {t(MACRO_SCOPE_KEYS[macro.scope])}
        </Badge>
      </TableCell>
      <TableCell className="whitespace-normal px-2 py-2">
        <MacroActionChips actions={macro.actions} options={options} />
      </TableCell>
      {canManage ? (
        <TableCell className="pe-2 text-end">
          <RowActionsMenu
            label={macro.name}
            actions={[
              {
                id: "edit",
                label: t("support-ops.common.edit"),
                icon: Pencil,
                onSelect: () => onEdit(macro),
              },
              {
                id: "delete",
                label: t("support-ops.common.delete"),
                icon: Trash2,
                destructive: true,
                onSelect: () => onDelete(macro),
              },
            ]}
          />
        </TableCell>
      ) : null}
    </TableRow>
  );
}
