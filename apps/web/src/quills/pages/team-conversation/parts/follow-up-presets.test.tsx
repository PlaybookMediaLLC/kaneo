import { expect, it, vi } from "vite-plus/test";
import { getReplyFollowUpsFixture } from "../../../api/team/get-reply-follow-ups.fixture";
import { renderComponent } from "../../../test/render";
import { press } from "../../../test/actions";
import { FollowUpPresets } from "./follow-up-presets";

it("turns off the default separately from deleting the preset", () => {
  const onRemove = vi.fn(),
    onDefault = vi.fn();
  renderComponent(
    <FollowUpPresets
      config={getReplyFollowUpsFixture.ok({
        defaultName: "Resolve",
        presets: [{ name: "Resolve", actions: [{ type: "close" }] }],
      })}
      selected=""
      onChoose={vi.fn()}
      onDefault={onDefault}
      onRemove={onRemove}
    />,
  );
  press("Turn off default");
  expect(onDefault).toHaveBeenCalledWith(null);
  press("Delete Resolve");
  expect(onRemove).not.toHaveBeenCalled();
  press("Confirm delete");
  expect(onRemove).toHaveBeenCalledWith("Resolve");
});
