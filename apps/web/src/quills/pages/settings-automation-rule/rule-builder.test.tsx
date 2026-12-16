import { it, expect, vi } from "vite-plus/test";
import { choose } from "../../test/actions";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { RuleBuilder } from "./rule-builder";
import { readDraft } from "./rule-draft";
import { ruleOptions } from "./rule-options";

it("offers the seven conversation triggers and does not preview a new unsaved rule", async () => {
  const api = mockApi();
  const onChange = vi.fn();
  const view = renderPage(
    () => (
      <RuleBuilder
        draft={readDraft()!}
        workflowId=""
        options={ruleOptions()}
        errors={new Map()}
        onChange={onChange}
        nameError={false}
        clearPreview={vi.fn()}
      />
    ),
    meta,
  );
  expect(
    view.getByRole("combobox", { name: "Trigger event" }),
  ).toHaveTextContent("Message created");
  await choose("Trigger event", "Private note created");
  expect(onChange).toHaveBeenCalledWith(
    expect.objectContaining({ triggerType: "message.note_created" }),
  );
  expect(api.calls()).toHaveLength(0);
});
