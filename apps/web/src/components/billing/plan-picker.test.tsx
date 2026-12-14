import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import {
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vite-plus/test";
import { PlanPicker } from "./plan-picker";

const m = vi.hoisted(() => ({ checkout: vi.fn() }));

vi.mock("react-i18next", () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock("@/hooks/mutations/billing/use-billing-actions", () => ({
  useCreateCheckout: () => ({ mutate: m.checkout, isPending: false }),
}));

describe("PlanPicker", () => {
  afterEach(cleanup);
  beforeEach(() => vi.clearAllMocks());

  it("renders all four plan tiers and starts checkout for Growth", () => {
    render(<PlanPicker workspaceId="w1" canManage />);

    expect(
      screen.getByText("settings:billing.plans.starter.name"),
    ).toBeTruthy();
    expect(screen.getByText("settings:billing.plans.growth.name")).toBeTruthy();
    expect(
      screen.getByText("settings:billing.plans.business.name"),
    ).toBeTruthy();
    expect(
      screen.getByText("settings:billing.plans.enterprise.name"),
    ).toBeTruthy();

    const buttons = screen.getAllByRole("button", {
      name: "settings:billing.choose",
    });
    expect(buttons).toHaveLength(3);
    fireEvent.click(buttons[1]);
    expect(m.checkout).toHaveBeenCalledWith({
      plan: "growth",
      interval: "annual",
    });
  });
});
