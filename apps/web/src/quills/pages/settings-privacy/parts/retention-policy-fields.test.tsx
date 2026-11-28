import { fireEvent } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { useRetentionSection } from "../use-retention-section";
import { RetentionPolicyFields } from "./retention-policy-fields";
function Fields() {
  const state = useRetentionSection({ workspaceId: "w1", locked: false });
  return <RetentionPolicyFields state={state} />;
}
it("keeps independently edited retention durations", () => {
  const view = renderComponent(<Fields />);
  const closed = view.getByLabelText("Closed conversations (days)");
  fireEvent.change(closed, { target: { value: "120" } });
  expect(closed).toHaveValue(120);
  expect(view.getByLabelText("Spam conversations (days)")).toHaveValue(30);
});
