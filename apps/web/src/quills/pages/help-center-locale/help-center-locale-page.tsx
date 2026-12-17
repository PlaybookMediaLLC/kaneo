import { useGetPublicHelpCenterScript } from "../../hooks/help-center/use-get-public-help-center-script";
import { scriptRequest } from "../../portal/help-center-script-document";
import { HelpCenterScript } from "../../portal/help-center-script";
import { portalHref } from "../../core/portal-href";
import { useGetPublicHelpCenter } from "../../hooks/help-center/use-get-public-help-center";
import { useSearchPublicHelpCenter } from "../../hooks/help-center/use-search-public-help-center";
import { usePortalRuntime } from "../../portal/runtime";
import { HelpSidebar } from "../../portal/help-sidebar";
import { HelpCenterHome } from "../../ui/help-center-home";
import { PageFrame } from "../../ui/page-frame";
import { PortalGate } from "../../ui/portal-gate";
import { StateView } from "../../ui/state-view";
import { meta } from "./meta";

export interface HelpCenterLocalePageProps {
  workspaceId: string;
  params: Record<string, string>;
  search: Record<string, unknown>;
}

export function HelpCenterLocalePage(props: HelpCenterLocalePageProps) {
  const portal = usePortalRuntime();
  // As on the feedback pages: no request until the private-portal gate admits the caller.
  const workspace =
    !portal.accessLoading && portal.access?.granted === true
      ? props.workspaceId
      : "";
  const { viewer } = portal;
  const locale = (
    [
      "en",
      "de",
      "fr",
      "es",
      "ar",
      "ru",
      "pt-br",
      "zh-cn",
      "zh-tw",
      "nl",
      "pl",
      "th",
      "uk",
    ] as const
  ).find((item) => item === props.params.locale);
  const searchQuery =
    typeof props.search.query === "string" ? props.search.query.trim() : "";
  const home = useGetPublicHelpCenter(
    { param: { workspace }, query: { locale } },
    viewer,
  );
  const results = useSearchPublicHelpCenter(
    {
      param: { workspace },
      json: { query: searchQuery, locale, limit: 10 },
    },
    viewer,
  );
  const problem = home.error ?? (searchQuery ? results.error : null) ?? null;
  const script = useGetPublicHelpCenterScript(
    scriptRequest(workspace, viewer, home.isSuccess),
    viewer,
  );
  const gated = (meta.audience as string) !== "public";

  return (
    <PageFrame
      hub
      titleKey="help-center.title"
      displayTitle={home.data?.homepageTitle}
      description={home.data?.homepageDescription}
      aside={
        home.data ? (
          <HelpSidebar
            workspaceId={props.workspaceId}
            locale={locale}
            categories={home.data.categories}
          />
        ) : null
      }
    >
      <StateView
        loading={gated && portal.accessLoading}
        problem={gated ? portal.accessProblem : null}
        onRetry={gated ? portal.retryAccess : undefined}
      >
        <PortalGate
          workspaceId={props.workspaceId}
          currentPath={portalHref(
            props.workspaceId,
            `hc/${props.params.locale}`,
          )}
          audience={meta.audience}
          portalEnabled
          accessGranted={portal.access?.granted ?? false}
          signedIn={portal.viewer.kind === "user"}
        >
          <StateView
            loading={
              home.isLoading || (searchQuery ? results.isLoading : false)
            }
            problem={problem}
            onRetry={() => {
              void home.refetch();
              if (searchQuery) void results.refetch();
            }}
          >
            {home.data && (
              <HelpCenterScript
                result={script}
                workspaceId={props.workspaceId}
              />
            )}
            {home.data ? (
              <HelpCenterHome
                workspaceId={props.workspaceId}
                locale={locale}
                locales={home.data.locales}
                categories={home.data.categories}
                popular={home.data.popular}
                results={results.data?.articles}
                searchQuery={searchQuery}
              />
            ) : null}
          </StateView>
        </PortalGate>
      </StateView>
    </PageFrame>
  );
}
