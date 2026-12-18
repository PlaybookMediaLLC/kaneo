import { fireEvent } from "@testing-library/react";
import { expect, it, vi } from "vite-plus/test";
import { renderComponent } from "../../../test/render";
import { DuplicateContactsCard } from "./duplicate-contacts-card";

it("lists possible duplicate contacts and invokes merge for the other principal", () => {
  const onMerge = vi.fn();
  const view = renderComponent(
    <DuplicateContactsCard
      principalId="p1"
      items={[
        {
          primaryPrincipalId: "p1",
          duplicatePrincipalId: "p2",
          primaryName: "Ada",
          duplicateName: "Ada Alt",
          reason: "shared_domain",
        },
      ]}
      onMerge={onMerge}
    />,
  );
  expect(view.getByText("Ada Alt (shared domain)")).toBeInTheDocument();
  fireEvent.click(view.getByRole("button", { name: "Merge" }));
  expect(onMerge).toHaveBeenCalledWith("p2");
});
