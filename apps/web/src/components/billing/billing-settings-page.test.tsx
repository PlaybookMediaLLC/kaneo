import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { createElement } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import type { GetBillingResponse } from "@/fetchers/billing/get-billing";
import { BillingSettingsPage } from "./billing-settings-page";

const m = vi.hoisted(() => ({
  billing: undefined as GetBillingResponse | undefined,
  isLoading: false,
}));

vi.mock("@/lib/i18n", () => ({
  i18n: { t: (key: string) => key, language: "en-US" },
}));
vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: "en-US" },
  }),
}));
vi.mock("@/hooks/queries/billing/use-get-billing", () => ({
  useGetBilling: () => ({ data: m.billing, isLoading: m.isLoading }),
}));
vi.mock("@/hooks/use-track-subscription", () => ({
  useTrackSubscription: () => undefined,
}));
vi.mock("@/hooks/use-workspace-permission", () => ({
  useWorkspacePermission: () => ({
    workspace: { id: "ws_1", name: "Acme" },
    isAdmin: true,
  }),
}));
vi.mock("@/hooks/mutations/billing/use-billing-actions", () => ({
  useCreateCheckout: () => ({ mutate: vi.fn(), isPending: false }),
  useOpenBillingPortal: () => ({ mutate: vi.fn(), isPending: false }),
}));

function makeBilling(
  overrides: Partial<GetBillingResponse>,
): GetBillingResponse {
  return {
    billingEnabled: true,
    foundingFree: false,
    hasCustomer: false,
    plan: null,
    status: null,
    billingInterval: null,
    seats: 1,
    currentPeriodEnd: null,
    canceledAt: null,
    trialEndsAt: null,
    ...overrides,
  } as GetBillingResponse;
}

function renderPage() {
  const client = new QueryClient();
  return render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(BillingSettingsPage, {
        checkout: undefined,
        onDismissCheckout: () => undefined,
      }),
    ),
  );
}

describe("BillingSettingsPage", () => {
  afterEach(cleanup);
  beforeEach(() => {
    m.isLoading = false;
    m.billing = undefined;
  });

  it("shows demo preview plan and AI meter when billingEnabled is false but a plan is populated", () => {
    m.billing = makeBilling({
      billingEnabled: false,
      plan: "growth",
      status: "active",
      billingInterval: "monthly",
      seats: 5,
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      aiReplies: {
        included: 5000,
        used: 320,
        overageRemaining: 1000,
        byokExempt: false,
      },
      aiCreditLedger: [
        {
          id: "led_1",
          delta: 1000,
          reason: "seed_topup",
          referenceId: null,
          createdAt: "2026-12-01T00:00:00.000Z",
        },
      ],
    });

    renderPage();
    expect(
      screen.getByText("settings:billing.demoPreviewNote"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("settings:billing.aiReplies.title"),
    ).toBeInTheDocument();
    expect(screen.getByText("+1,000")).toBeInTheDocument();
  });

  it("lets active subscribers toggle the 4-tier Compare & change plans picker", () => {
    m.billing = makeBilling({
      billingEnabled: true,
      hasCustomer: true,
      plan: "growth",
      status: "active",
      billingInterval: "annual",
      seats: 5,
      currentPeriodEnd: "2027-01-01T00:00:00.000Z",
      aiReplies: {
        included: 5000,
        used: 1000,
        overageRemaining: 0,
        byokExempt: false,
      },
    });

    renderPage();
    const toggle = screen.getByRole("button", {
      name: "settings:billing.comparePlans.show",
    });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(toggle);
    expect(
      screen.getByRole("button", {
        name: "settings:billing.comparePlans.hide",
      }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      screen.getByText("settings:billing.plans.starter.name"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("settings:billing.plans.enterprise.name"),
    ).toBeInTheDocument();
  });
});
