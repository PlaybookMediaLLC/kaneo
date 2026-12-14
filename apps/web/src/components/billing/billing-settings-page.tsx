import { useRef } from "react";
import { useTranslation } from "react-i18next";
import { AiRepliesMeterCard } from "@/components/billing/ai-replies-meter-card";
import { CheckoutSuccessCallout } from "@/components/billing/checkout-success-callout";
import { CurrentPlanCard } from "@/components/billing/current-plan-card";
import { PlanPicker } from "@/components/billing/plan-picker";
import PageTitle from "@/components/page-title";
import { SettingsPage } from "@/components/settings/settings-page";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { SettingsSection } from "@/components/settings/settings-section";
import { useGetBilling } from "@/hooks/queries/billing/use-get-billing";
import { useTrackSubscription } from "@/hooks/use-track-subscription";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";

type BillingSettingsPageProps = {
  checkout: string | undefined;
  onDismissCheckout: () => void;
};

export function BillingSettingsPage({
  checkout,
  onDismissCheckout,
}: BillingSettingsPageProps) {
  const { t } = useTranslation();
  const { workspace, isAdmin } = useWorkspacePermission();
  const workspaceId = workspace?.id;
  const { data: billing, isLoading } = useGetBilling(workspaceId);
  const planPickerRef = useRef<HTMLDivElement>(null);
  useTrackSubscription(checkout, billing?.seats);

  if (isLoading) {
    return (
      <div
        role="status"
        aria-label={t("common:empty.loading")}
        className="delayed-reveal"
      >
        <SettingsRowsSkeleton rows={3} withDescription />
      </div>
    );
  }

  if (!billing?.billingEnabled) {
    return (
      <>
        <PageTitle title={t("settings:billing.pageTitle")} />
        <SettingsPage
          title={t("settings:billing.pageTitle")}
          description={t("settings:billing.disabled")}
        />
      </>
    );
  }

  const showPlanPicker =
    !billing.foundingFree && !(billing.plan && billing.status);

  const scrollToPlanPicker = () => {
    const reduceMotion = window.matchMedia?.(
      "(prefers-reduced-motion: reduce)",
    ).matches;
    planPickerRef.current?.scrollIntoView({
      behavior: reduceMotion ? "auto" : "smooth",
      block: "start",
    });
  };

  return (
    <>
      <PageTitle title={t("settings:billing.pageTitle")} />
      <SettingsPage
        title={t("settings:billing.pageTitle")}
        description={
          workspace?.name
            ? t("settings:billing.subtitle", { workspace: workspace.name })
            : undefined
        }
      >
        {checkout === "success" ? (
          <CheckoutSuccessCallout onDismiss={onDismissCheckout} />
        ) : null}

        <SettingsSection title={t("settings:billing.currentPlan.title")}>
          <CurrentPlanCard
            billing={billing}
            workspaceId={workspaceId}
            canManage={isAdmin}
            onChoosePlan={scrollToPlanPicker}
          />
        </SettingsSection>

        {billing.aiReplies ? (
          <SettingsSection
            title={t("settings:billing.aiReplies.sectionTitle")}
            description={t("settings:billing.aiReplies.sectionDescription")}
          >
            <AiRepliesMeterCard
              workspaceId={workspaceId}
              aiReplies={billing.aiReplies}
              memberLimit={billing.memberLimit}
              canManage={isAdmin}
            />
          </SettingsSection>
        ) : null}

        {showPlanPicker ? (
          <div ref={planPickerRef} className="scroll-mt-6">
            <SettingsSection
              title={t("settings:billing.choosePlan.title")}
              description={t("settings:billing.choosePlan.subtitle")}
            >
              <PlanPicker workspaceId={workspaceId} canManage={isAdmin} />
            </SettingsSection>
          </div>
        ) : null}
      </SettingsPage>
    </>
  );
}
