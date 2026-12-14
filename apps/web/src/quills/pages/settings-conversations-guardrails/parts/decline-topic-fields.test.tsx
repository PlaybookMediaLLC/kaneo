import { fireEvent } from "@testing-library/react";
import { describe, expect, it } from "vite-plus/test";
import { z } from "zod";
import { renderComponent } from "../../../test/render";
import { PortalForm } from "../../../ui/portal-form";
import type { DeclineTopicDraft } from "../guardrails.type";
import { DeclineTopicFields } from "./decline-topic-fields";

const draftSchema = z.object({
  slug: z.string(),
  label: z.string(),
  policy: z.enum(["quote_only", "always_handoff"]),
  examplesText: z.string(),
  enabled: z.boolean(),
});

const defaultDraft: DeclineTopicDraft = {
  slug: "",
  label: "",
  policy: "quote_only",
  examplesText: "",
  enabled: true,
};

describe("DeclineTopicFields", () => {
  it("shows and lowercases the slug field when creating a topic", () => {
    const view = renderComponent(
      <PortalForm
        schema={draftSchema}
        defaultValues={defaultDraft}
        submitKey="ai-studio.common.save"
        onSubmit={async () => undefined}
      >
        {(form) => <DeclineTopicFields form={form} isEditing={false} />}
      </PortalForm>,
    );

    const slugInput = view.getByLabelText("Topic slug");
    fireEvent.change(slugInput, { target: { value: "Data_Deletion" } });
    expect(slugInput).toHaveValue("data_deletion");
    expect(view.getByLabelText("Display name")).toBeVisible();
    expect(view.getByLabelText("Example trigger phrases")).toBeVisible();
  });

  it("hides the slug field when editing an existing topic", () => {
    const view = renderComponent(
      <PortalForm
        schema={draftSchema}
        defaultValues={{ ...defaultDraft, slug: "refunds", label: "Refunds" }}
        submitKey="ai-studio.common.save"
        onSubmit={async () => undefined}
      >
        {(form) => <DeclineTopicFields form={form} isEditing />}
      </PortalForm>,
    );

    expect(view.queryByLabelText("Topic slug")).toBeNull();
    expect(view.getByLabelText("Display name")).toHaveValue("Refunds");
  });
});
