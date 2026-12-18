import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { portalHref } from "../../core/portal-href";
import { useListMyConversations } from "../../hooks/support/use-list-my-conversations";
import { useStartMyConversation } from "../../hooks/support/use-start-my-conversation";
import { usePortalRuntime } from "../../portal/runtime";
import { ResultCard } from "../../ui/result-card";
import { StateView } from "../../ui/state-view";
import { Button } from "../../ui/upstream";
import { ConversationList } from "./parts/conversation-list";
import { NewConversationForm } from "./parts/new-conversation-form";
import { EmptyState } from "../../ui/empty-state";
import { ConversationsArt } from "../../ui/illustrations/conversations-art";
export interface ProductSupportProps {
  workspaceId: string;
  product?: string;
}
export function ProductSupport(props: ProductSupportProps) {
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
