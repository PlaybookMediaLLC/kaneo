import { ProductHeader } from "./product-header";
import { useGetPortalProduct } from "../../hooks/portal/use-get-portal-product";
import { portalProduct, portalHref } from "../../core/portal-href";
import { usePortalRuntime } from "../../portal/runtime";
import { PageFrame } from "../../ui/page-frame";
import { PortalGate } from "../../ui/portal-gate";
import { StateView } from "../../ui/state-view";
import { meta } from "./meta";
import { ProductSupport } from "./product-support";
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
          <ProductSupport
            key={product ?? ""}
            workspaceId={props.workspaceId}
            product={product}
          />
        </PortalGate>
      </StateView>
    </PageFrame>
  );
}
