import { describe } from "vite-plus/test";
import { getVoiceConfigFixture } from "../../../api/team/get-voice-config.fixture";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { VoiceConfigForm, type VoiceConfigValues } from "./voice-config-form";

const config = getVoiceConfigFixture.ok({
  provider: "twilio",
  enabled: true,
  phoneNumber: "+14155550100",
  greetingText: "Hello support",
});

const expectedBase: VoiceConfigValues = {
  enabled: true,
  provider: "twilio",
  phoneNumber: "+14155550100",
  sipDomain: "",
  handoffNumber: "",
  greetingText: "Hello support",
  accountSid: "",
  authToken: "",
  apiKey: "",
};

describe("VoiceConfigForm", () => {
  describeFormContract<VoiceConfigValues>({
    render: (onSubmit) =>
      renderComponent(
        <VoiceConfigForm config={config} canManage onSubmit={onSubmit} />,
      ),
    fieldName: /Greeting script/i,
    issuePath: "greetingText",
    submitName: /Save changes/i,
    validValue: "Welcome to Acme support",
    expectedValues: {
      ...expectedBase,
      greetingText: "Welcome to Acme support",
    },
    invalidValue: "",
  });
});
