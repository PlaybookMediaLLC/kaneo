import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { client } from "../../../api/client";

export function CustomerTimelineList({
  workspaceId,
  principalId,
}: {
  workspaceId: string;
  principalId: string;
}) {
  const { t } = useTranslation("quills");
  const timeline = useQuery({
    queryKey: [
      "quills",
      workspaceId,
      "users",
      principalId,
      "timeline",
    ] as const,
    queryFn: async () => {
      const res = await client["quills"][":workspaceId"]["users"][
        ":principalId"
      ]["timeline"].$get({
        param: { workspaceId, principalId },
        query: { limit: "8" },
      });
      return res.ok ? res.json() : { items: [] };
    },
  });
  const items = timeline.data?.items ?? [];
  if (items.length === 0) return null;
  return (
    <div className="mt-2 space-y-1 border-t border-border pt-2">
      <p className="text-[11px] font-medium text-muted-foreground">
        {t("team-conversations.customer.timeline", {
          defaultValue: "Cross-channel timeline",
        })}
      </p>
      <ul className="space-y-1 text-xs">
        {items.map((item) => (
          <li
            key={`${item.kind}:${item.id}`}
            className="flex items-center justify-between gap-1.5 text-muted-foreground"
          >
            <span className="truncate text-foreground">{item.title}</span>
            <span className="shrink-0 text-[10px] uppercase">
              {item.kind.replace("_", " ")}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
