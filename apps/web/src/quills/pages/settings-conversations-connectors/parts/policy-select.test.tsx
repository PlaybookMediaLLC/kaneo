import { describe, expect, it, vi } from "vite-plus/test";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { PolicySelect } from "./policy-select";

const options = [
  { value: "always", label: "Always allow" },
  { value: "approval", label: "Require approval" },
  { value: "never", label: "Never allow" },
];

describe("PolicySelect", () => {
  it("selects a new policy option and notifies onChange", async () => {
    const onChange = vi.fn();
    renderComponent(
      <PolicySelect
        value="always"
        options={options}
        disabled={false}
        ariaLabel="Read policy"
        onChange={onChange}
      />,
    );

    await choose("Read policy", "Never allow");
    expect(onChange).toHaveBeenCalledWith("never");
  });
});
