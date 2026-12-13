import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, toast } from "../../../ui/upstream";

export interface WidgetHealthCheck {
  id: string;
  status: "pass" | "warn" | "fail";
  message: string;
}

export interface WidgetDiagnosticsPayload {
  widgetEnabled: boolean;
  hasSecret: boolean;
  autoRegisterTraits: boolean;
  allowedOriginsCount: number;
  boardsCount: number;
  aiAgentEnabled: boolean;
  publishedArticlesCount: number;
  assistantDocumentsCount: number;
  webSourcesCount: number;
  userAttributesCount: number;
  checks: WidgetHealthCheck[];
}

export interface WidgetHealthProps {
  workspaceId: string;
  apiBase: string;
  canManage: boolean;
}

const DOT_CLASS: Record<WidgetHealthCheck["status"], string> = {
  pass: "bg-emerald-500",
  warn: "bg-amber-500",
  fail: "bg-rose-500",
};

function QuickSetupForm({
  websiteUrl,
  productDescription,
  running,
  onWebsiteChange,
  onDescChange,
  onSubmit,
}: {
  websiteUrl: string;
  productDescription: string;
  running: boolean;
  onWebsiteChange: (v: string) => void;
  onDescChange: (v: string) => void;
  onSubmit: () => void;
}) {
  const { t } = useTranslation("quills");
  return (
    <div className="grid gap-2 border-t border-border pt-3">
      <input
        type="url"
        value={websiteUrl}
        onChange={(e) => onWebsiteChange(e.target.value)}
        placeholder={t("team-share.widget.quickSetupUrlPlaceholder")}
        aria-label={t("team-share.widget.quickSetupUrlLabel")}
        className="h-8 rounded-md border border-input bg-background px-2.5 text-xs"
      />
      <textarea
        rows={2}
        value={productDescription}
        onChange={(e) => onDescChange(e.target.value)}
        placeholder={t("team-share.widget.quickSetupDescPlaceholder")}
        aria-label={t("team-share.widget.quickSetupDescLabel")}
        className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs"
      />
      <div className="flex items-center gap-2">
        <Button size="xs" disabled={running} onClick={onSubmit}>
          {running
            ? t("team-share.widget.quickSetupRunning")
            : t("team-share.widget.quickSetupApply")}
        </Button>
      </div>
    </div>
  );
}

/** Live install health checklist + 2-field Quick Setup wizard for the widget. */
export function WidgetHealth({
  workspaceId,
  apiBase,
  canManage,
}: WidgetHealthProps) {
  const { t } = useTranslation("quills");
  const [diag, setDiag] = useState<WidgetDiagnosticsPayload | null>(null);
  const [openSetup, setOpenSetup] = useState(false);
  const [websiteUrl, setWebsiteUrl] = useState("");
  const [productDescription, setProductDescription] = useState("");
  const [running, setRunning] = useState(false);

  const loadDiagnostics = useCallback(async () => {
    if (!canManage || typeof fetch !== "function") return;
    try {
      const url = `${apiBase.replace(/\/+$/, "")}/quills/${encodeURIComponent(workspaceId)}/settings/widget/diagnostics`;
      const res = await fetch(url, { credentials: "include" });
      if (!res.ok) return;
      const data = (await res.json()) as Partial<WidgetDiagnosticsPayload>;
      if (Array.isArray(data?.checks))
        setDiag(data as WidgetDiagnosticsPayload);
    } catch {
      // Non-fatal in offline/test environments.
    }
  }, [apiBase, canManage, workspaceId]);

  useEffect(() => {
    void loadDiagnostics();
  }, [loadDiagnostics]);

  const runQuickSetup = async () => {
    setRunning(true);
    try {
      const url = `${apiBase.replace(/\/+$/, "")}/quills/${encodeURIComponent(workspaceId)}/settings/widget/quick-setup`;
      const res = await fetch(url, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(websiteUrl.trim() ? { websiteUrl: websiteUrl.trim() } : {}),
          ...(productDescription.trim()
            ? { productDescription: productDescription.trim() }
            : {}),
        }),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      toast.success(t("team-share.widget.quickSetupDone"));
      setOpenSetup(false);
      await loadDiagnostics();
    } catch {
      toast.error(t("team-share.widget.quickSetupFailed"));
    } finally {
      setRunning(false);
    }
  };

  if (!diag && !canManage) return null;

  return (
    <div className="grid gap-3 rounded-xl border border-border bg-muted/20 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="grid gap-0.5">
          <h3 className="text-sm font-medium">
            {t("team-share.widget.healthTitle")}
          </h3>
          <p className="text-xs text-muted-foreground">
            {t("team-share.widget.healthText")}
          </p>
        </div>
        {canManage ? (
          <Button
            size="xs"
            variant="outline"
            onClick={() => setOpenSetup((v) => !v)}
          >
            {t("team-share.widget.quickSetup")}
          </Button>
        ) : null}
      </div>

      {diag ? (
        <ul className="grid gap-1.5 text-xs">
          {diag.checks.map((item) => (
            <li key={item.id} className="flex items-center gap-2">
              <span
                aria-hidden="true"
                className={`size-2 shrink-0 rounded-full ${DOT_CLASS[item.status]}`}
              />
              <span className="text-foreground">{item.message}</span>
            </li>
          ))}
        </ul>
      ) : null}

      {openSetup && canManage ? (
        <QuickSetupForm
          websiteUrl={websiteUrl}
          productDescription={productDescription}
          running={running}
          onWebsiteChange={setWebsiteUrl}
          onDescChange={setProductDescription}
          onSubmit={() => void runQuickSetup()}
        />
      ) : null}
    </div>
  );
}
