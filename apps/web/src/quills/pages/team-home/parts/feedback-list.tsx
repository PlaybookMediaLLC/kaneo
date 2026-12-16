import { ArrowDown, ArrowUp } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { useViewPreference } from "../../../team/use-view-preference";
import type { PostStatusIconProps } from "../../../ui/inbox/post-status-icon";
import { useListNavigation } from "../../../ui/inbox/use-list-navigation";
import { type Feedback, columns, keys } from "./feedback-columns";
import { FeedbackRow } from "./feedback-row";
import { FeedbackHeader } from "./feedback-header";
export function FeedbackList({
  feedback,
  status,
  preview,
  refresh,
  now,
}: {
  feedback: Feedback;
  status: PostStatusIconProps;
  preview: (id: string) => void;
  refresh: () => void;
  now: number;
}) {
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
      element
        ?.querySelector<HTMLElement>(".desk-title")
        ?.focus({ preventScroll: true });
      element?.scrollIntoView?.({ block: "nearest" });
    },
    onOpen: preview,
  });
  const sortIcon = asc ? <ArrowUp aria-hidden /> : <ArrowDown aria-hidden />;
  return (
    <section className="desk-panel desk-feedback">
      <FeedbackHeader
        feedback={feedback}
        shown={shown}
        setVisible={setVisible}
      />
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="desk-table">
            <thead>
              <tr>
                <th scope="col">{t("team.desk.request")}</th>
                {shown.map((key) => (
                  <th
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
                  </th>
                ))}
                <th scope="col" className="w-8">
                  <span className="sr-only">{t("team.desk.actions")}</span>
                </th>
              </tr>
            </thead>
            <tbody>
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
            </tbody>
          </table>
        </div>
      ) : (
        <p className="desk-empty">{t("team.desk.noFeedback")}</p>
      )}
    </section>
  );
}
