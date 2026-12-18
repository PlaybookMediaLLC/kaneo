import { useTranslation } from "react-i18next";
import type { GetPortalProductResponse } from "../../api/portal/get-portal-product";
import { portalHref } from "../../core/portal-href";
export function ProductHeader({
  workspaceId,
  product,
}: {
  workspaceId: string;
  product: GetPortalProductResponse;
}) {
  const { t } = useTranslation("quills");
  const board = (id: string) =>
    portalHref(workspaceId, `boards/${id}`, { product: product.slug });
  return (
    <section
      className="mb-6 grid gap-3 border-s-4 ps-4"
      style={{ borderInlineStartColor: product.color }}
    >
      <h2 className="font-semibold text-xl">{product.name}</h2>
      <nav
        className="flex flex-wrap gap-4 text-sm underline"
        aria-label={product.name}
      >
        {product.publicBoardId && (
          <a href={board(product.publicBoardId)}>
            {t("support.productPublic")}
          </a>
        )}
        {product.memberBoardId && (
          <a href={board(product.memberBoardId)}>
            {t("support.productMembers")}
          </a>
        )}
        {product.collection && (
          <a
            href={portalHref(
              workspaceId,
              `hc/en/collections/${product.collection}`,
              { product: product.slug },
            )}
          >
            {t("support.productHelp")}
          </a>
        )}
      </nav>
    </section>
  );
}
