import { ChevronRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { useListWebhooks } from "../../../hooks/team/use-list-webhooks";
import {
  Button,
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
  ConfirmDialog,
  SettingsCard,
  Dialog,
  DialogPopup,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogPanel,
} from "../../../ui/upstream";
import { CopyField } from "../../../ui/copy-field";
import { WebhookEditor } from "./webhook-editor";
import { WebhookRow } from "./webhook-row";
import { useWebhookManagement } from "../use-webhook-management";

const verify = `import { createHmac, timingSafeEqual } from "node:crypto";
function verify(ts, signature, rawBody, secret) {
  if (typeof ts !== "string" || typeof signature !== "string") return false;
  if (!/^\\d{10}$/.test(ts) ||
      Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const digest = createHmac("sha256", secret)
    .update(ts + ".").update(rawBody).digest("hex");
  const expected = Buffer.from("sha256=" + digest);
  const supplied = Buffer.from(signature);
  return supplied.length === expected.length &&
    timingSafeEqual(supplied, expected);
}`;

export interface WebhookManagementProps {
  workspaceId: string;
}
export function WebhookManagement({ workspaceId }: WebhookManagementProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const list = useListWebhooks({ param: { workspaceId } }, viewer);
  const state = useWebhookManagement();
  const rows = list.data?.webhooks ?? [];
  const rotating = state.confirm?.kind === "rotate";
  return (
    <TeamStateView
      loading={list.isPending}
      problem={list.error}
      onRetry={() => void list.refetch()}
    >
      <div className="space-y-3">
        <Button
          size="sm"
          disabled={rows.length >= 25 || state.busy}
          onClick={() => state.edit("new")}
        >
          {t("hooks.add")}
        </Button>
        <SettingsCard>
          {!rows.length && (
            <p className="p-4 text-sm">
              {t("settings-connections.api.webhooks.empty")}
            </p>
          )}
          {rows.map((hook) => (
            <WebhookRow key={hook.id} state={state} hook={hook} />
          ))}
        </SettingsCard>
        <Collapsible>
          <CollapsibleTrigger className="inline-flex items-center gap-1.5 text-sm data-panel-open:[&_svg]:rotate-90">
            <ChevronRight
              aria-hidden="true"
              className="size-3.5 shrink-0 transition-transform duration-150 motion-reduce:transition-none"
            />
            {t("hooks.signature")}
          </CollapsibleTrigger>
          <CollapsiblePanel>
            <p className="py-2 text-sm">
              {t("hooks.verify", {
                timestampHeader: "x-kaneo-timestamp",
                signatureHeader: "x-kaneo-signature",
                deliveryHeader: "x-kaneo-delivery",
              })}
            </p>
            <pre className="overflow-auto rounded-md bg-muted p-3 text-xs">
              {verify}
            </pre>
          </CollapsiblePanel>
        </Collapsible>
      </div>
      {state.editing && (
        <WebhookEditor
          state={state}
          webhookId={state.editing}
          available={list.data?.availableEvents ?? []}
        />
      )}
      <ConfirmDialog
        open={Boolean(state.confirm)}
        onOpenChange={(value) => {
          if (!value) state.setConfirm(null);
        }}
        title={rotating ? t("hooks.rotate") : t("hooks.delete")}
        description={
          rotating ? t("hooks.rotateWarning") : t("hooks.deleteWarning")
        }
        confirmLabel={rotating ? t("hooks.rotate") : t("hooks.delete")}
        pending={state.busy}
        onConfirm={state.accept}
      />
      {state.secret && (
        <Dialog
          open
          onOpenChange={(open) => {
            if (!open) state.clear();
          }}
        >
          <DialogPopup>
            <DialogHeader>
              <DialogTitle>{t("hooks.secret")}</DialogTitle>
              <DialogDescription>{t("hooks.once")}</DialogDescription>
            </DialogHeader>
            <DialogPanel>
              <CopyField label={t("hooks.secret")} value={state.secret} />
              <Button className="mt-4" onClick={state.clear}>
                {t("hooks.done")}
              </Button>
            </DialogPanel>
          </DialogPopup>
        </Dialog>
      )}
    </TeamStateView>
  );
}
