import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { PortableZipExportSection } from "./portable-zip-export-section";

it("renders active schedule details and full workspace zip download control", async () => {
  const api = mockApi();
  api.reply({
    schedule: {
      id: "sched_1",
      enabled: true,
      cadence: "weekly",
      destinationEndpoint: "https://s3.us-east-1.amazonaws.com",
      bucket: "acme-backups",
      prefix: "backups/",
      region: "us-east-1",
      hasCredentials: true,
    },
  });
  const view = renderComponent(
    teamElement(<PortableZipExportSection workspaceId="w1" disabled={false} />),
  );
  expect(
    await view.findByText(/Active \(weekly\) -> acme-backups\/backups\//),
  ).toBeInTheDocument();
  expect(
    view.getByRole("button", { name: "Download .zip" }),
  ).toBeInTheDocument();
});
