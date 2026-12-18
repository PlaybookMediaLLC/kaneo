import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Building2, ExternalLink, MessageSquare, Users } from "lucide-react";
import { useTranslation } from "react-i18next";
import { getTaskCustomerContext } from "@/fetchers/task/get-task-customer-context";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { authClient } from "@/lib/auth-client";

type TaskCustomerContextProps = {
  workspaceId: string;
  taskId: string;
};

function formatMonthlyMrr(cents: number): string {
  if (cents < 100) return "<$1/mo";
  return `$${Math.round(cents / 100).toLocaleString()}/mo`;
}

export function TaskCustomerContext({
  workspaceId,
  taskId,
}: TaskCustomerContextProps) {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();
  const userId = session?.user?.id ?? "";
  const { canReadQuills } = useWorkspacePermission();
  const canRead = canReadQuills();
  const { data } = useQuery({
    queryKey: ["task", "customer-context", workspaceId, userId, taskId],
    queryFn: () => getTaskCustomerContext(workspaceId, taskId),
    enabled: Boolean(workspaceId && userId && taskId && canRead),
    staleTime: 60_000,
    retry: false,
  });

  if (!data || data.summary.totalLinkedPosts === 0) return null;

  const visibleCompanies = data.companies.slice(0, 6);
  const remainingCompanies = Math.max(
    0,
    data.companies.length - visibleCompanies.length,
  );
  const visiblePosts = data.linkedPosts.slice(0, 5);

  return (
    <section
      aria-label={t("tasks:properties.customerContext")}
      className="flex flex-col gap-2 border-t border-border/60 pt-3"
    >
      <div className="flex items-center justify-between px-2">
        <span className="font-medium text-[11px] text-muted-foreground uppercase tracking-wide">
          {t("tasks:properties.customerContext")}
        </span>
        {(data.summary.totalMrrCents ?? 0) > 0 && (
          <span className="rounded bg-muted px-1.5 py-0.5 font-medium text-[11px] text-foreground">
            {formatMonthlyMrr(data.summary.totalMrrCents!)}
          </span>
        )}
      </div>

      <CustomerContextMetrics summary={data.summary} />

      {visibleCompanies.length > 0 && (
        <ul className="flex flex-wrap gap-1 px-2">
          {visibleCompanies.map((company) => (
            <CompanyBadge
              key={company.id}
              company={company}
              churnLabel={t("tasks:properties.churnRisk")}
            />
          ))}
          {remainingCompanies > 0 && (
            <li className="inline-flex items-center rounded-md border border-border/60 bg-muted/20 px-2 py-0.5 text-muted-foreground text-xs">
              +{remainingCompanies}
            </li>
          )}
        </ul>
      )}

      {visiblePosts.length > 0 && (
        <ul className="flex flex-col gap-1 px-2">
          {visiblePosts.map((post) => (
            <li key={post.id} className="text-xs">
              <Link
                to={
                  `/feedback/${encodeURIComponent(workspaceId)}/posts/${encodeURIComponent(post.id)}` as never
                }
                className="inline-flex max-w-full items-center gap-1 text-muted-foreground hover:text-foreground"
              >
                <ExternalLink className="size-3 shrink-0" aria-hidden="true" />
                <span className="truncate">{post.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function CompanyBadge({
  company,
  churnLabel,
}: {
  company: {
    id: string;
    name: string;
    plan?: string | null;
    churnRisk?: boolean;
  };
  churnLabel: string;
}) {
  return (
    <li className="inline-flex items-center gap-1 rounded-md border border-border/70 bg-muted/40 px-2 py-0.5 text-xs text-foreground">
      <span className="max-w-32 truncate">{company.name}</span>
      {company.plan ? (
        <span className="rounded bg-background/80 px-1 text-[10px] text-muted-foreground">
          {company.plan}
        </span>
      ) : null}
      {company.churnRisk ? (
        <>
          <span
            aria-hidden="true"
            className="size-1.5 rounded-full bg-destructive"
            title={churnLabel}
          />
          <span className="sr-only">{churnLabel}</span>
        </>
      ) : null}
    </li>
  );
}

function CustomerContextMetrics({
  summary,
}: {
  summary: {
    totalVotes: number;
    uniqueRequesters: number;
    uniqueCompanies: number;
  };
}) {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-3 px-2 text-muted-foreground text-xs">
      <span className="inline-flex items-center gap-1">
        <MessageSquare className="size-3.5" aria-hidden="true" />
        {t("tasks:properties.votesCount", { count: summary.totalVotes })}
      </span>
      <span className="inline-flex items-center gap-1">
        <Users className="size-3.5" aria-hidden="true" />
        {t("tasks:properties.requestersCount", {
          count: summary.uniqueRequesters,
        })}
      </span>
      {summary.uniqueCompanies > 0 && (
        <span className="inline-flex items-center gap-1">
          <Building2 className="size-3.5" aria-hidden="true" />
          {t("tasks:properties.companiesCount", {
            count: summary.uniqueCompanies,
          })}
        </span>
      )}
    </div>
  );
}
