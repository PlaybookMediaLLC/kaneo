import { useTranslation } from "react-i18next";
import { Button, Textarea } from "../../../ui/upstream";

export interface StatusBulkImportPanelProps {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onImport: () => void;
}

export function StatusBulkImportPanel({
  value,
  busy,
  onChange,
  onImport,
}: StatusBulkImportPanelProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-col gap-2 rounded-lg border border-border p-3">
      <Textarea
        aria-label={t("content-admin.status.subscribers.bulkLabel")}
        rows={3}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={t("content-admin.status.subscribers.bulkPlaceholder")}
      />
      <div className="flex justify-end">
        <Button
          type="button"
          size="sm"
          disabled={!value.trim() || busy}
          loading={busy}
          onClick={onImport}
        >
          {t("content-admin.status.subscribers.importConfirm")}
        </Button>
      </div>
    </div>
  );
}
