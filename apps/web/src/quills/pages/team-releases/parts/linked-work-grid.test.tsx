import { describe, expect, it } from "vite-plus/test";
import { getVerifiedReleaseFixture } from "../../../api/team/get-verified-release.fixture";
import { renderComponent } from "../../../test/render";
import { LinkedWorkGrid } from "./linked-work-grid";

describe("LinkedWorkGrid", () => {
  it("renders linked posts, tickets, tasks, and hidden task notice", () => {
    const detail = getVerifiedReleaseFixture.ok({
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
      hiddenTaskCount: 1,
    });
    const view = renderComponent(<LinkedWorkGrid detail={detail} />);
    expect(view.getByText("Export CSV")).toBeInTheDocument();
    expect(view.getByText("#7 Need CSV")).toBeInTheDocument();
    expect(view.getByText("ENG-7 · Build CSV export")).toBeInTheDocument();
    expect(
      view.getByText(
        "1 additional linked tasks are in projects you do not have access to.",
      ),
    ).toBeInTheDocument();
  });
});
