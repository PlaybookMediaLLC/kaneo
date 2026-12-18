import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { createElement } from "react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import {
  AiRepliesMeterCard,
  formatLedgerReason,
} from "./ai-replies-meter-card";
import enUs from "../../../../../i18n/en-US.json";

const m = vi.hoisted(() => ({ checkout: vi.fn(), t: vi.fn() }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({
    t: (key: string, options?: Record<string, unknown>) => {
      m.t(key, options);
      return key;
    },
    i18n: { language: "en-US" },
  }),
}));
vi.mock("@/fetchers/billing/create-checkout", () => ({
  createBillingCheckout: (input: unknown) => m.checkout(input),
}));

describe("AiRepliesMeterCard", () => {
  afterEach(cleanup);
  beforeEach(() => {
    vi.clearAllMocks();
    m.checkout.mockResolvedValue({
      checkoutUrl: "https://checkout.example/topup",
    });
  });

  function renderCard(
    props: Partial<Parameters<typeof AiRepliesMeterCard>[0]> = {},
  ) {
    const client = new QueryClient({
      defaultOptions: { mutations: { retry: false } },
    });
    return render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(AiRepliesMeterCard, {
          workspaceId: "w1",
          aiReplies: {
            included: 5000,
            used: 1250,
            overageRemaining: 1000,
            byokExempt: false,
          },
          canManage: true,
          ...props,
        }),
      ),
    );
  }

  it("shows BYOK badge when byokExempt is true", () => {
    renderCard({
      aiReplies: { included: 5000, overageRemaining: 0, byokExempt: true },
    });
    expect(
      screen.getByText("settings:billing.aiReplies.byokBadge"),
    ).toBeInTheDocument();
  });

  it("starts +1,000 AI replies top-up checkout on click", async () => {
    renderCard();
    fireEvent.click(
      screen.getByRole("button", {
        name: "settings:billing.aiReplies.buyTopup",
      }),
    );
    await waitFor(() =>
      expect(m.checkout).toHaveBeenCalledWith({
        workspaceId: "w1",
        kind: "ai_replies_1000",
      }),
    );
  });

  it("renders live used/included progress bar and recent AI credit ledger when present", () => {
    renderCard({
      aiCreditLedger: [
        {
          id: "led_1",
          delta: 1000,
          reason: "topup_pack",
          createdAt: "2026-12-10T00:00:00.000Z",
        },
        {
          id: "led_2",
          delta: -42,
          reason: "overage_usage",
          createdAt: "2026-12-12T00:00:00.000Z",
        },
      ],
    });
    const bar = screen.getByRole("progressbar");
    expect(bar).toHaveAttribute("aria-valuenow", "25");
    expect(
      screen.getByText("settings:billing.aiReplies.ledgerTitle"),
    ).toBeInTheDocument();
    expect(screen.getByText("Topup Pack")).toBeInTheDocument();
    expect(screen.getByText("+1,000")).toBeInTheDocument();
    expect(screen.getByText("-42")).toBeInTheDocument();
  });

  it("disables top-up checkout when billingEnabled is false", () => {
    renderCard({ billingEnabled: false });
    expect(
      screen.getByRole("button", {
        name: "settings:billing.aiReplies.buyTopup",
      }),
    ).toBeDisabled();
  });

  it("formats overageRemaining and included allowance with locale commas", () => {
    renderCard({
      aiReplies: {
        included: 5000,
        used: 17,
        overageRemaining: 1500,
        byokExempt: false,
      },
    });
    expect(m.t).toHaveBeenCalledWith(
      "settings:billing.aiReplies.overageRemaining",
      { count: 1500, formatted: "1,500" },
    );
    expect(m.t).toHaveBeenCalledWith(
      "settings:billing.aiReplies.includedPerMonth",
      { count: 5000, formatted: "5,000" },
    );
  });

  it("formats known ledger reason slugs cleanly without leaking Creem", () => {
    const ledgerReasons = enUs.settings.billing.aiReplies.ledgerReasons;
    const translate = (key: string, options?: Record<string, unknown>) => {
      const leaf = key.split(".").at(-1) as keyof typeof ledgerReasons;
      const template = ledgerReasons[leaf] ?? key;
      return template.replace(/\{\{(\w+)\}\}/g, (_, k) =>
        String(options?.[k] ?? ""),
      );
    };

    expect(
      formatLedgerReason("creem_ai_replies_1000", translate, "en-US"),
    ).toBe("AI reply pack (+1,000)");
    expect(formatLedgerReason("ai_replies_1000", translate, "en-US")).toBe(
      "AI reply pack (+1,000)",
    );
    expect(formatLedgerReason("manual_grant", translate, "en-US")).toBe(
      "Credit grant",
    );
    expect(formatLedgerReason("demo_seed", translate, "en-US")).toBe(
      "Credit grant",
    );
    expect(formatLedgerReason("overage_usage", translate, "en-US")).toBe(
      "AI reply overage",
    );
    expect(formatLedgerReason("overage_consumption", translate, "en-US")).toBe(
      "AI reply overage",
    );
    expect(
      formatLedgerReason("creem_custom_ai_bonus", translate, "en-US"),
    ).toBe("Custom AI Bonus");
    expect(formatLedgerReason("topup_pack", translate, "en-US")).toBe(
      "Topup Pack",
    );
  });
});
