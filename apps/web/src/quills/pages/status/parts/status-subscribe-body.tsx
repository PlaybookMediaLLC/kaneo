import { useTranslation } from "react-i18next";
import type { GetPublicStatusPageResponse } from "../../../api/status/get-public-status-page";
import { PortalOtpSignIn } from "../../../portal/portal-otp-sign-in";
import { Button, Checkbox } from "../../../ui/upstream";

type StatusComponent =
  GetPublicStatusPageResponse["ungroupedComponents"][number];

export interface StatusSubscribeBodyProps {
  signedIn: boolean;
  scope: "page" | "components";
  selectedIds: readonly string[];
  components: readonly StatusComponent[];
  signInHref: string | null;
  ssoOnly: boolean;
  onScopeChange: (scope: "page" | "components") => void;
  onToggleComponent: (id: string, checked: boolean) => void;
}

/** Body of the status subscription dialog: scope/component checkboxes when signed in, or sign-in flow. */
export function StatusSubscribeBody({
  signedIn,
  scope,
  selectedIds,
  components,
  signInHref,
  ssoOnly,
  onScopeChange,
  onToggleComponent,
}: StatusSubscribeBodyProps) {
  const { t } = useTranslation("quills");

  if (!signedIn) {
    return (
      <div className="space-y-3">
        {signInHref ? (
          <Button render={<a href={signInHref} />} className="w-full">
            {t("status.subscribe.signIn")}
          </Button>
        ) : null}
        {!ssoOnly ? <PortalOtpSignIn /> : null}
      </div>
    );
  }

  return (
    <div className="space-y-3 text-sm">
      <label className="flex items-center gap-2">
        <input
          type="radio"
          name="status-scope"
          checked={scope === "page"}
          onChange={() => onScopeChange("page")}
        />
        <span>{t("status.subscribe.allComponents")}</span>
      </label>
      {components.length > 0 ? (
        <label className="flex items-center gap-2">
          <input
            type="radio"
            name="status-scope"
            checked={scope === "components"}
            onChange={() => onScopeChange("components")}
          />
          <span>{t("status.subscribe.selectedComponents")}</span>
        </label>
      ) : null}
      {scope === "components" && components.length > 0 ? (
        <ul className="max-h-48 space-y-2 overflow-y-auto rounded-lg border border-border p-3">
          {components.map((component) => (
            <li key={component.id}>
              <label className="flex items-center gap-2">
                <Checkbox
                  checked={selectedIds.includes(component.id)}
                  onCheckedChange={(checked) =>
                    onToggleComponent(component.id, checked === true)
                  }
                />
                <span>{component.name}</span>
              </label>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
