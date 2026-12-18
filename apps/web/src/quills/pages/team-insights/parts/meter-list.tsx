import { useId } from "react";
import { useTranslation } from "react-i18next";
import { Meter, MeterIndicator, MeterTrack } from "../../../ui/upstream";

export interface MeterListProps {
  titleKey: string;
  emptyKey: string;
  items: Array<{ id: string; label: string; value: number }>;
  /** The value of a full bar. 0 shows the empty text. */
  max: number;
}

/** A titled list of counts, each with a native meter bar. */
export function MeterList({ titleKey, emptyKey, items, max }: MeterListProps) {
  const { t } = useTranslation("quills");
  const id = useId();
  return (
    <section aria-labelledby={id}>
      <h2 id={id} className="text-base font-semibold">
        {t(titleKey)}
      </h2>
      {max > 0 ? (
        <ul className="mt-3 space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="grid grid-cols-[minmax(0,10rem)_1fr_3rem] items-center gap-3 text-sm"
            >
              <span id={`${id}-${item.id}`} className="truncate">
                {item.label}
              </span>
              <Meter
                aria-labelledby={`${id}-${item.id}`}
                min={0}
                max={max}
                value={item.value}
              >
                <MeterTrack className="h-2 rounded-full">
                  <MeterIndicator className="rounded-full" />
                </MeterTrack>
              </Meter>
              <span className="text-right tabular-nums">{item.value}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{t(emptyKey)}</p>
      )}
    </section>
  );
}
