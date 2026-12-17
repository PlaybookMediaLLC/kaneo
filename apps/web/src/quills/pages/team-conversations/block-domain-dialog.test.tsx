import { fireEvent, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent, teamElement } from "../../test/render";
import { mockApi } from "../../test/mock-api";
import { updateSpamFilterConfigFixture } from "../../api/team/update-spam-filter-config.fixture";
import { BlockDomainDialog } from "./block-domain-dialog";

it("only appends the named domain after explicit confirmation", async () => {
  const api = mockApi();
  api.reply(updateSpamFilterConfigFixture.ok({ blockedDomains: ["bad.test"] }));
  const onClose = vi.fn();
  const view = renderComponent(
    teamElement(<BlockDomainDialog domain="bad.test" onClose={onClose} />),
  );
  expect(api.calls("updateQuillsSpamFilterConfig")).toHaveLength(0);
  fireEvent.click(await view.findByRole("button", { name: "Block domain" }));
  await waitFor(() => expect(onClose).toHaveBeenCalled());
  expect(await api.calls("updateQuillsSpamFilterConfig")[0]!.json()).toEqual({
    blockDomain: "bad.test",
  });
});
