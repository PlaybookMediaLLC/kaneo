import { useContext, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox } from "../../ui/upstream";
import { SelectionContext } from "./selection-context";

export function SelectRow({
  id,
  name,
  children,
}: {
  id: string;
  name: string;
  children: ReactNode;
}) {
  const selection = useContext(SelectionContext);
  const { t } = useTranslation("quills");
  if (!selection) return children;
  return (
    <div
      onContextMenu={(event) => {
        if (selection.selected.has(id) && !selection.pending) {
          event.preventDefault();
          event.stopPropagation();
          selection.show();
        }
      }}
      className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-1 ps-1 has-[[aria-checked=true]]:bg-accent"
    >
      <Checkbox
        aria-label={t("team-conversations.bulk.select", { name })}
        checked={selection.selected.has(id)}
        disabled={selection.pending}
        onClick={(event) => selection.toggle(id, event.shiftKey)}
      />
      {children}
    </div>
  );
}
