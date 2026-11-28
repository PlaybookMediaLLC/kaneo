import { useTranslation } from "react-i18next";
import type { PortalProblem } from "../../core/types";
import { useGetRequestByMagicLink } from "../../hooks/support/use-get-request-by-magic-link";
import { useReplyRequestByMagicLink } from "../../hooks/support/use-reply-request-by-magic-link";
import { MagicLinkReplyForm } from "./parts/magic-link-reply-form";
import { StateView } from "../../ui/state-view";
import { PageFrame } from "../../ui/page-frame";
import { MagicLinkMessages } from "./parts/magic-link-messages";

export interface MagicLinkRequestPageProps {
  workspaceId: string;
  token: string;
}
export function MagicLinkRequestPage({
  workspaceId,
  token,
}: MagicLinkRequestPageProps) {
  const { t } = useTranslation("quills");
  const viewer = { kind: "anonymous" } as const;
  const param = { workspace: workspaceId, token };
  const query = useGetRequestByMagicLink({ param }, viewer);
  const reply = useReplyRequestByMagicLink(viewer);
  const unavailable = query.isError || (!query.isLoading && !query.data);
  return (
    <PageFrame
      titleKey={
        unavailable
          ? "core.magicLink.expiredTitle"
          : "core.magicLink.defaultSubject"
      }
      displayTitle={query.data?.conversation.subject ?? undefined}
      eyebrow={query.data?.workspaceName}
    >
      <meta name="referrer" content="no-referrer" />
      <StateView
        loading={query.isLoading}
        empty={unavailable}
        emptyDescription={t("core.magicLink.expiredDescription")}
        problem={
          query.error?.kind === "failed" || query.error?.kind === "rateLimited"
            ? query.error
            : null
        }
        onRetry={() => void query.refetch()}
      >
        {query.data ? (
          <>
            <MagicLinkMessages
              messages={query.data.messages}
              workspaceName={query.data.workspaceName}
            />
            <MagicLinkReplyForm
              onSubmit={async (content) => {
                try {
                  await reply.mutateAsync({ param, json: { content } });
                } catch (problem) {
                  return problem as PortalProblem;
                }
              }}
            />
          </>
        ) : null}
      </StateView>
    </PageFrame>
  );
}
