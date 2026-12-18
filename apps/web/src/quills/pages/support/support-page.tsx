import { ProductHeader } from "./product-header";
import { useGetPortalProduct } from "../../hooks/portal/use-get-portal-product";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { portalProduct, portalHref } from "../../core/portal-href";
import { useListMyConversations } from "../../hooks/support/use-list-my-conversations";
import { useStartMyConversation } from "../../hooks/support/use-start-my-conversation";
import { usePortalRuntime } from "../../portal/runtime";
import { PageFrame } from "../../ui/page-frame";
import { PortalGate } from "../../ui/portal-gate";
import { ResultCard } from "../../ui/result-card";
import { StateView } from "../../ui/state-view";
import { Button } from "../../ui/upstream";
import { meta } from "./meta";
import { ConversationList } from "./parts/conversation-list";
import { NewConversationForm } from "./parts/new-conversation-form";
import { EmptyState } from "../../ui/empty-state";
import { ConversationsArt } from "../../ui/illustrations/conversations-art";

export interface SupportPageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}
export function SupportPage(props: SupportPageProps) {
  const portal = usePortalRuntime();
  const product = portalProduct(props.search);
  const profile = useGetPortalProduct(
    {
      param: {
        workspace: portal.access?.granted ? props.workspaceId : "",
        product: product ?? "",
      },
    },
    portal.viewer,
  );
  return (
    <PageFrame
      titleKey="support.title"
      token="none"
      tokenScope={undefined}
      persistToken
    >
      <StateView
        loading={portal.accessLoading || profile.isLoading}
        problem={portal.accessProblem ?? profile.error}
        onRetry={
          profile.error ? () => void profile.refetch() : portal.retryAccess
        }
      >
        {profile.data && (
          <ProductHeader
            workspaceId={props.workspaceId}
            product={profile.data}
          />
        )}
        <PortalGate
          workspaceId={props.workspaceId}
          currentPath={portalHref(props.workspaceId, "support", { product })}
          audience={meta.audience}
          portalEnabled
          accessGranted={portal.access?.granted ?? false}
          signedIn={portal.viewer.kind === "user"}
        >
          <ProductSupport key={product ?? ""} {...props} product={product} />
        </PortalGate>
      </StateView>
    </PageFrame>
  );
}

function ProductSupport(props: SupportPageProps & { product?: string }) {
  const { t } = useTranslation("quills");
  const portal = usePortalRuntime();
  const { product } = props;
  const workspace = props.workspaceId;
  const conversations = useListMyConversations(
    { param: { workspace }, query: { limit: "20", product } },
    portal.viewer,
  );
  const start = useStartMyConversation(portal.viewer);
  const idempotencyKey = useRef(crypto.randomUUID());
  const [createdId, setCreatedId] = useState<string | null>(null);
  const items = conversations.data?.pages.flatMap((page) => page.items) ?? [];
  const submit = async (values: {
    content: string;
    idempotencyKey: string;
  }): Promise<PortalProblem | void> => {
    try {
      const created = await start.mutateAsync({
        param: { workspace: props.workspaceId },
        json: { ...values, product },
      });
      idempotencyKey.current = crypto.randomUUID();
      setCreatedId(created.conversation.id);
    } catch (error) {
      return error as PortalProblem;
    }
  };

  return (
    <StateView
      loading={conversations.isLoading}
      problem={conversations.error}
      onRetry={() => void conversations.refetch()}
    >
      <a
        href={portalHref(props.workspaceId, "support/tickets", {
          product,
        })}
      >
        {t("support.tickets")}
      </a>
      {createdId ? (
        <ResultCard titleKey="support.created">
          <a
            href={portalHref(props.workspaceId, `conversations/${createdId}`, {
              product,
            })}
          >
            {t("support.openConversation", {
              subject: t("support.subjectMissing"),
            })}
          </a>
        </ResultCard>
      ) : (
        <>
          <h2>{t("support.newConversation")}</h2>
          <NewConversationForm
            idempotencyKey={idempotencyKey.current}
            onSubmit={submit}
          />
        </>
      )}
      {items.length ? (
        <ConversationList
          workspaceId={props.workspaceId}
          product={product}
          conversations={items}
        />
      ) : (
        <EmptyState
          art={<ConversationsArt />}
          title={t("empty.portalConversations.title")}
          description={t("empty.portalConversations.body")}
        />
      )}
      {conversations.hasNextPage ? (
        <Button
          type="button"
          loading={conversations.isFetchingNextPage}
          onClick={() => void conversations.fetchNextPage()}
        >
          {t("support.loadMore")}
        </Button>
      ) : null}
    </StateView>
  );
}
