import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { ListWebhooksResponse } from "../../../api/team/list-webhooks";
import type { CreateWebhookRequest } from "../../../api/team/create-webhook";
import { useTeamRuntime } from "../../../team/runtime";
import { toast } from "../../../ui/upstream";
import { useCreateWebhook } from "../../../hooks/team/use-create-webhook";
import { useUpdateWebhook } from "../../../hooks/team/use-update-webhook";
import { useDeleteWebhook } from "../../../hooks/team/use-delete-webhook";
import { useRotateWebhookSecret } from "../../../hooks/team/use-rotate-webhook-secret";
type Hook = ListWebhooksResponse["webhooks"][number];

export function useWebhookManagement() {
  const { workspaceId, viewer } = useTeamRuntime();
  const { t } = useTranslation("quills");
  const [secret, setSecret] = useState("");
  const [editing, edit] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<{
    kind: "rotate" | "delete";
    hook: Hook;
  } | null>(null);
  const create = useCreateWebhook(viewer, setSecret);
  const rotate = useRotateWebhookSecret(viewer, setSecret);
  const update = useUpdateWebhook(viewer);
  const remove = useDeleteWebhook(viewer);
  const busy = [create, rotate, update, remove].some((op) => op.isPending);
  const onError = () => toast.error(t("hooks.failure"));
  function accept() {
    if (!confirm || busy) return;
    const param = { workspaceId, webhookId: confirm.hook.id };
    const options = { onSuccess: () => setConfirm(null), onError };
    if (confirm.kind === "rotate") rotate.mutate({ param }, options);
    else remove.mutate({ param }, options);
  }
  function pause(hook: Hook) {
    update.mutate(
      {
        param: { workspaceId, webhookId: hook.id },
        json: { status: hook.status === "active" ? "disabled" : "active" },
      },
      { onError },
    );
  }
  async function save(json: CreateWebhookRequest["json"]) {
    if (!editing || busy) return;
    if (editing === "new")
      await create.mutateAsync({ param: { workspaceId }, json });
    else
      await update.mutateAsync({
        param: { workspaceId, webhookId: editing },
        json,
      });
    edit(null);
  }
  return {
    secret,
    clear: () => setSecret(""),
    editing,
    edit,
    confirm,
    setConfirm,
    busy,
    accept,
    pause,
    save,
  };
}
