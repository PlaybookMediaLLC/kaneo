// Shows: a public status page with components, current state and incident history.
// Code: apps/web/src/quills/pages/status
import { cn } from "@/lib/utils";
import { vignette } from "@/lib/vignettes";
import { pill, surface } from "./surface";

export function StatusBoard() {
  const copy = vignette.status;
  return (
    <div className={cn(surface, "mx-auto max-w-md p-5")}>
      <p className="text-[12px] font-medium text-muted-foreground">
        {copy.title}
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-[15px] font-semibold">
        <span
          aria-hidden="true"
          className="size-2 rounded-full bg-emerald-500"
        />
        {copy.headline}
      </p>
      <ul className="mt-4 divide-y border-y">
        {copy.components.map((component) => (
          <li
            key={component}
            className="flex items-center justify-between py-2 text-[13px]"
          >
            {component}
            <span className="text-[12px] font-medium text-emerald-700 dark:text-emerald-400">
              {copy.state}
            </span>
          </li>
        ))}
      </ul>
      <p className="mt-4 text-[12px] font-medium text-muted-foreground">
        {copy.history}
      </p>
      <p className="mt-1.5 flex items-center gap-2 text-[13px]">
        <span className="flex-1 font-medium">{copy.incident.title}</span>
        <span className={pill}>{copy.incident.state}</span>
        <span className="text-[12px] text-muted-foreground">
          {copy.incident.date}
        </span>
      </p>
    </div>
  );
}
