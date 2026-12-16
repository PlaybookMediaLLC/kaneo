import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { relativeTime } from "../relative-time";
import { type Column, type Feedback, columns } from "./feedback-columns";
import {
  PostStatusIcon,
  type PostStatusIconProps,
} from "../../../ui/inbox/post-status-icon";
import { FeedbackActions } from "./feedback-actions";
export function FeedbackRow({
  row,
  current,
  status,
  shown,
  active,
  setActive,
  preview,
  now,
  refresh,
}: {
  row: Feedback["review"][number];
  current: string | null;
  status: PostStatusIconProps;
  shown: Column[];
  active: boolean;
  setActive: (id: string) => void;
  preview: (id: string) => void;
  now: number;
  refresh: () => void;
}) {
  const { workspaceId } = useTeamRuntime();
  const { t, i18n } = useTranslation("quills");
  return (
    <tr id={"overview-post-" + row.id} data-highlight={active}>
      <td>
        <Link
          to={teamHref(workspaceId, "/posts/" + row.id)}
          className="desk-title"
          onFocus={() => setActive(row.id)}
          onClick={(event) => {
            if (
              !event.metaKey &&
              !event.ctrlKey &&
              !event.shiftKey &&
              !event.altKey
            ) {
              event.preventDefault();
              preview(row.id);
            }
          }}
          dir="auto"
        >
          {row.title}
        </Link>
      </td>
      {shown.map((key) => (
        <td
          key={key}
          data-voted={
            (key === "votesLast7d" && row.votesLast7d > 0) || undefined
          }
          data-label={
            key === "votesLast7d" || key === "comments"
              ? t(columns[key])
              : undefined
          }
          title={
            key === "at" || key === "updatedAt"
              ? new Date(row[key]).toLocaleString(i18n.language)
              : String(row[key] ?? "")
          }
        >
          {key === "at" || key === "updatedAt" ? (
            <time dateTime={row[key]}>
              {relativeTime(row[key], i18n.language, now)}
            </time>
          ) : key === "statusName" ? (
            <span className="desk-status">
              <PostStatusIcon {...status} />
              {row[key]}
            </span>
          ) : (
            (row[key] ?? "—")
          )}
        </td>
      ))}
      <td>
        <FeedbackActions row={row} current={current} refresh={refresh} />
      </td>
    </tr>
  );
}
