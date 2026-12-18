import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useCreateSupportProduct } from "../../../hooks/team/use-create-support-product";
import { useUpdateSupportProduct } from "../../../hooks/team/use-update-support-product";
import type { ListSupportProductsResponse } from "../../../api/team/list-support-products";
import { useTeamRuntime } from "../../../team/runtime";
import { ProductDestinations } from "./product-destinations";
import { z } from "zod";
import { PortalForm } from "../../../ui/portal-form";
import { Button, Checkbox, Label, Input, toast } from "../../../ui/upstream";
import { defaultProductColor } from "../brand-colors";
import { ProductInstall } from "./product-install";
type Product = ListSupportProductsResponse["products"][number];
export interface ProductEditorProps {
  workspaceId: string;
  current: Product | null;
  products: Product[];
  close: () => void;
}
const schema = z.object({
  name: z.string().trim().min(1).max(70),
  slug: z
    .string()
    .max(48)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  color: z.string().regex(/^#[0-9a-f]{6}$/i),
  active: z.boolean(),
});
function saveProblem(
  error: unknown,
  t: ReturnType<typeof useTranslation<"quills">>["t"],
) {
  if (
    error &&
    typeof error === "object" &&
    "kind" in error &&
    (error.kind === "notFound" || error.kind === "conflict")
  ) {
    const message =
      error.kind === "conflict"
        ? t("settings-workspace.products.conflict")
        : t("settings-workspace.products.failed");
    return { kind: "invalid" as const, issues: [{ path: "", message }] };
  }
  throw error;
}
function useProductEditor({ workspaceId, current, close }: ProductEditorProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();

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

  const { publicBoardId, memberBoardId } = selected;
  const onSuccess = () => {
    toast.success(t("settings-workspace.products.saved"));
    close();
  };
  const save = async (values: z.infer<typeof schema>) => {
    const { name, slug, color, active } = values;
    const fields = {
      name,
      color,
      teamId: selected.teamId || null,
      brandId: selected.brandId || null,
      helpCategoryId: selected.helpCategoryId || null,
    };
    try {
      const existingBoards = adopt
        ? { publicBoardId, memberBoardId }
        : undefined;
      if (current)
        await update.mutateAsync(
          {
            param: { workspaceId, productId: current.id },
            json: { ...fields, active },
          },
          { onSuccess },
        );
      else
        await create.mutateAsync(
          {
            param: { workspaceId },
            json: { ...fields, slug, existingBoards },
          },
          { onSuccess },
        );
    } catch (error) {
      return saveProblem(error, t);
    }
  };
  return { selected, setSelected, adopt, setAdopt, save };
}
export function ProductEditor(props: ProductEditorProps) {
  const { workspaceId, current, products, close } = props;
  const { t } = useTranslation("quills");
  const { selected, setSelected, adopt, setAdopt, save } =
    useProductEditor(props);
  const { publicBoardId, memberBoardId } = selected;
  const color = current?.color ?? defaultProductColor;
  return (
    <div className="grid gap-4 rounded-xl border p-4">
      <PortalForm
        schema={schema}
        defaultValues={{
          name: current?.name ?? "",
          slug: current?.slug ?? "",
          color,
          active: current?.active ?? true,
        }}
        submitKey="settings-workspace.products.save"
        submitParams={() =>
          adopt && (!publicBoardId || !memberBoardId) ? null : {}
        }
        onSubmit={save}
        footer={({ formState }) => (
          <Button
            type="button"
            variant="outline"
            disabled={formState.isSubmitting}
            onClick={close}
          >
            {t("settings-workspace.products.cancel")}
          </Button>
        )}
      >
        {({ register, watch, setValue, formState: { errors } }) => (
          <>
            {current && (
              <Label>
                <Checkbox
                  checked={watch("active")}
                  onCheckedChange={(checked) =>
                    setValue("active", checked === true, { shouldDirty: true })
                  }
                />
                {t("settings-workspace.products.active")}
              </Label>
            )}
            <Label>
              {t("settings-workspace.products.name")}
              <Input
                {...register("name")}
                required
                maxLength={70}
                aria-invalid={!!errors.name}
              />
            </Label>
            <Label>
              {t("settings-workspace.products.slug")}
              <Input
                {...register("slug")}
                required
                readOnly={!!current}
                maxLength={48}
                aria-invalid={!!errors.slug}
              />
            </Label>
            <p className="text-muted-foreground text-xs">
              {t("settings-workspace.products.hint")}
            </p>
            <Label>
              {t("settings-workspace.products.color")}
              <Input type="color" defaultValue={color} {...register("color")} />
            </Label>
            {Object.entries(errors).map(
              ([key, issue]) =>
                key !== "root" && (
                  <p key={key} role="alert">
                    {issue.message}
                  </p>
                ),
            )}
            <ProductDestinations
              workspaceId={workspaceId}
              current={current}
              products={products}
              selected={selected}
              setSelected={setSelected}
              adopt={adopt}
              setAdopt={setAdopt}
            />
          </>
        )}
      </PortalForm>
      {current && (
        <ProductInstall workspaceId={workspaceId} product={current} />
      )}
    </div>
  );
}
