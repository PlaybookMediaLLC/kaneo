import { StageLabels } from "./stage-labels";
import { mockApi } from "../../test/mock-api";
import { fill, press } from "../../test/actions";
import { teamElement, renderComponent } from "../../test/render";
import { it, expect } from "vite-plus/test";
it("blocks a blank stage label", async () => {
  const api = mockApi();
  api.reply({
    received: "Received",
    in_progress: "Started",
    awaiting_requester: "Pending",
    resolved: "Done",
  });
  const v = renderComponent(teamElement(<StageLabels />));
  await v.findByDisplayValue("Started");
  fill("Received", " ");
  press("Save changes");
  await v.findByRole("alert");
  expect(api.calls("setQuillsTicketStageLabels")).toHaveLength(0);
});
