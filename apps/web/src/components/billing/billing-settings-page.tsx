import { ChevronDown } from "lucide-react";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AiRepliesMeterCard } from "@/components/billing/ai-replies-meter-card";
import { CheckoutSuccessCallout } from "@/components/billing/checkout-success-callout";
import { CurrentPlanCard } from "@/components/billing/current-plan-card";
import { PlanPicker } from "@/components/billing/plan-picker";
import PageTitle from "@/components/page-title";
import { SettingsNote } from "@/components/settings/settings-note";
import { SettingsPage } from "@/components/settings/settings-page";
import { SettingsRowsSkeleton } from "@/components/settings/settings-rows-skeleton";
import { SettingsSection } from "@/components/settings/settings-section";
import { Button } from "@/components/ui/button";
import type { BillingPlanKey } from "@/constants/billing";
import { useGetBilling } from "@/hooks/queries/billing/use-get-billing";
import { useTrackSubscription } from "@/hooks/use-track-subscription";
import { useWorkspacePermission } from "@/hooks/use-workspace-permission";
import { cn } from "@/lib/cn";

type BillingSettingsPageProps = {
  checkout: string | undefined;
  onDismissCheckout: () => void;
};

function ComparePlansSection({
  workspaceId,
  canManage,
  currentPlan,
}: {
  workspaceId: string | undefined;
  canManage: boolean;
  currentPlan: string | null | undefined;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            {t("settings:billing.comparePlans.title")}
          </h2>
          <p className="text-xs text-muted-foreground">
            {t("settings:billing.comparePlans.subtitle")}
          </p>
        </div>
        <Button
          type="button"
          size="sm"
          variant="outline"
          aria-expanded={open}
          onClick={() => setOpen((prev) => !prev)}
        >
          {open
            ? t("settings:billing.comparePlans.hide")
            : t("settings:billing.comparePlans.show")}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-3.5 transition-transform",
              open && "rotate-180",
            )}
          />
        </Button>
      </div>
      {open ? (
        <PlanPicker
          workspaceId={workspaceId}
          canManage={canManage}
          highlighted={(currentPlan as BillingPlanKey | undefined) ?? "growth"}
        />
      ) : null}
    </div>
  );
}

function scrollElementIntoView(ref: React.RefObject<HTMLDivElement | null>) {
  const reduceMotion = window.matchMedia?.(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  ref.current?.scrollIntoView({
    behavior: reduceMotion ? "auto" : "smooth",
    block: "start",
  });
}

function BillingPlansBlock({
  planPickerRef,
  foundingFree,
  hasSubscription,
  workspaceId,
  canCheckout,
  currentPlan,
}: {
  planPickerRef: React.RefObject<HTMLDivElement | null>;
  foundingFree: boolean;
  hasSubscription: boolean;
  workspaceId: string | undefined;
  canCheckout: boolean;
  currentPlan: string | null | undefined;
}) {
  const { t } = useTranslation();
  if (foundingFree) return null;
  return (
    <div ref={planPickerRef} className="scroll-mt-6">
      {hasSubscription ? (
        <ComparePlansSection
          workspaceId={workspaceId}
          canManage={canCheckout}
          currentPlan={currentPlan}
        />
      ) : (
        <SettingsSection
          title={t("settings:billing.choosePlan.title")}
          description={t("settings:billing.choosePlan.subtitle")}
        >
          <PlanPicker workspaceId={workspaceId} canManage={canCheckout} />
        </SettingsSection>
      )}
    </div>
  );
}

function billingPageMode(
  billing: ReturnType<typeof useGetBilling>["data"],
): "hidden" | "demo" | "live" {
  if (!billing) return "hidden";
  if (billing.billingEnabled) return "live";
  return billing.plan ? "demo" : "hidden";
}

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

  const mode = billingPageMode(billing);
  if (mode === "hidden" || !billing) {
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

  const isDemoPreview = mode === "demo";
  const canCheckout = isAdmin && billing.billingEnabled;
  const scrollToPlanPicker = () => scrollElementIntoView(planPickerRef);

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
        {isDemoPreview ? (
          <SettingsNote>{t("settings:billing.demoPreviewNote")}</SettingsNote>
        ) : null}
        {checkout === "success" ? (
          <CheckoutSuccessCallout onDismiss={onDismissCheckout} />
        ) : null}

        <SettingsSection title={t("settings:billing.currentPlan.title")}>
          <CurrentPlanCard
            billing={billing}
            workspaceId={workspaceId}
            canManage={canCheckout}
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
              aiCreditLedger={billing.aiCreditLedger}
              memberLimit={billing.memberLimit}
              canManage={isAdmin}
              billingEnabled={billing.billingEnabled}
            />
          </SettingsSection>
        ) : null}

        <BillingPlansBlock
          planPickerRef={planPickerRef}
          foundingFree={billing.foundingFree}
          hasSubscription={Boolean(billing.plan && billing.status)}
          workspaceId={workspaceId}
          canCheckout={canCheckout}
          currentPlan={billing.plan}
        />
      </SettingsPage>
    </>
  );
}
