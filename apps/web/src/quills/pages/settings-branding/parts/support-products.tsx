import { resolveApiBaseUrl } from "@kaneo/libs";
import { normalizeOrigin } from "../../team-share/platform-snippets";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useListSupportProducts } from "../../../hooks/team/use-list-support-products";
import { useCreateSupportProduct } from "../../../hooks/team/use-create-support-product";
import { useUpdateSupportProduct } from "../../../hooks/team/use-update-support-product";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { useTeamRuntime } from "../../../team/runtime";
import { TeamStateView } from "../../../team/team-state-view";
import { ProductDestinations } from "./product-destinations";
import {
  Button,
  Input,
  Label,
  SettingsSection,
  copyToClipboard,
  toast,
} from "../../../ui/upstream";
import { portalHref } from "../../../core/portal-href";

type Product = ListSupportProductsResponse["products"][number];
type Props = { workspaceId: string };
export function SupportProducts({ workspaceId }: Props) {
  const { t } = useTranslation("quills");
  const [show, setShow] = useState(false);
  if (!useTeamRuntime().permissions.manageSettings) return null;
  return (
    <SettingsSection title={t("settings-workspace.products.title")}>
      <p className="text-muted-foreground text-sm">
        {t("settings-workspace.products.description")}
      </p>
      <Button
        type="button"
        variant="outline"
        aria-expanded={show}
        onClick={() => setShow(!show)}
      >
        {t("settings-workspace.products.manage")}
      </Button>
      {show && <ProductList workspaceId={workspaceId} />}
    </SettingsSection>
  );
}

function ProductList({ workspaceId }: Props) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const products = useListSupportProducts({ param: { workspaceId } }, viewer);
  const [edit, setEdit] = useState<Product | null>();
  return (
    <TeamStateView loading={products.isPending} problem={products.error}>
      <div className="grid gap-3">
        {products.data?.products.map((item) => (
          <div
            key={item.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3"
          >
            <Button type="button" variant="ghost" onClick={() => setEdit(item)}>
              <span
                className="size-3 rounded-full"
                style={{ backgroundColor: item.color }}
              />
              {item.name}
            </Button>
            <span className="text-muted-foreground text-xs">{item.slug}</span>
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
  );
}

function ProductEditor({
  workspaceId,
  current,
  products,
  close,
}: Props & {
  current: Product | null;
  products: Product[];
  close: () => void;
}) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const param = { workspaceId };
  const create = useCreateSupportProduct(viewer);
  const update = useUpdateSupportProduct(viewer);
  const [adopt, setAdopt] = useState(false);
  const [selected, setSelected] = useState({
    teamId: current?.teamId ?? "",
    brandId: current?.brandId ?? "",
    helpCategoryId: current?.helpCategoryId ?? "",
    publicBoardId: "",
    memberBoardId: "",
  });
  const pending = create.isPending || update.isPending;
  const error = create.error ?? update.error;
  const save = async (form: FormData) => {
    const fields = {
      name: String(form.get("name")).trim(),
      color: String(form.get("color")),
      teamId: selected.teamId || null,
      brandId: selected.brandId || null,
      helpCategoryId: selected.helpCategoryId || null,
    };
    const onSuccess = () => {
      toast.success(t("settings-workspace.products.saved"));
      close();
    };
    if (current)
      update.mutate(
        {
          param: { workspaceId, productId: current.id },
          json: { ...fields, active: form.has("active") },
        },
        { onSuccess },
      );
    else
      create.mutate(
        {
          param,
          json: {
            ...fields,
            slug: String(form.get("slug")),
            ...(adopt
              ? {
                  existingBoards: {
                    publicBoardId: selected.publicBoardId,
                    memberBoardId: selected.memberBoardId,
                  },
                }
              : {}),
          },
        },
        { onSuccess },
      );
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void save(new FormData(e.currentTarget));
      }}
      className="grid gap-4 rounded-xl border p-4"
    >
      <ProductBasics current={current} />
      <ProductDestinations
        workspaceId={workspaceId}
        current={current}
        products={products}
        selected={selected}
        setSelected={setSelected}
        adopt={adopt}
        setAdopt={setAdopt}
      />
      {error && (
        <p role="alert">
          {error.kind === "conflict"
            ? t("settings-workspace.products.conflict")
            : t("settings-workspace.products.failed")}
        </p>
      )}
      <div className="flex gap-2">
        <Button
          type="submit"
          disabled={
            pending ||
            (adopt && (!selected.publicBoardId || !selected.memberBoardId))
          }
        >
          {t("settings-workspace.products.save")}
        </Button>
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          onClick={close}
        >
          {t("settings-workspace.products.cancel")}
        </Button>
      </div>
      {current && <Install workspaceId={workspaceId} product={current} />}
    </form>
  );
}
function ProductBasics({ current }: { current: Product | null }) {
  const { t } = useTranslation("quills");
  return (
    <>
      {" "}
      {current && (
        <Label>
          <input
            name="active"
            type="checkbox"
            defaultChecked={current.active}
          />
          {t("settings-workspace.products.active")}
        </Label>
      )}{" "}
      <Label>
        {t("settings-workspace.products.name")}
        <Input
          name="name"
          type="text"
          required
          maxLength={70}
          defaultValue={current?.name}
        />
      </Label>
      <Label>
        {t("settings-workspace.products.slug")}
        <Input
          name="slug"
          type="text"
          required
          readOnly={!!current}
          maxLength={48}
          pattern="[a-z0-9]+(-[a-z0-9]+)*"
          defaultValue={current?.slug}
          placeholder="shots"
        />
      </Label>
      <p className="text-muted-foreground text-xs">
        {t("settings-workspace.products.hint")}
      </p>
      <Label>
        {t("settings-workspace.products.color")}
        <Input
          name="color"
          type="color"
          defaultValue={current?.color ?? "#4f46e5"}
        />
      </Label>
    </>
  );
}
function Install({ workspaceId, product }: Props & { product: Product }) {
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
      <pre className="overflow-auto rounded-lg bg-muted p-3 text-xs">
        {code}
      </pre>
      <Button variant="outline" type="button" onClick={() => void copy()}>
        {t("settings-workspace.products.copy")}
      </Button>
    </div>
  );
}
