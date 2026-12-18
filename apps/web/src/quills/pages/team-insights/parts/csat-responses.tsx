import { type KeyboardEvent, useState } from "react";
import { useTranslation } from "react-i18next";
import { CsatResponse } from "./csat-response";
import type { GetCsatReportRequest } from "../../../api/team/get-csat-report";
import type { ListCsatResponsesRequest } from "../../../api/team/list-csat-responses";
import { useListCsatResponses } from "../../../hooks/team/use-list-csat-responses";
import { useTeamRuntime } from "../../../team/runtime";

import { TeamStateView } from "../../../team/team-state-view";
import {
  Button,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../../../ui/upstream";

export type CsatResponsesProps = {
  workspaceId: string;
  query: GetCsatReportRequest["query"];
};
type Filters = ListCsatResponsesRequest["query"];
const scores = ["1", "2", "3", "4", "5"] as const;
function moveResponse(event: KeyboardEvent<HTMLOListElement>) {
  if (
    event.metaKey ||
    event.ctrlKey ||
    event.altKey ||
    event.shiftKey ||
    !["j", "k"].includes(event.key)
  )
    return;
  const links = Array.from(event.currentTarget.querySelectorAll("a"));
  const index = links.findIndex((link) => link === event.target);
  if (index < 0) return;
  event.preventDefault();
  links[index + (event.key === "j" ? 1 : -1)]?.focus();
}
export function CsatResponses({ workspaceId, query }: CsatResponsesProps) {
  const { t } = useTranslation("quills");
  const { viewer } = useTeamRuntime();
  const [rating, setRating] = useState<Filters["rating"]>();
  const [withComment, setWithComment] = useState<Filters["withComment"]>();
  const params = {
    limit: "25",
    ...query,
    ...(rating && { rating }),
    ...(withComment && { withComment }),
  };
  const list = useListCsatResponses(
    { param: { workspaceId }, query: params },
    viewer,
  );
  const rows = list.data?.pages.flatMap((page) => page.items) ?? [];
  const ratingItems = [
    { value: "", label: t("insights.csat.ratings") },
    ...scores.map((score) => ({
      value: score,
      label: t("insights.csat.score", { rating: score }),
    })),
  ];
  const commentItems = [
    { value: "", label: t("insights.csat.comments") },
    { value: "true", label: t("insights.csat.withComment") },
    { value: "false", label: t("insights.csat.withoutComment") },
  ];
  return (
    <section className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <h3 className="me-auto font-medium">{t("insights.csat.responses")}</h3>
        <Select
          items={ratingItems}
          value={rating ?? ""}
          onValueChange={(value) =>
            setRating(scores.find((score) => score === value))
          }
        >
          <SelectTrigger
            size="sm"
            className="w-auto min-w-28"
            aria-label={t("insights.csat.ratings")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {ratingItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
        <Select
          items={commentItems}
          value={withComment ?? ""}
          onValueChange={(value) =>
            setWithComment(
              (["true", "false"] as const).find((item) => item === value),
            )
          }
        >
          <SelectTrigger
            size="sm"
            className="w-auto min-w-32"
            aria-label={t("insights.csat.comments")}
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent alignItemWithTrigger={false}>
            <SelectGroup>
              {commentItems.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </div>
      <TeamStateView
        loading={list.isPending}
        problem={list.error}
        onRetry={() => void list.refetch()}
      >
        {!rows.length && (
          <p className="text-sm text-muted-foreground">
            {t("insights.csat.noMatch")}
          </p>
        )}
        <ol className="divide-y" onKeyDown={moveResponse}>
          {rows.map((item) => (
            <li key={item.conversationId}>
              <CsatResponse workspaceId={workspaceId} item={item} />
            </li>
          ))}
        </ol>
        {list.hasNextPage && (
          <Button
            variant="secondary"
            loading={list.isFetchingNextPage}
            onClick={() => void list.fetchNextPage()}
          >
            {t("insights.csat.more")}
          </Button>
        )}
      </TeamStateView>
    </section>
  );
}
