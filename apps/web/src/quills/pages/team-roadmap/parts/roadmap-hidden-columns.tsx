import { ChevronDown } from "lucide-react";
import { type ReactNode, useState } from "react";
import { useTranslation } from "react-i18next";
import { Button, cn } from "../../../ui/upstream";

export interface RoadmapHiddenColumnsProps {
  /** The hidden columns: RoadmapColumn rows, which still take dropped cards. */
  children: ReactNode;
}

/** The panel at the end of the board that lists the hidden columns, open by default. */
export function RoadmapHiddenColumns({ children }: RoadmapHiddenColumnsProps) {
  const { t } = useTranslation("quills");
  const [open, setOpen] = useState(true);
  return (
    <div className="ms-auto w-80 shrink-0 ps-4">
      <Button
        type="button"
        variant="ghost"
        size="sm"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="h-11 px-1 text-muted-foreground hover:bg-transparent hover:text-foreground"
      >
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-3.5 transition-transform duration-150 motion-reduce:transition-none",
            !open && "-rotate-90",
          )}
        />
        {t("team-roadmap.hidden")}
      </Button>
      {open ? <div className="grid gap-2">{children}</div> : null}
    </div>
  );
}
