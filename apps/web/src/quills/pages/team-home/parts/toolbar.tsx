import { useContext } from "react";
import { Search, Star } from "lucide-react";
import { TeamHeaderContext } from "../../../team/header-context";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import {
  Button,
  ShortcutKeys,
  useCommandPaletteStore,
} from "../../../ui/upstream";
import type { Layout } from "../layout";
import type { SetupModules } from "./setup-checklist";
import { Customize } from "./customize";
import { CreateMenu } from "./create-menu";
export function Toolbar({
  modules,
  layout,
  save,
}: {
  modules?: SetupModules;
  layout: Layout;
  save: (layout: Layout | null) => void;
}) {
  const { t } = useTranslation("quills");
  const { workspaceId } = useTeamRuntime();
  const openPalette = useCommandPaletteStore((s) => s.openPalette);
  const header = useContext(TeamHeaderContext);
  return (
    <header className="flex items-center gap-2">
      <h1 className="min-w-0 text-[24px] leading-8 font-semibold tracking-tight">
        {t("team.nav.home")}
      </h1>
      {header && (
        <Button
          variant="ghost"
          size="icon-sm"
          className="desk-tool-label text-muted-foreground"
          aria-pressed={header.favorite}
          aria-label={t(header.favorite ? "team.unfavorite" : "team.favorite")}
          onClick={() => header.onFavorite(t("team.nav.home"))}
        >
          <Star
            className={header.favorite ? "fill-current" : undefined}
            aria-hidden
          />
        </Button>
      )}
      <div className="flex-1" />
      <Button
        size="sm"
        variant="ghost"
        onClick={() => openPalette(workspaceId)}
        aria-label={t("team.desk.search")}
      >
        <Search aria-hidden />
        <span className="desk-tool-label">
          {t("team.desk.search")}{" "}
          <ShortcutKeys id="openCommandMenu" tone="muted" />
        </span>
      </Button>
      <Customize layout={layout} save={save} />
      <CreateMenu modules={modules} />
    </header>
  );
}
