import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { useTeamRuntime } from "../../../team/runtime";
import { teamHref } from "../../../team/team-href";
import { relativeTime } from "../relative-time";
import { type Column, type Feedback, columns } from "../feedback-columns";
import {
  PostStatusIcon,
  type PostStatusIconProps,
} from "../../../ui/inbox/post-status-icon";
import { TableCell, TableRow } from "../../../ui/upstream";
import { FeedbackActions } from "./feedback-actions";
export interface FeedbackRowProps {
  row: Feedback["review"][number];
  current: string | null;
  status: PostStatusIconProps;
  shown: Column[];
  active: boolean;
  setActive: (id: string) => void;
  preview: (id: string) => void;
  now: number;
  refresh: () => void;
}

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
}: FeedbackRowProps) {
  const { workspaceId } = useTeamRuntime();
  const { t, i18n } = useTranslation("quills");
  return (
    <TableRow id={"overview-post-" + row.id} data-highlight={active}>
      <TableCell>
        <Link
          to={teamHref(workspaceId, "/posts/" + row.id)}
          className="desk-title block truncate rounded-sm text-sm text-foreground hover:underline focus-visible:ring-2 focus-visible:ring-ring"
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
      </TableCell>
      {shown.map((key) => (
        <TableCell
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
            <span className="flex items-center gap-1.5">
              <PostStatusIcon {...status} />
              {row[key]}
            </span>
          ) : (
            (row[key] ?? "—")
          )}
        </TableCell>
      ))}
      <TableCell>
        <FeedbackActions row={row} current={current} refresh={refresh} />
      </TableCell>
    </TableRow>
  );
}
