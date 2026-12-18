import { useGetMyTicketForm } from "../../hooks/support/use-get-my-ticket-form";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { portalProduct, portalHref } from "../../core/portal-href";
import { useCreateMyTicket } from "../../hooks/support/use-create-my-ticket";
import { useGetMyTickets } from "../../hooks/support/use-get-my-tickets";
import { usePortalRuntime } from "../../portal/runtime";
import { PageFrame } from "../../ui/page-frame";
import { PortalGate } from "../../ui/portal-gate";
import { ResultCard } from "../../ui/result-card";
import { StateView } from "../../ui/state-view";
import { Button } from "../../ui/upstream";
import { meta } from "./meta";
import { NewTicketForm } from "./parts/new-ticket-form";
import { TicketList } from "./parts/ticket-list";
import { EmptyState } from "../../ui/empty-state";
import { TicketsArt } from "../../ui/illustrations/tickets-art";

export interface TicketsPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}
export function TicketsPage(props: TicketsPageProps) {
  const { t } = useTranslation("quills");
  const portal = usePortalRuntime();
  const product = portalProduct(props.search);
  const workspace = customerWorkspace(portal, props.workspaceId);
  const tickets = useGetMyTickets(
    { param: { workspace }, query: { limit: "20", product } },
    portal.viewer,
  );
  const form = useGetMyTicketForm({ param: { workspace } }, portal.viewer);
  const create = useCreateMyTicket(portal.viewer);
  const [created, setCreated] = useState<{
    conversationId: string | null;
  } | null>(null);
  const items = tickets.data?.pages.flatMap((page) => page.items) ?? [];
  const submit = async (values: TicketInput): Promise<PortalProblem | void> => {
    try {
      const ticket = await create.mutateAsync({
        param: { workspace: props.workspaceId },
        json: { ...values, product },
      });
      setCreated({ conversationId: ticket.conversationId });
    } catch (error) {
      return error as PortalProblem;
    }
  };

  return (
    <PageFrame
      titleKey="tickets.title"
      token="none"
      tokenScope={undefined}
      persistToken
    >
      <StateView
        loading={portal.accessLoading}
        problem={portal.accessProblem}
        onRetry={portal.retryAccess}
      >
        <PortalGate
          workspaceId={props.workspaceId}
          currentPath={portalHref(props.workspaceId, "support/tickets", {
            product,
          })}
          audience={meta.audience}
          portalEnabled
          accessGranted={portal.access?.granted ?? false}
          signedIn={portal.viewer.kind === "user"}
        >
          <StateView
            loading={tickets.isLoading}
            problem={tickets.error}
            onRetry={() => void tickets.refetch()}
          >
            {created ? (
              <ResultCard titleKey="tickets.created">
                {created.conversationId ? (
                  <a
                    href={portalHref(
                      props.workspaceId,
                      `conversations/${created.conversationId}`,
                      { product },
                    )}
                  >
                    {t("tickets.openConversation", {
                      title: t("tickets.created"),
                    })}
                  </a>
                ) : null}
              </ResultCard>
            ) : (
              <>
                <h2>{t("tickets.newTicket")}</h2>
                <StateView
                  loading={form.isLoading}
                  problem={form.error}
                  onRetry={() => void form.refetch()}
                >
                  <NewTicketForm
                    key={JSON.stringify([
                      workspace,
                      portal.viewer,
                      form.data?.types.map((item) => item.id),
                    ])}
                    types={form.data?.types}
                    onSubmit={submit}
                  />
                </StateView>
              </>
            )}
            {items.length ? (
              <TicketList
                product={product}
                workspaceId={props.workspaceId}
                tickets={items}
              />
            ) : (
              <EmptyState
                art={<TicketsArt />}
                title={t("empty.portalTickets.title")}
                description={t("empty.portalTickets.body")}
              />
            )}
            {tickets.hasNextPage ? (
              <Button
                type="button"
                loading={tickets.isFetchingNextPage}
                onClick={() => void tickets.fetchNextPage()}
              >
                {t("tickets.loadMore")}
              </Button>
            ) : null}
          </StateView>
        </PortalGate>
      </StateView>
    </PageFrame>
  );
}

function customerWorkspace(
  portal: ReturnType<typeof usePortalRuntime>,
  id: string,
) {
  return !portal.accessLoading &&
    portal.access?.granted &&
    portal.viewer.kind === "user"
    ? id
    : "";
}

type TicketInput = { title: string; description?: string };
