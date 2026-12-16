import { ArrowDown, ArrowUp, Columns2, SlidersHorizontal } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  Button,
  Sheet,
  SheetContent,
  SheetHeader,
  SheetPanel,
  SheetTitle,
  SheetTrigger,
} from "../../../ui/upstream";
import {
  focuses,
  preset,
  move,
  toggle,
  sections,
  type Layout,
  type Focus,
} from "../layout";

export interface CustomizeProps {
  layout: Layout;
  save: (layout: Layout | null) => void;
}

export function Customize({ layout, save }: CustomizeProps) {
  const { t } = useTranslation("quills");
  return (
    <Sheet>
      <SheetTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="text-muted-foreground"
            title={t("team.desk.customize")}
            aria-label={t("team.desk.customize")}
          />
        }
      >
        <SlidersHorizontal aria-hidden />
      </SheetTrigger>
      <SheetContent>
        <SheetHeader>
          <SheetTitle>{t("team.desk.customize")}</SheetTitle>
        </SheetHeader>
        <SheetPanel className="grid content-start gap-5">
          <label className="grid gap-2 text-sm font-medium">
            {t("team.desk.focus")}
            <select
              className="border rounded-md bg-background p-2"
              value={layout.focus}
              onChange={(e) => save(preset(e.target.value as Focus))}
            >
              {Object.entries(focuses).map(([key, label]) => (
                <option value={key} key={key}>
                  {t(label)}
                </option>
              ))}
            </select>
          </label>
          <p className="text-sm text-muted-foreground">
            {t("team.desk.layoutHelp")}
          </p>
          <ul className="grid gap-1">
            {layout.order.map((id) => {
              const name = t(sections[id]);
              const small = layout.side.includes(id);
              const resize = t(small ? "team.desk.widen" : "team.desk.shrink", {
                name,
              });
              return (
                <li className="flex items-center gap-1" key={id}>
                  <label className="flex flex-1 items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!layout.hidden.includes(id)}
                      disabled={
                        !layout.hidden.includes(id) &&
                        layout.hidden.length === layout.order.length - 1
                      }
                      onChange={() =>
                        save({ ...layout, hidden: toggle(layout.hidden, id) })
                      }
                    />
                    {name}
                  </label>
                  <Button
                    size="icon-sm"
                    variant={small ? "outline" : "ghost"}
                    aria-label={resize}
                    title={resize}
                    onClick={() =>
                      save({ ...layout, side: toggle(layout.side, id) })
                    }
                  >
                    <Columns2 aria-hidden />
                  </Button>
                  {[-1, 1].map((dir) => (
                    <Button
                      key={dir}
                      size="icon-sm"
                      variant="ghost"
                      aria-label={t(
                        dir < 0 ? "team.desk.up" : "team.desk.down",
                        { name },
                      )}
                      disabled={move(layout, id, dir) === layout.order}
                      onClick={() =>
                        save({ ...layout, order: move(layout, id, dir) })
                      }
                    >
                      {dir < 0 ? (
                        <ArrowUp aria-hidden />
                      ) : (
                        <ArrowDown aria-hidden />
                      )}
                    </Button>
                  ))}
                </li>
              );
            })}
          </ul>
          <Button variant="outline" onClick={() => save(null)}>
            {t("team.desk.reset")}
          </Button>
        </SheetPanel>
      </SheetContent>
    </Sheet>
  );
}
