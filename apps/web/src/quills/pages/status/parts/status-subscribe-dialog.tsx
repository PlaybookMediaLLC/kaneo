import { Bell } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { GetPublicStatusPageResponse } from "../../../api/status/get-public-status-page";
import { portalHref } from "../../../core/portal-href";
import { portalSignInHref } from "../../../core/portal-sign-in-href";
import type { Viewer } from "../../../core/types";
import { useOptionalPortalRuntime } from "../../../portal/runtime";
import {
  Badge,
  Button,
  Dialog,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogPanel,
  DialogPopup,
  DialogTitle,
  DialogTrigger,
  getSafeRedirectPath,
} from "../../../ui/upstream";
import { useStatusSubscribe } from "../use-status-subscribe";
import { StatusSubscribeBody } from "./status-subscribe-body";

type StatusComponent =
  GetPublicStatusPageResponse["ungroupedComponents"][number];

export interface StatusSubscribeDialogProps {
  workspaceId: string;
  viewer: Viewer;
  components: readonly StatusComponent[];
}

/** Public status page subscription dialog backed by the portal status subscription API. */
export function StatusSubscribeDialog({
  workspaceId,
  viewer,
  components,
}: StatusSubscribeDialogProps) {
  const { t } = useTranslation("quills");
  const signIn = useOptionalPortalRuntime()?.access?.signIn;
  const ctrl = useStatusSubscribe(workspaceId, viewer);
  const signInHref = portalSignInHref(
    workspaceId,
    getSafeRedirectPath(portalHref(workspaceId, "status")) ??
      portalHref(workspaceId),
    signIn,
  );

  return (
    <Dialog open={ctrl.open} onOpenChange={ctrl.setOpen}>
      <DialogTrigger
        render={<Button type="button" variant="outline" size="sm" />}
      >
        <Bell className="size-3.5" aria-hidden="true" />
        {t("status.subscribe.button")}
        {ctrl.isSubscribed ? (
          <Badge variant="secondary" size="sm">
            {t("status.subscribe.subscribedBadge")}
          </Badge>
        ) : null}
      </DialogTrigger>
      <DialogPopup className="max-w-md">
        <DialogHeader>
          <DialogTitle>{t("status.subscribe.title")}</DialogTitle>
          <DialogDescription>
            {ctrl.signedIn
              ? t("status.subscribe.description")
              : t("status.subscribe.signInHint")}
          </DialogDescription>
        </DialogHeader>
        <DialogPanel>
          <StatusSubscribeBody
            signedIn={ctrl.signedIn}
            scope={ctrl.scope}
            selectedIds={ctrl.selectedIds}
            components={components}
            signInHref={signInHref}
            ssoOnly={signIn?.mode === "sso"}
            onScopeChange={ctrl.setScope}
            onToggleComponent={ctrl.toggle}
          />
        </DialogPanel>
        <DialogFooter>
          {ctrl.signedIn && ctrl.isSubscribed ? (
            <Button
              type="button"
              variant="ghost"
              disabled={ctrl.busy}
              onClick={() => void ctrl.remove()}
            >
              {t("status.subscribe.unsubscribe")}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() => ctrl.setOpen(false)}
          >
            {t("status.subscribe.close")}
          </Button>
          {ctrl.signedIn ? (
            <Button
              type="button"
              disabled={ctrl.busy}
              onClick={() => void ctrl.submit()}
            >
              {ctrl.isSubscribed
                ? t("status.subscribe.save")
                : t("status.subscribe.submit")}
            </Button>
          ) : null}
        </DialogFooter>
      </DialogPopup>
    </Dialog>
  );
}
