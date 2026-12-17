import { useTranslation } from "react-i18next";
import { ArrowUp, ArrowDown } from "lucide-react";
import { Button, SettingsCard } from "../../ui/upstream";
import type { TicketStatus } from "./ticket-form";
export function StatusList({
  items,
  edit,
  confirm,
  busy,
  move,
}: {
  items: TicketStatus[];
  edit: (item: TicketStatus) => void;
  confirm: (item: TicketStatus) => void;
  busy: boolean;
  move: (index: number, delta: number) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <SettingsCard>
      {items.map((item, index) => (
        <div
          key={item.id}
          className="flex flex-wrap items-center gap-1 p-3 text-sm"
        >
          <span className="min-w-24 flex-1 font-medium">{item.name}</span>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy || items[index - 1]?.category !== item.category}
            onClick={() => move(index, -1)}
            aria-label={t("ticketForms.up")}
          >
            <ArrowUp />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            disabled={busy || items[index + 1]?.category !== item.category}
            onClick={() => move(index, 1)}
            aria-label={t("ticketForms.down")}
          >
            <ArrowDown />
          </Button>
          <Button
            variant="outline"
            size="sm"
            disabled={busy}
            onClick={() => edit(item)}
          >
            {t("ticketForms.edit")}
          </Button>
          {!item.isDefault && (
            <Button
              size="sm"
              variant="ghost"
              disabled={busy}
              onClick={() => confirm(item)}
            >
              {t("ticketForms.delete")}
            </Button>
          )}
        </div>
      ))}
    </SettingsCard>
  );
}
