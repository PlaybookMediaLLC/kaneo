import { DayItems } from "./day-items";
import { useLayoutEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { FetchAdminOverviewResponse } from "../../../api/team/fetch-admin-overview";
import { cn } from "../../../ui/upstream";
import { overviewWeek } from "../week";
import type { SetupModules } from "./setup-checklist";

export interface WorkWeekProps {
  now: number;
  data: FetchAdminOverviewResponse;
  modules?: SetupModules;
}

export function WorkWeek({ now, data, modules }: WorkWeekProps) {
  const { t, i18n } = useTranslation("quills");
  const [expanded, setExpanded] = useState<string>();
  const days = overviewWeek(now, data, modules);
  const start = days[0]?.date.getTime();
  const scroller = useRef<HTMLDivElement>(null);
  const current = useRef<HTMLLIElement>(null);
  const visible = days.some((day) => day.items.length);
  useLayoutEffect(() => {
    const el = scroller.current,
      day = current.current;
    if (!el || !day) return;
    function center(container: HTMLDivElement, currentDay: HTMLLIElement) {
      container.scrollLeft =
        currentDay.offsetLeft -
        (container.clientWidth - currentDay.offsetWidth) / 2;
    }
    center(el, day);
    if (typeof ResizeObserver === "undefined") return;
    let width = el.clientWidth;
    const observer = new ResizeObserver(() => {
      if (width === el.clientWidth) return;
      width = el.clientWidth;
      center(el, day);
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [start, visible]);
  if (!visible) return null;
  return (
    <div
      ref={scroller}
      className="relative shrink-0 overflow-x-auto rounded-xl border border-border bg-card shadow-xs"
    >
      <ol
        aria-label={t("team.desk.weekLabel")}
        className="flex min-w-[46rem] divide-x divide-border/70"
      >
        {days.map(({ date, today, items }) => {
          const key = date.toISOString(),
            show = expanded === key;
          return (
            <li
              key={key}
              ref={today ? current : undefined}
              aria-current={today ? "date" : undefined}
              className={cn(
                "flex min-h-28 min-w-0 flex-1 flex-col gap-2.5 p-3",
                today && "bg-foreground/4",
              )}
            >
              <div className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                {today ? (
                  <span className="font-semibold text-foreground">
                    {t("team.desk.today")}
                  </span>
                ) : (
                  <>
                    {date.toLocaleDateString(i18n.language, {
                      weekday: "short",
                    })}
                    <span className="tabular-nums">
                      {date.toLocaleDateString(i18n.language, {
                        day: "numeric",
                      })}
                    </span>
                  </>
                )}
                {today && items.length > 0 && (
                  <span className="flex size-4.5 items-center justify-center rounded-full bg-foreground font-semibold text-background tabular-nums">
                    {items.length}
                  </span>
                )}
              </div>
              <DayItems
                items={items}
                today={today}
                show={show}
                onToggle={() => setExpanded(show ? undefined : key)}
              />
            </li>
          );
        })}
      </ol>
    </div>
  );
}
