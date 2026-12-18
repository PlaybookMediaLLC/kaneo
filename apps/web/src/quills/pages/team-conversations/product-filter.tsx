import { useTranslation } from "react-i18next";
import { SettingSelect } from "../../ui/setting-select";
export function ProductFilter({
  products,
  value,
  onChange,
}: {
  products?: { id: string; name: string }[];
  value?: string;
  onChange: (value?: string) => void;
}) {
  const { t } = useTranslation("quills");
  if (!products?.length && !value) return null;
  return (
    <SettingSelect
      label={t("team-conversations.product")}
      value={value ?? "all"}
      options={[
        { value: "all", label: t("team-conversations.allProducts") },
        { value: "unassigned", label: t("team-conversations.noProduct") },
        ...(products ?? []).map((p) => ({ value: p.id, label: p.name })),
      ]}
      onValueChange={async (next) =>
        onChange(next === "all" ? undefined : next)
      }
    />
  );
}
