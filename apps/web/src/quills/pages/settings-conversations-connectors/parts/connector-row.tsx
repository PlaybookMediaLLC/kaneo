import {
  ExternalLink,
  Pencil,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Badge,
  Button,
  RowActionsMenu,
  SettingsRow,
  StatusBadge,
  type StatusTone,
  cn,
} from "../../../ui/upstream";
import type { ConnectorSummaryItem } from "../connector.type";

const STATUS_TONE: Record<ConnectorSummaryItem["status"], StatusTone> = {
  connected: "success",
  error: "destructive",
  disabled: "neutral",
};

const STATUS_LABEL_KEY: Record<ConnectorSummaryItem["status"], string> = {
  connected: "ai-studio.connectors.statuses.connected",
  error: "ai-studio.connectors.statuses.error",
  disabled: "ai-studio.connectors.statuses.disabled",
};

export interface ConnectorRowProps {
  connector: ConnectorSummaryItem;
  selected: boolean;
  canManage: boolean;
  refreshing: boolean;
  startingOAuth: boolean;
  onSelect: (connectorId: string) => void;
  onRefresh: (connectorId: string) => void;
  onStartOAuth: (connectorId: string) => void;
  onEdit: (connectorId: string) => void;
  onDelete: (connector: ConnectorSummaryItem) => void;
}

export function ConnectorRow({
  connector,
  selected,
  canManage,
  refreshing,
  startingOAuth,
  onSelect,
  onRefresh,
  onStartOAuth,
  onEdit,
  onDelete,
}: ConnectorRowProps) {
  const { t } = useTranslation("quills");

  return (
    <SettingsRow
      className={cn(selected && "bg-muted/50")}
      title={connector.name}
      description={
        <div className="space-y-0.5">
          <p className="truncate font-mono text-xs text-muted-foreground">
            {connector.url}
          </p>
          {connector.lastError ? (
            <p className="text-xs text-destructive">{connector.lastError}</p>
          ) : null}
        </div>
      }
      badge={
        <div className="flex flex-wrap items-center gap-1.5">
          <StatusBadge tone={STATUS_TONE[connector.status]}>
            {t(STATUS_LABEL_KEY[connector.status])}
          </StatusBadge>
          <Badge variant="outline">
            {t("ai-studio.connectors.toolCount", {
              count: connector.toolCount,
            })}
          </Badge>
        </div>
      }
    >
      <Button
        type="button"
        size="sm"
        variant={selected ? "secondary" : "outline"}
        aria-pressed={selected}
        onClick={() => onSelect(connector.id)}
      >
        <SlidersHorizontal className="size-3.5" aria-hidden="true" />
        {t("ai-studio.connectors.inspectPolicies")}
      </Button>
      {canManage && connector.authMode === "oauth" ? (
        <Button
          type="button"
          size="sm"
          variant="outline"
          disabled={startingOAuth}
          onClick={() => onStartOAuth(connector.id)}
        >
          <ExternalLink className="size-3.5" aria-hidden="true" />
          {startingOAuth
            ? t("ai-studio.connectors.connectingOAuth")
            : t("ai-studio.connectors.connectOAuth")}
        </Button>
      ) : null}
      {canManage ? (
        <Button
          type="button"
          size="icon-sm"
          variant="ghost"
          aria-label={t("ai-studio.connectors.refreshTools")}
          disabled={refreshing}
          onClick={() => onRefresh(connector.id)}
        >
          <RefreshCw
            aria-hidden="true"
            className={cn("size-3.5", refreshing && "animate-spin")}
          />
        </Button>
      ) : null}
      {canManage ? (
        <RowActionsMenu
          label={t("ai-studio.common.actions")}
          actions={[
            {
              id: "edit",
              label: t("ai-studio.common.edit"),
              icon: Pencil,
              onSelect: () => onEdit(connector.id),
            },
            {
              id: "delete",
              label: t("ai-studio.common.delete"),
              icon: Trash2,
              destructive: true,
              onSelect: () => onDelete(connector),
            },
          ]}
        />
      ) : null}
    </SettingsRow>
  );
}
