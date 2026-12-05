import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { getVerifiedReleaseFixture } from "../../../api/team/get-verified-release.fixture";
import { renderComponent } from "../../../test/render";
import { ReleaseDetailPanel } from "./release-detail-panel";

describe("ReleaseDetailPanel", () => {
  it("shows hydrated items and invokes onApprove with notify flag for managers", () => {
    const onApprove = vi.fn();
    const detail = getVerifiedReleaseFixture.ok({
      release: {
        ...getVerifiedReleaseFixture.ok().release,
        version: "v1.2.0",
        title: "Customer loop release",
        status: "draft",
      },
      posts: [
        { id: "p1", title: "Export CSV", boardName: "Ideas", statusId: null },
      ],
      tickets: [{ id: "t1", number: 7, title: "Need CSV", statusId: null }],
      tasks: [
        {
          taskId: "k1",
          title: "Build CSV export",
          key: "ENG-7",
          projectId: "proj1",
          columnName: "Done",
          columnColor: null,
          done: true,
          assigneeName: null,
        },
      ],
      hiddenTaskCount: 2,
      pendingRequesterCount: 4,
    });

    const view = renderComponent(
      <ReleaseDetailPanel
        detail={detail}
        canManage
        approving={false}
        onApprove={onApprove}
      />,
    );
    expect(view.getByText("Export CSV")).toBeInTheDocument();
    expect(view.getByText("#7 Need CSV")).toBeInTheDocument();
    expect(view.getByText("ENG-7 · Build CSV export")).toBeInTheDocument();
    expect(
      view.getByText(
        "2 additional linked tasks are in projects you do not have access to.",
      ),
    ).toBeInTheDocument();

    fireEvent.click(view.getByRole("button", { name: /Approve and ship/i }));
    expect(onApprove).toHaveBeenCalledWith(true);
  });

  it("hides approve button for read-only members", () => {
    const detail = getVerifiedReleaseFixture.ok();
    const view = renderComponent(
      <ReleaseDetailPanel
        detail={detail}
        canManage={false}
        approving={false}
        onApprove={vi.fn()}
      />,
    );
    expect(
      view.queryByRole("button", { name: /Approve and ship/i }),
    ).not.toBeInTheDocument();
  });
});
