import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import {
  VoiceProviderFields,
  type VoiceProviderValues,
} from "./voice-provider-fields";

const baseValues: VoiceProviderValues = {
  provider: "twilio",
  phoneNumber: "+14155550100",
  sipDomain: "sip.example.com",
  handoffNumber: "+14155550199",
  greetingText: "Hello!",
};

describe("VoiceProviderFields", () => {
  it("renders provider fields and notifies on edits", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <VoiceProviderFields
        values={baseValues}
        disabled={false}
        onChange={onChange}
      />,
    );
    fireEvent.change(view.getByLabelText(/Inbound phone number/i), {
      target: { value: "+14155550200" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      phoneNumber: "+14155550200",
    });
    fireEvent.change(view.getByLabelText(/Greeting script/i), {
      target: { value: "Welcome" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...baseValues,
      greetingText: "Welcome",
    });
  });

  it("displays field validation alerts", () => {
    const view = renderComponent(
      <VoiceProviderFields
        values={baseValues}
        errors={{ greetingText: "Greeting required" }}
        disabled={false}
        onChange={vi.fn()}
      />,
    );
    expect(view.getByRole("alert")).toHaveTextContent("Greeting required");
  });
});
