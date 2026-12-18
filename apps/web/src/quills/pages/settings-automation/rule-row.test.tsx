import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { getWorkflowFixture } from "../../api/team/get-workflow.fixture";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { ruleOptions } from "../settings-automation-rule/rule-options";
import { meta } from "./meta";
import { RuleRow } from "./rule-row";

it("shows the trigger, current state, position and keyboard alternatives", async () => {
  const api = mockApi();
  api.reply({ runs: [] });
  const rule = getWorkflowFixture.ok({
    name: "Routing",
    triggerType: "message.created",
    status: "live",
  });
  const onMove = vi.fn();
  const view = renderPage(
    () => (
      <ol>
        <RuleRow
          rule={rule}
          options={ruleOptions()}
          active={false}
          selected={false}
          busy={false}
          position={1}
          total={2}
          counts={undefined}
          href="/rule"
          onOpen={vi.fn()}
          onActive={vi.fn()}
          onPeek={vi.fn()}
          onMove={onMove}
          onToggle={vi.fn()}
          onDelete={vi.fn()}
        />
      </ol>
    ),
    meta,
  );
  const link = view.getByRole("link", { name: /Routing/ });
  expect(link).toHaveTextContent(/Live.*Message created/);
  expect(view.getByText("1")).toBeVisible();
  expect(await view.findByText("Never run")).toBeVisible();
  fireEvent.click(view.getByRole("button", { name: "Options for Routing" }));
  fireEvent.click(await view.findByRole("menuitem", { name: "Move down" }));
  expect(onMove).toHaveBeenCalledWith(1);
});
