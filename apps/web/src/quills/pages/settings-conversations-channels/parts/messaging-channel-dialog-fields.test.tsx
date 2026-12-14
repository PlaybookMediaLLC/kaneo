import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { MESSAGING_CHANNEL_SPECS } from "../channel-helpers";
import {
  MessagingChannelDialogFields,
  type NonSecretState,
  type SecretState,
} from "./messaging-channel-dialog-fields";

const emptyNonSecrets: NonSecretState = {
  externalAccountId: "",
  phoneNumber: "",
  pageId: "",
  guildId: "",
};

const emptySecrets: SecretState = {
  accessToken: "",
  appSecret: "",
  authToken: "",
  botToken: "",
  publicKey: "",
};

describe("MessagingChannelDialogFields", () => {
  it("renders channel fields and emits non-secret and secret changes", () => {
    const onNonSecretChange = vi.fn();
    const onSecretChange = vi.fn();
    const view = renderComponent(
      <MessagingChannelDialogFields
        spec={MESSAGING_CHANNEL_SPECS.whatsapp}
        hasCredentials={false}
        enabled
        nonSecrets={emptyNonSecrets}
        secrets={emptySecrets}
        disabled={false}
        validationError="Invalid key"
        onEnabledChange={vi.fn()}
        onNonSecretChange={onNonSecretChange}
        onSecretChange={onSecretChange}
      />,
    );
    fireEvent.change(view.getByLabelText(/WhatsApp Phone Number ID/i), {
      target: { value: "102938" },
    });
    expect(onNonSecretChange).toHaveBeenCalledWith(
      "externalAccountId",
      "102938",
    );
    fireEvent.change(view.getByLabelText(/Meta Graph access token/i), {
      target: { value: "secret_tok" },
    });
    expect(onSecretChange).toHaveBeenCalledWith("accessToken", "secret_tok");
    expect(view.getByText("Invalid key")).toBeInTheDocument();
  });
});
