import { Download, Plus, Trash2, Upload } from "lucide-react";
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
  StatusBadge,
  Textarea,
} from "../../../ui/upstream";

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

function SubscribersList({
  subscribers,
  onRemove,
}: {
  subscribers: SubscriberRow[];
  onRemove: (principalId: string) => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <ul className="divide-y divide-border rounded-lg border border-border">
      {subscribers.length === 0 ? (
        <li className="p-3 text-xs text-muted-foreground">
          {t("content-admin.status.subscribers.empty")}
        </li>
      ) : (
        subscribers.map((sub) => (
          <li
            key={sub.id}
            className="flex items-center justify-between gap-2 px-3 py-2 text-sm"
          >
            <div className="min-w-0">
              <p className="truncate font-medium text-foreground">
                {sub.email ?? sub.displayName ?? sub.principalId}
              </p>
              <p className="text-xs text-muted-foreground">{sub.scope}</p>
            </div>
            <div className="flex items-center gap-2">
              <StatusBadge tone={sub.unsubscribedAt ? "neutral" : "success"}>
                {sub.unsubscribedAt
                  ? t("content-admin.status.subscribers.unsubscribed")
                  : t("content-admin.status.subscribers.active")}
              </StatusBadge>
              {!sub.unsubscribedAt ? (
                <Button
                  type="button"
                  size="icon-xs"
                  variant="ghost"
                  aria-label={t("content-admin.common.delete")}
                  onClick={() => onRemove(sub.principalId)}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </Button>
              ) : null}
            </div>
          </li>
        ))
      )}
    </ul>
  );
}

function BulkImportPanel({
  value,
  busy,
  onChange,
  onImport,
}: {
  value: string;
  busy: boolean;
  onChange: (value: string) => void;
  onImport: () => void;
}) {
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
          <BulkImportPanel
            value={bulkEmails}
            busy={importBusy}
            onChange={setBulkEmails}
            onImport={() => void handleImport()}
          />
        ) : null}
        <SubscribersList subscribers={subscribers} onRemove={onRemove} />
      </CardContent>
    </Card>
  );
}
