import { useContext } from "react";
import { Search, Star } from "lucide-react";
import { TeamHeaderContext } from "../../../team/header-context";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  getDayPart,
  useCommandPaletteStore,
} from "../../../ui/upstream";
import type { Layout } from "../layout";
import type { SetupModules } from "./setup-checklist";
import { Customize } from "./customize";
import { CreateMenu } from "./create-menu";

export interface ToolbarProps {
  now: number;
  modules?: SetupModules;
  layout: Layout;
  save: (layout: Layout | null) => void;
}

export function Toolbar({ now, modules, layout, save }: ToolbarProps) {
  const { t, i18n } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const openPalette = useCommandPaletteStore((s) => s.openPalette);
  const header = useContext(TeamHeaderContext);
  const date = new Date(now);
  const greeting = {
    morning: t("team.desk.morning"),
    afternoon: t("team.desk.afternoon"),
    evening: t("team.desk.evening"),
  };
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="flex flex-col gap-1.5">
        <p className="text-sm font-medium text-muted-foreground">
          {date.toLocaleDateString(i18n.language, {
            weekday: "long",
            month: "long",
            day: "numeric",
          })}
        </p>
        <h1 className="text-2xl font-semibold tracking-tight outline-none @md/overview:text-3xl">
          {greeting[getDayPart(date)]}
        </h1>
      </div>
      <div className="flex w-full items-center gap-1 @md/overview:w-auto">
        {header && (
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            aria-pressed={header.favorite}
            aria-label={t(
              header.favorite ? "team.unfavorite" : "team.favorite",
            )}
            onClick={() => header.onFavorite(t("team.nav.home"))}
          >
            <Star
              className={header.favorite ? "fill-current" : undefined}
              aria-hidden
            />
          </Button>
        )}
        <Button
          size="icon-sm"
          variant="ghost"
          className="text-muted-foreground"
          onClick={() => openPalette(workspaceId)}
          title={t("team.desk.search")}
          aria-label={t("team.desk.search")}
        >
          <Search aria-hidden />
        </Button>
        <Customize layout={layout} save={save} />
        <div className="ms-auto @md/overview:ms-1">
          <CreateMenu modules={modules} />
        </div>
      </div>
    </header>
  );
}
