import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useViewPreference } from "../../../team/use-view-preference";
import type { PostStatusIconProps } from "../../../ui/inbox/post-status-icon";
import { useListNavigation } from "../../../ui/inbox/use-list-navigation";
import {
  Table,
  TableBody,
  TableHead,
  TableHeader,
  TableRow,
} from "../../../ui/upstream";
import { type Feedback, columns, keys } from "../feedback-columns";
import { FeedbackRow } from "./feedback-row";
import { FeedbackHeader } from "./feedback-header";
export interface FeedbackListProps {
  feedback: Feedback;
  status: PostStatusIconProps;
  preview: (id: string) => void;
  refresh: () => void;
  now: number;
}

export function FeedbackList({
  feedback,
  status,
  preview,
  refresh,
  now,
}: FeedbackListProps) {
  const { t, i18n } = useTranslation("quills");
  const [visible, setVisible] = useViewPreference("columns");
  const [sort, setSort] = useViewPreference("sort");
  const [active, setActive] = useState<string | null>(null);
  const shown = keys.filter((key) =>
    visible === null ? keys.indexOf(key) < 4 : visible.split(",").includes(key),
  );
  const selected = shown.find((key) => sort?.slice(1) === key);
  const column = selected ?? "at";
  const asc = selected && sort?.startsWith("+");
  const rows = [...feedback.review].sort((a, b) => {
    const x = a[column] ?? "",
      y = b[column] ?? "";
    return (
      (asc ? 1 : -1) *
      (typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), i18n.language))
    );
  });
  useListNavigation({
    ids: rows.map((row) => row.id),
    activeId: rows.some((row) => row.id === active) ? active : null,
    onMove: (id) => {
      setActive(id);
      const element = document.getElementById("overview-post-" + id);
      element?.querySelector<HTMLElement>("a")?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: "nearest" });
    },
    onOpen: preview,
  });
  const sortIcon = asc ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />;
  return (
    <section className="min-w-0 desk-feedback">
      <FeedbackHeader
        feedback={feedback}
        shown={shown}
        setVisible={setVisible}
      />
      {rows.length ? (
        <Table className="desk-table w-max min-w-full table-fixed text-start text-xs text-muted-foreground [&_th]:h-9 [&_th]:px-0 [&_th]:text-start [&_th]:font-medium [&_th:first-child]:w-48 [&_th:not(:first-child,:last-child)]:w-24 [&_th_button]:flex [&_th_button]:items-center [&_th_button]:gap-0.5 [&_th_svg]:size-3 [&_tr]:border-b [&_tr]:border-border/60 [&_td]:h-11 [&_td]:truncate [&_td]:p-0 [&_td]:pe-1 [&_tbody_tr]:hover:bg-accent [&_tbody_tr[data-highlight=true]]:bg-accent">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">{t("team.desk.request")}</TableHead>
              {shown.map((key) => (
                <TableHead
                  scope="col"
                  key={key}
                  aria-sort={
                    column === key
                      ? asc
                        ? "ascending"
                        : "descending"
                      : undefined
                  }
                >
                  <button
                    type="button"
                    onClick={() =>
                      setSort((column === key && !asc ? "+" : "-") + key)
                    }
                  >
                    {t(columns[key])}
                    {column === key && sortIcon}
                  </button>
                </TableHead>
              ))}
              <TableHead scope="col" className="w-8">
                <span className="sr-only">{t("team.desk.actions")}</span>
              </TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((row) => (
              <FeedbackRow
                key={row.id}
                row={row}
                current={feedback.reviewStatusId}
                status={status}
                shown={shown}
                active={active === row.id}
                setActive={setActive}
                preview={preview}
                now={now}
                refresh={refresh}
              />
            ))}
          </TableBody>
        </Table>
      ) : (
        <p className="py-4 text-sm text-muted-foreground">
          {t("team.desk.noFeedback")}
        </p>
      )}
    </section>
  );
}
