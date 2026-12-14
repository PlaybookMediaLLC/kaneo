import { Search } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Input, Tabs, TabsList, TabsTab } from "../../../ui/upstream";

export type SurfaceFilter = "all" | "support" | "feedback";

export interface MacroToolbarProps {
  surface: SurfaceFilter;
  search: string;
  onSurfaceChange: (next: SurfaceFilter) => void;
  onSearchChange: (next: string) => void;
}

export function MacroToolbar({
  surface,
  search,
  onSurfaceChange,
  onSearchChange,
}: MacroToolbarProps) {
  const { t } = useTranslation("quills");
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <Tabs
        value={surface}
        onValueChange={(next) => onSurfaceChange(next as SurfaceFilter)}
      >
        <TabsList>
          <TabsTab value="all">{t("support-ops.macros.surfaces.all")}</TabsTab>
          <TabsTab value="support">
            {t("support-ops.macros.surfaces.support")}
          </TabsTab>
          <TabsTab value="feedback">
            {t("support-ops.macros.surfaces.feedback")}
          </TabsTab>
        </TabsList>
      </Tabs>
      <div className="relative w-full sm:w-64">
        <Search
          className="pointer-events-none absolute top-2.5 left-2.5 size-4 text-muted-foreground"
          aria-hidden="true"
        />
        <Input
          size="sm"
          value={search}
          placeholder={t("support-ops.macros.searchPlaceholder")}
          aria-label={t("support-ops.macros.searchPlaceholder")}
          onChange={(e) => onSearchChange(e.target.value)}
          className="pl-8"
        />
      </div>
    </div>
  );
}
