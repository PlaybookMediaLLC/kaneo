import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../../test/mock-api";
import { renderComponent, teamElement } from "../../../test/render";
import { ReopenRateCard } from "./reopen-rate-card";

it("renders conversation and ticket reopen rates", async () => {
  const api = mockApi();
  api.reply({
    days: 30,
    conversations: {
      reopenRatePercent: 12,
      reopenedCount: 3,
      resolvedCount: 25,
    },
    tickets: {
      reopenRatePercent: 5,
      reopenedCount: 1,
      resolvedCount: 20,
    },
  });
  const view = renderComponent(
    teamElement(<ReopenRateCard workspaceId="w1" days={30} />),
  );
  expect(await view.findByText("Reopen rate (30d)")).toBeInTheDocument();
  expect(view.getByText("12%")).toBeInTheDocument();
  expect(view.getByText("5%")).toBeInTheDocument();
});

it("returns null gracefully when endpoint returns incomplete data", async () => {
  const api = mockApi();
  api.reply({});
  const view = renderComponent(
    teamElement(<ReopenRateCard workspaceId="w1" />),
  );
  await waitFor(() => expect(api.calls()).toHaveLength(1));
  expect(view.queryByText(/Reopen rate/)).toBeNull();
});
