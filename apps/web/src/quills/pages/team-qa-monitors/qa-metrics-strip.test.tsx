import { describe, expect, it } from "vite-plus/test";
import { getQaMetricsFixture } from "../../api/team/get-qa-metrics.fixture";
import { renderComponent } from "../../test/render";
import { QaMetricsStrip } from "./qa-metrics-strip";

describe("QaMetricsStrip", () => {
  it("renders placeholders while loading and formatted metrics once loaded", () => {
    const loadingView = renderComponent(
      <QaMetricsStrip metrics={undefined} loading />,
    );
    expect(loadingView.getAllByText("—")).toHaveLength(4);

    const view = renderComponent(
      <QaMetricsStrip
        metrics={getQaMetricsFixture.ok({
          totalEvaluations: 12,
          passRate: 0.75,
          averageScore: 84.4,
          flaggedCount: 3,
        })}
        loading={false}
      />,
    );
    expect(view.getByText("12")).toBeInTheDocument();
    expect(view.getByText("75%")).toBeInTheDocument();
    expect(view.getByText("84/100")).toBeInTheDocument();
    expect(view.getByText("3")).toBeInTheDocument();
  });
});
