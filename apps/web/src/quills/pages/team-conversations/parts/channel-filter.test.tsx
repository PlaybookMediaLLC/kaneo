import { describe, expect, it, vi } from "vite-plus/test";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { ChannelFilter } from "./channel-filter";

describe("ChannelFilter", () => {
  it("renders All channels by default and lets users pick a channel", async () => {
    const onChange = vi.fn();
    const view = renderComponent(<ChannelFilter onChange={onChange} />);

    const trigger = view.getByRole("combobox", { name: "Filter by channel" });
    expect(trigger).toHaveTextContent("All channels");

    await choose("Filter by channel", "Voice");
    expect(onChange).toHaveBeenCalledWith("voice");
  });

  it("clears the filter back to undefined when All channels is selected", async () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <ChannelFilter value="whatsapp" onChange={onChange} />,
    );

    const trigger = view.getByRole("combobox", { name: "Filter by channel" });
    expect(trigger).toHaveTextContent("WhatsApp");

    await choose("Filter by channel", "All channels");
    expect(onChange).toHaveBeenCalledWith(undefined);
  });
});
