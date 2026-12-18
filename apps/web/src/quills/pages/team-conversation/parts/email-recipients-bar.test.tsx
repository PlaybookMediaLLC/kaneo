import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { EmailRecipientsBar } from "./email-recipients-bar";

it("renders To, CC, and BCC recipient chips", () => {
  const view = renderComponent(
    <EmailRecipientsBar
      to={["ada@acme.test"]}
      cc={["cc@acme.test"]}
      bcc={[]}
      disabled={false}
      onToChange={vi.fn()}
      onCcChange={vi.fn()}
      onBccChange={vi.fn()}
    />,
  );
  expect(view.getByText("ada@acme.test")).toBeInTheDocument();
  expect(view.getByText("cc@acme.test")).toBeInTheDocument();
});
