import { expect, it, vi } from "vite-plus/test";
import { getEmailAutoAckFixture } from "../../../api/team/get-email-auto-ack.fixture";
import { choose } from "../../../test/actions";
import { renderComponent } from "../../../test/render";
import { AckTemplateFields } from "./ack-template-fields";
it("inserts the server's variable into the chosen subject selection", async () => {
  const edit = vi.fn();
  const view = renderComponent(
    <AckTemplateFields
      settings={getEmailAutoAckFixture.ok({ variables: ["customer.name"] })}
      subject="Dear Ada"
      body=""
      edit={edit}
      dirty={false}
    />,
  );
  const subject = view.getByLabelText(
    "Acknowledgement subject",
  ) as HTMLInputElement;
  subject.focus();
  subject.setSelectionRange(5, 8);
  await choose("Insert variable", "customer.name");
  expect(edit).toHaveBeenCalledWith({ subject: "Dear {{customer.name}}" });
});
