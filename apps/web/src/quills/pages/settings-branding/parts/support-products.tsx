import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListSupportProducts } from "../../../hooks/team/use-list-support-products";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { portalHref } from "../../../core/portal-href";
import { Button, SettingsSection } from "../../../ui/upstream";
import { ProductEditor } from "./product-editor";
type Product = ListSupportProductsResponse["products"][number];
export interface SupportProductsProps {
  workspaceId: string;
}
export function SupportProducts({ workspaceId }: SupportProductsProps) {
  const { t } = useTranslation("quills");
  const [show, setShow] = useState(false);
  const { viewer, permissions } = useTeamRuntime();
  const [edit, setEdit] = useState<Product | null>();
  const products = useListSupportProducts(
    {
      param: {
        workspaceId: show && permissions.manageSettings ? workspaceId : "",
      },
    },
    viewer,
  );
  if (!permissions.manageSettings) return null;
  return (
    <SettingsSection title={t("settings-workspace.products.title")}>
      <p className="text-muted-foreground text-sm">
        {t("settings-workspace.products.description")}
      </p>
      <Button
        type="button"
        variant="outline"
        aria-expanded={show}
        onClick={() => {
          setEdit(undefined);
          setShow(!show);
        }}
      >
        {t("settings-workspace.products.manage")}
      </Button>
      {show && (
        <TeamStateView loading={products.isPending} problem={products.error}>
          <div className="grid gap-3">
            {products.data?.products.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
              >
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEdit(item)}
                >
                  {item.name}
                </Button>
                <span className="text-muted-foreground text-xs">
                  {item.slug}
                </span>
                {item.active ? (
                  <a
                    className="text-sm underline"
                    href={portalHref(workspaceId, "support", {
                      product: item.slug,
                    })}
                  >
                    {t("settings-workspace.products.link")}
                  </a>
                ) : (
                  <span>{t("settings-workspace.products.paused")}</span>
                )}
              </div>
            ))}
            {edit === undefined ? (
              <Button type="button" onClick={() => setEdit(null)}>
                {t("settings-workspace.products.create")}
              </Button>
            ) : (
              <ProductEditor
                key={edit?.id ?? "new"}
                workspaceId={workspaceId}
                current={edit}
                products={products.data?.products ?? []}
                close={() => setEdit(undefined)}
              />
            )}
          </div>
        </TeamStateView>
      )}
    </SettingsSection>
  );
}
