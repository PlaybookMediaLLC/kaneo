import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { RecipientChipInput } from "./recipient-chip-input";

describe("RecipientChipInput", () => {
  it("commits valid chips on Enter/comma, validates invalid emails, and supports Backspace removal", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <RecipientChipInput
        label="CC"
        values={["one@acme.test"]}
        onChange={onChange}
      />,
    );
    const input = view.getByLabelText("CC");
    fireEvent.change(input, { target: { value: "bad-email" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(view.getByRole("alert")).toHaveTextContent(
      "Enter a valid email address.",
    );
    expect(onChange).not.toHaveBeenCalled();

    fireEvent.change(input, { target: { value: "two@acme.test" } });
    fireEvent.keyDown(input, { key: "," });
    expect(onChange).toHaveBeenCalledWith(["one@acme.test", "two@acme.test"]);

    fireEvent.keyDown(input, { key: "Backspace" });
    expect(onChange).toHaveBeenCalledWith([]);
  });

  it("deduplicates case-insensitively and splits pasted multi-recipient lists", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <RecipientChipInput
        label="To"
        values={["Alice@Acme.test"]}
        onChange={onChange}
      />,
    );
    const input = view.getByLabelText("To");
    fireEvent.paste(input, {
      clipboardData: {
        getData: () => "alice@acme.test, bob@acme.test; carol@acme.test",
      },
    });
    expect(onChange).toHaveBeenCalledWith([
      "Alice@Acme.test",
      "bob@acme.test",
      "carol@acme.test",
    ]);
  });
});
