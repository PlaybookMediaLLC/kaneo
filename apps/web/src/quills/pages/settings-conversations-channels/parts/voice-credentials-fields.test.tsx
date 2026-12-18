import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import {
  VoiceCredentialsFields,
  type VoiceCredentialsValues,
} from "./voice-credentials-fields";

const emptyCreds: VoiceCredentialsValues = {
  accountSid: "",
  authToken: "",
  apiKey: "",
};

describe("VoiceCredentialsFields", () => {
  it("shows configured badge and emits write-only credential edits", () => {
    const onChange = vi.fn();
    const view = renderComponent(
      <VoiceCredentialsFields
        hasCredentials
        values={emptyCreds}
        disabled={false}
        onChange={onChange}
      />,
    );
    expect(view.getByText(/Credentials configured/i)).toBeInTheDocument();
    fireEvent.change(view.getByLabelText(/Account SID/i), {
      target: { value: "AC12345" },
    });
    expect(onChange).toHaveBeenCalledWith({
      ...emptyCreds,
      accountSid: "AC12345",
    });
  });

  it("shows missing credentials badge when unconfigured", () => {
    const view = renderComponent(
      <VoiceCredentialsFields
        hasCredentials={false}
        values={emptyCreds}
        disabled
        onChange={vi.fn()}
      />,
    );
    expect(view.getByText(/No credentials saved/i)).toBeInTheDocument();
    expect(view.getByLabelText(/Auth token/i)).toBeDisabled();
  });
});
