import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { Viewer } from "../../core/types";
import { useGetMyStatusSubscription } from "../../hooks/portal/use-get-my-status-subscription";
import { useSubscribeStatus } from "../../hooks/portal/use-subscribe-status";
import { useUnsubscribeStatus } from "../../hooks/portal/use-unsubscribe-status";
import { toast } from "../../ui/upstream";

export function toggleSubscriptionId(
  prev: string[],
  id: string,
  checked: boolean,
): string[] {
  return checked
    ? [...new Set([...prev, id])]
    : prev.filter((item) => item !== id);
}

export function buildSubscriptionPayload(
  scope: "page" | "components",
  ids: string[],
) {
  return scope === "components"
    ? { scope: "components" as const, componentIds: ids }
    : { scope: "page" as const };
}

async function runAction(
  work: () => Promise<unknown>,
  okMessage: string,
  failMessage: string,
  onSuccess: () => void,
) {
  try {
    await work();
    toast.success(okMessage);
    onSuccess();
  } catch {
    toast.error(failMessage);
  }
}

/** Manages state and mutations for the public status page subscribe dialog. */
export function useStatusSubscribe(workspaceId: string, viewer: Viewer) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(false);
  const [scope, setScope] = useState<"page" | "components">("page");
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const signedIn = viewer.kind === "user";
  const subscription = useGetMyStatusSubscription(
    { param: { workspace: open && signedIn ? workspaceId : "" } },
    viewer,
  );
  const subscribe = useSubscribeStatus(viewer);
  const unsubscribe = useUnsubscribeStatus(viewer);

  useEffect(() => {
    if (!subscription.data) return;
    setScope(subscription.data.scope);
    setSelectedIds(subscription.data.componentIds);
  }, [subscription.data]);

  const close = () => setOpen(false);
  const fail = t("status.subscribe.failed");
  const submit = () => {
    if (scope === "components" && selectedIds.length === 0) {
      toast.error(t("status.subscribe.chooseComponents"));
      return Promise.resolve();
    }
    const json = buildSubscriptionPayload(scope, selectedIds);
    return runAction(
      () => subscribe.mutateAsync({ param: { workspace: workspaceId }, json }),
      t("status.subscribe.saved"),
      fail,
      close,
    );
  };
  const remove = () =>
    runAction(
      () => unsubscribe.mutateAsync({ param: { workspace: workspaceId } }),
      t("status.subscribe.unsubscribed"),
      fail,
      close,
    );
  const toggle = (id: string, checked: boolean) =>
    setSelectedIds((prev) => toggleSubscriptionId(prev, id, checked));

  return {
    open,
    setOpen,
    scope,
    setScope,
    selectedIds,
    signedIn,
    submit,
    remove,
    toggle,
    busy: subscribe.isPending || unsubscribe.isPending,
    isSubscribed: subscription.data?.subscribed === true,
  };
}
