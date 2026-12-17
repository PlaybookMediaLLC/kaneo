import { Link } from "@tanstack/react-router";
import { teamHref } from "../../../team/team-href";
import { useTranslation } from "react-i18next";
import type { ListCsatResponsesResponse } from "../../../api/team/list-csat-responses";
export type CsatResponseProps = {
  workspaceId: string;
  item: ListCsatResponsesResponse["items"][number];
};
export function CsatResponse({ workspaceId, item }: CsatResponseProps) {
  const { t, i18n } = useTranslation("quills");
  const dates = new Intl.DateTimeFormat(i18n.language, {
    dateStyle: "medium",
    timeStyle: "short",
  });
  return (
    <Link
      className="block rounded-md px-2 py-3 text-sm hover:bg-accent focus-visible:outline-2"
      to={teamHref(
        workspaceId,
        "/conversations/" + encodeURIComponent(item.conversationId),
      )}
    >
      <span className="flex flex-wrap items-baseline gap-2">
        <strong>{t("insights.csat.score", { rating: item.rating })}</strong>{" "}
        <span className="font-medium">
          {item.subject || item.visitorName || t("insights.csat.open")}
        </span>{" "}
        <time
          className="ms-auto text-xs text-muted-foreground"
          dateTime={item.submittedAt}
        >
          {dates.format(new Date(item.submittedAt))}
        </time>
      </span>{" "}
      <span className="text-xs text-muted-foreground">
        {[item.visitorName, item.channel, item.agent?.name, item.team?.name]
          .filter(Boolean)
          .join(" · ")}
      </span>{" "}
      {item.comment && (
        <p className="mt-1 whitespace-pre-wrap wrap-anywhere">{item.comment}</p>
      )}
    </Link>
  );
}
