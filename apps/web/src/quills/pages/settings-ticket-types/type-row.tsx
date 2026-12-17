import { useTranslation } from "react-i18next";
import { Button } from "../../ui/upstream";
import type { TicketType } from "./ticket-form";
export function TypeRow({
  item,
  pending,
  edit,
  archive,
  restore,
  promote,
}: {
  item: TicketType;
  pending: boolean;
  edit: (item: TicketType) => void;
  archive: () => void;
  restore: () => void;
  promote: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center gap-2 p-4 text-sm">
      <div className="min-w-36 flex-1">
        <p className="font-medium">{item.name}</p>
        <span className="text-xs text-muted-foreground">
          {t("ticketForms.count", { count: item.ticketCount })}{" "}
          {item.archived
            ? t("ticketForms.archived")
            : item.isDefault
              ? t("ticketForms.default")
              : item.category === "customer" && item.intakeVisible
                ? t("ticketForms.visible")
                : t("ticketForms.internal")}
        </span>
      </div>
      {item.archived ? (
        <Button
          variant="outline"
          size="sm"
          disabled={pending}
          onClick={restore}
        >
          {t("ticketForms.restore")}
        </Button>
      ) : (
        <>
          <Button
            variant="outline"
            size="sm"
            disabled={pending}
            onClick={() => edit(item)}
          >
            {t("ticketForms.edit")}
          </Button>
          {!item.isDefault && (
            <>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={promote}
              >
                {t("ticketForms.makeDefault")}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                disabled={pending}
                onClick={archive}
              >
                {t("ticketForms.archive")}
              </Button>
            </>
          )}
        </>
      )}
    </div>
  );
}
