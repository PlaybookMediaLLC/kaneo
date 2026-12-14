import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { listHelpCenterReviewQueueFixture } from "../../../api/team/list-help-center-review-queue.fixture";
import { renderComponent } from "../../../test/render";
import { HcFreshnessRow } from "./hc-freshness-row";

describe("HcFreshnessRow", () => {
  it("triggers mark reviewed action", () => {
    const onMarkReviewed = vi.fn();
    const item = listHelpCenterReviewQueueFixture.ok().items[0];
    if (!item) return;
    const view = renderComponent(
      <HcFreshnessRow
        item={item}
        reviewBusy={false}
        flagBusy={false}
        onMarkReviewed={onMarkReviewed}
        onFlagStale={vi.fn().mockResolvedValue(undefined)}
      />,
    );
    fireEvent.click(view.getByRole("button", { name: /Mark reviewed/i }));
    expect(onMarkReviewed).toHaveBeenCalledTimes(1);
  });
});
