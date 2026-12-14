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
import { AiRepliesMeterCard } from "./ai-replies-meter-card";

const m = vi.hoisted(() => ({ checkout: vi.fn() }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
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
});
