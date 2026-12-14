import { fireEvent } from "@testing-library/react";
import { describe, expect } from "vite-plus/test";
import { getVoiceConfigFixture } from "../../api/team/get-voice-config.fixture";
import { listVoiceSessionsFixture } from "../../api/team/list-voice-sessions.fixture";
import { updateVoiceConfigFixture } from "../../api/team/update-voice-config.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { meta } from "./meta";
import { SettingsConversationsChannelsPage } from "./settings-conversations-channels-page";

describe("SettingsConversationsChannelsPage", () => {
  describePageContract(meta, SettingsConversationsChannelsPage, {
    loading: {
      prepare: () => {
        const api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        const api = mockApi();
        api.fail();
        api.fail();
      },
    },
    empty: {
      prepare: () => {
        const api = mockApi();
        api.reply(listVoiceSessionsFixture.ok({ items: [] }));
        api.reply(getVoiceConfigFixture.ok());
      },
      assert: async (view) => {
        expect(
          await view.findByText(/No voice call sessions yet/i),
        ).toBeInTheDocument();
      },
    },
    ready: {
      prepare: () => {
        const api = mockApi();
        api.reply(listVoiceSessionsFixture.ok());
        api.reply(getVoiceConfigFixture.ok());
      },
      assert: async (view) => {
        expect(
          await view.findByRole("tab", { name: /Voice AI/i }),
        ).toBeInTheDocument();
        expect(
          view.getByRole("tab", { name: /Social & messaging/i }),
        ).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        const api = mockApi();
        api.reply(listVoiceSessionsFixture.ok());
        api.reply(getVoiceConfigFixture.ok({ greetingText: "Hello" }));
        api.reply(updateVoiceConfigFixture.ok());
        api.reply(getVoiceConfigFixture.ok({ greetingText: "Hello" }));
      },
      assert: async (view) => {
        const save = await view.findByRole("button", { name: /Save changes/i });
        fireEvent.click(save);
        expect(
          await view.findByRole("button", { name: /Save changes/i }),
        ).toBeEnabled();
      },
    },
  });
});
