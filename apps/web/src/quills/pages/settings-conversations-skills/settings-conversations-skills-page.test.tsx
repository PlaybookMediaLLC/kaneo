import { fireEvent, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { createSkillFixture } from "../../api/team/create-skill.fixture";
import { deleteSkillFixture } from "../../api/team/delete-skill.fixture";
import { listAssistantToolsFixture } from "../../api/team/list-assistant-tools.fixture";
import { listConnectorsFixture } from "../../api/team/list-connectors.fixture";
import { listSkillsFixture } from "../../api/team/list-skills.fixture";
import { updateSkillFixture } from "../../api/team/update-skill.fixture";
import { describePageContract } from "../../test/contracts";
import { mockApi } from "../../test/mock-api";
import { renderPage } from "../../test/render";
import { meta } from "./meta";
import { SettingsConversationsSkillsPage } from "./settings-conversations-skills-page";
import type { SkillItem } from "./skill.type";

const refundSkill: SkillItem = {
  id: "skill_1",
  name: "Refund requests",
  whenToUse: "When a customer asks for a refund",
  instructions: "Verify receipt and process refund.",
  assignments: { agent: true, copilot: true },
  allowedTools: ["issue_refund"],
  enabled: true,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
};

let api: ReturnType<typeof mockApi>;

function replyInitial(items: SkillItem[]) {
  api = mockApi();
  api.reply(listAssistantToolsFixture.ok({ items: [] }));
  api.reply(listConnectorsFixture.ok({ items: [] }));
  api.reply(listSkillsFixture.ok({ items }));
}

describe("SettingsConversationsSkillsPage", () => {
  describePageContract(meta, SettingsConversationsSkillsPage, {
    loading: {
      prepare: () => {
        api = mockApi();
        api.defer(() => undefined);
        api.defer(() => undefined);
        api.defer(() => undefined);
      },
    },
    failed: {
      prepare: () => {
        api = mockApi();
        api.fail();
        api.fail();
        api.fail();
      },
    },
    empty: {
      prepare: () => replyInitial([]),
      assert: async (view) => {
        expect(await view.findByText("No skills yet")).toBeInTheDocument();
      },
    },
    ready: {
      prepare: () => replyInitial([refundSkill]),
      assert: async (view) => {
        expect(await view.findByText("Refund requests")).toBeInTheDocument();
        expect(view.getByText("1 tool")).toBeInTheDocument();
      },
    },
    done: {
      prepare: () => {
        replyInitial([refundSkill]);
        api.reply(updateSkillFixture.ok({ ...refundSkill, enabled: false }));
        api.reply(
          listSkillsFixture.ok({ items: [{ ...refundSkill, enabled: false }] }),
        );
      },
      act: async (view) => {
        fireEvent.click(
          await view.findByRole("switch", { name: "Refund requests" }),
        );
      },
      assert: async () => {
        await waitFor(() =>
          expect(api.calls("updateQuillsSkill")).toHaveLength(1),
        );
      },
    },
  });

  it("creates a skill from the dialog and deletes a skill after confirmation", async () => {
    replyInitial([refundSkill]);
    api.reply(createSkillFixture.ok({ id: "skill_2", name: "Escalations" }));
    api.reply(listSkillsFixture.ok({ items: [refundSkill] }));
    api.reply(deleteSkillFixture.ok({ id: "skill_1" }));
    api.reply(listSkillsFixture.ok({ items: [] }));

    const view = renderPage(SettingsConversationsSkillsPage, meta);
    fireEvent.click(await view.findByRole("button", { name: "New skill" }));

    const dialog = await view.findByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Skill name"), {
      target: { value: "Escalations" },
    });
    fireEvent.change(within(dialog).getByLabelText("When to use"), {
      target: { value: "VIP outage" },
    });
    fireEvent.change(within(dialog).getByLabelText("Instructions"), {
      target: { value: "Notify on-call" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Save" }));

    await waitFor(() => expect(api.calls("createQuillsSkill")).toHaveLength(1));

    fireEvent.click(view.getByRole("button", { name: "Actions" }));
    fireEvent.click(await view.findByRole("menuitem", { name: "Delete" }));
    const confirm = await view.findByRole("alertdialog");
    fireEvent.click(within(confirm).getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(api.calls("deleteQuillsSkill")).toHaveLength(1));
  });

  it("hides creation button when viewer lacks manageSettings permission", async () => {
    replyInitial([refundSkill]);
    const view = renderPage(SettingsConversationsSkillsPage, meta, {
      permissions: { manageSettings: false },
    });
    expect(await view.findByText("Refund requests")).toBeInTheDocument();
    expect(view.queryByRole("button", { name: "New skill" })).toBeNull();
  });
});
