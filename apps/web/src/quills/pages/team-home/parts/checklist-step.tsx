import { Link } from "@tanstack/react-router";
import { Check, type LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { Checkbox, cn } from "../../../ui/upstream";

export interface ChecklistStepLink {
  label: string;
  to: string;
  external?: boolean;
}

export interface ChecklistStepProps {
  icon: LucideIcon;
  title: string;
  text: string;
  done: boolean;
  canManage: boolean;
  onToggle?: () => void;
  links?: readonly ChecklistStepLink[];
  children?: ReactNode;
}

/** One step of the founder launch checklist on the team home page. */
export function ChecklistStep({
  icon: Icon,
  title,
  text,
  done,
  canManage,
  onToggle,
  links = [],
  children,
}: ChecklistStepProps) {
  const { t } = useTranslation("quills");
  return (
    <li className="grid gap-2 rounded-lg border border-border bg-background p-4">
      <div className="flex items-start gap-3">
        {canManage && onToggle ? (
          <Checkbox
            aria-label={t("team.home.start.markDone", { step: title })}
            checked={done}
            onCheckedChange={onToggle}
            className="mt-0.5"
          />
        ) : (
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-sm border border-border",
              done && "border-primary bg-primary text-primary-foreground",
            )}
          >
            {done ? <Check className="size-3" /> : null}
          </span>
        )}
        <div className="grid min-w-0 flex-1 gap-1">
          <div className="flex items-center gap-2">
            <Icon
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground"
            />
            <span
              className={cn(
                "text-sm font-medium",
                done && "text-muted-foreground line-through",
              )}
            >
              {title}
              {!canManage ? (
                <span className="sr-only">
                  {done
                    ? t("team.home.start.stepCompleted")
                    : t("team.home.start.stepIncomplete")}
                </span>
              ) : null}
            </span>
          </div>
          <p className="text-sm text-muted-foreground">{text}</p>
          {links.length > 0 ? (
            <div className="mt-1 flex flex-wrap gap-3">
              {links.map((link) =>
                link.external ? (
                  <a
                    key={link.label}
                    href={link.to}
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {link.label}
                  </a>
                ) : (
                  <Link
                    key={link.label}
                    to={link.to}
                    className="text-xs font-medium text-primary hover:underline"
                  >
                    {link.label}
                  </Link>
                ),
              )}
            </div>
          ) : null}
          {children}
        </div>
      </div>
    </li>
  );
}
