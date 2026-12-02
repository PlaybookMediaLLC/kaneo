import { describe } from "vite-plus/test";
import { describeFormContract } from "../../../test/contracts";
import { renderComponent } from "../../../test/render";
import { DomainForm, type DomainValues } from "./domain-form";

describe("DomainForm", () => {
  describeFormContract<DomainValues>({
    render: (onSubmit) => renderComponent(<DomainForm onSubmit={onSubmit} />),
    fieldName: "Sending domain",
    issuePath: "domain",
    submitName: "Add",
    validValue: "mail.example.com",
    expectedValues: { domain: "mail.example.com", dkimSelector: null },
    invalidValue: "a",
  });
});
