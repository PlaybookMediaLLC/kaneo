import { resolveApiBaseUrl } from "@kaneo/libs";
import { normalizeOrigin } from "../../team-share/platform-snippets";
import { useTranslation } from "react-i18next";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { portalHref } from "../../../core/portal-href";
import { Button, copyToClipboard, toast } from "../../../ui/upstream";
type Product = ListSupportProductsResponse["products"][number];
export interface ProductInstallProps {
  workspaceId: string;
  product: Product;
}
export function ProductInstall({ workspaceId, product }: ProductInstallProps) {
  const { t } = useTranslation("quills");
  const code =
    'import { Quills } from "@quills/widget"\nQuills.init(' +
    JSON.stringify(
      {
        instanceUrl: normalizeOrigin(
          new URL(
            resolveApiBaseUrl(import.meta.env.VITE_API_URL),
            window.location.origin,
          ).href,
        ).origin,
        workspace: workspaceId,
        product: product.slug,
      },
      null,
      2,
    ) +
    ")";
  const copy = async () => {
    if (await copyToClipboard(code))
      toast.success(t("settings-workspace.products.copied"));
    else toast.error(t("settings-workspace.products.copyFailed"));
  };
  return (
    <div className="grid gap-2 border-t pt-4 text-sm">
      <p>{t("settings-workspace.products.availability")}</p>
      <h3 className="font-medium">{t("settings-workspace.products.boards")}</h3>
      {product.publicBoardId && (
        <a
          className="underline"
          href={portalHref(workspaceId, "boards/" + product.publicBoardId, {
            product: product.slug,
          })}
        >
          {t("settings-workspace.products.public")}
        </a>
      )}
      {product.memberBoardId && (
        <a
          className="underline"
          href={portalHref(workspaceId, "boards/" + product.memberBoardId, {
            product: product.slug,
          })}
        >
          {t("settings-workspace.products.members")}
        </a>
      )}
      <h3 className="font-medium">
        {t("settings-workspace.products.install")}
      </h3>
      <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs">
        {code}
      </pre>
      <Button variant="outline" type="button" onClick={() => void copy()}>
        {t("settings-workspace.products.copy")}
      </Button>
    </div>
  );
}
