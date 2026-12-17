import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/settings/confirm-dialog";
import useAuth from "@/components/providers/auth-provider/hooks/use-auth";
import useResetAdminUserTwoFactor from "@/hooks/mutations/admin/use-reset-admin-user-two-factor";
import { toast } from "@/lib/toast";
import type { AdminUser } from "@/fetchers/admin/types";

export function ResetTwoFactor({
  target,
  isSelf,
}: {
  target: AdminUser;
  isSelf: boolean;
}) {
  const { user } = useAuth();
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const reset = useResetAdminUserTwoFactor();
  const allowed =
    target.twoFactorEnabled &&
    !isSelf &&
    user?.role?.split(",").includes("admin");
  return (
    <div className="flex items-center justify-between gap-2 text-sm">
      <span>
        {target.twoFactorEnabled
          ? t("auth:factor.enabled")
          : t("auth:factor.disabled")}
      </span>
      {allowed && (
        <Button variant="outline" onClick={() => setOpen(true)}>
          {t("auth:factor.reset")}
        </Button>
      )}
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("auth:factor.reset")}
        description={t("auth:factor.resetWarning", { name: target.name })}
        confirmLabel={t("auth:factor.reset")}
        pending={reset.isPending}
        onConfirm={() =>
          reset.mutate(target.id, {
            onSuccess: () => {
              setOpen(false);
              toast.success(t("auth:factor.removed"));
            },
            onError: () => toast.error(t("auth:factor.resetFailed")),
          })
        }
      />
    </div>
  );
}
