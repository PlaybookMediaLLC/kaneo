import { Download, Plus, Upload } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListStatusSubscribersResponse } from "../../../api/team/list-status-subscribers";
import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
} from "../../../ui/upstream";
import { StatusBulkImportPanel } from "./status-bulk-import-panel";
import { StatusSubscribersList } from "./status-subscribers-list";

type SubscriberRow = ListStatusSubscribersResponse["subscribers"][number];

export interface StatusSubscribersCardProps {
  subscribers: SubscriberRow[];
  search: string;
  addBusy: boolean;
  importBusy: boolean;
  exportBusy?: boolean;
  onSearchChange: (value: string) => void;
  onAdd: (email: string) => Promise<void>;
  onBulkImport: (emails: string[]) => Promise<void>;
  onExportCsv: () => void;
  onRemove: (principalId: string) => void;
}

export function StatusSubscribersCard({
  subscribers,
  search,
  addBusy,
  importBusy,
  exportBusy = false,
  onSearchChange,
  onAdd,
  onBulkImport,
  onExportCsv,
  onRemove,
}: StatusSubscribersCardProps) {
  const { t } = useTranslation("quills");
  const [email, setEmail] = useState("");
  const [bulkEmails, setBulkEmails] = useState("");
  const [showImport, setShowImport] = useState(false);

  const handleAdd = async () => {
    if (!email.trim()) return;
    await onAdd(email.trim());
    setEmail("");
  };

  const handleImport = async () => {
    const emails = bulkEmails
      .split(/[\s,;]+/)
      .map((item) => item.trim())
      .filter(Boolean);
    if (!emails.length) return;
    await onBulkImport(emails);
    setBulkEmails("");
    setShowImport(false);
  };

  return (
    <Card>
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
        <CardTitle>{t("content-admin.status.subscribers.title")}</CardTitle>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => setShowImport((v) => !v)}
          >
            <Upload className="size-3.5" aria-hidden="true" />
            {t("content-admin.status.subscribers.bulkImport")}
          </Button>
          <Button
            type="button"
            size="xs"
            variant="outline"
            disabled={exportBusy}
            loading={exportBusy}
            onClick={onExportCsv}
          >
            <Download className="size-3.5" aria-hidden="true" />
            {t("content-admin.status.subscribers.exportCsv")}
          </Button>
        </div>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        <div className="grid gap-2 sm:grid-cols-2">
          <Input
            aria-label={t("content-admin.status.subscribers.searchLabel")}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder={t(
              "content-admin.status.subscribers.searchPlaceholder",
            )}
          />
          <div className="flex items-center gap-2">
            <Input
              aria-label={t("content-admin.status.subscribers.emailLabel")}
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={t(
                "content-admin.status.subscribers.emailPlaceholder",
              )}
            />
            <Button
              type="button"
              size="sm"
              disabled={!email.trim() || addBusy}
              onClick={() => void handleAdd()}
            >
              <Plus className="size-3.5" aria-hidden="true" />
              {t("content-admin.common.add")}
            </Button>
          </div>
        </div>
        {showImport ? (
          <StatusBulkImportPanel
            value={bulkEmails}
            busy={importBusy}
            onChange={setBulkEmails}
            onImport={() => void handleImport()}
          />
        ) : null}
        <StatusSubscribersList subscribers={subscribers} onRemove={onRemove} />
      </CardContent>
    </Card>
  );
}
