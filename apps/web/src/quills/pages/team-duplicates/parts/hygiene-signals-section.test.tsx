import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { HygieneSignalsSection } from "./hygiene-signals-section";

it("renders vote-burst anomalies and fair demand rankings when present", async () => {
  const api = mockApi();
  api.reply({
    burstFlagged: [
      { id: "p1", title: "Burst post", voteCount: 40, voteBurstCount: 25 },
    ],
    fairRanked: [
      { id: "p2", title: "Fair post", fairScore: 88, distinctCompanies: 6 },
    ],
  });
  const view = renderComponent(
    teamElement(<HygieneSignalsSection workspaceId="w1" />),
  );
  expect(await view.findByText("Vote-burst anomalies")).toBeInTheDocument();
  expect(view.getByText("Burst post")).toBeInTheDocument();
  expect(view.getByText("Fair demand ranking")).toBeInTheDocument();
  expect(view.getByText("Fair post")).toBeInTheDocument();
});
