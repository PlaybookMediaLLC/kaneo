import { waitFor } from "@testing-library/react";
import { expect, it } from "vite-plus/test";
import { mockApi } from "../../test/mock-api";
import { renderQuillsHook } from "../../test/render";
import { useContactIdentities } from "./use-contact-identities";

it("loads linked identities and filters duplicates matching the principal", async () => {
  const api = mockApi();
  api.reply({
    items: [{ id: "i1", kind: "email", value: "alt@acme.test" }],
  });
  api.reply({
    items: [
      {
        primaryPrincipalId: "p1",
        duplicatePrincipalId: "p2",
        primaryName: "Ada",
        duplicateName: "Ada Alt",
        reason: "same_email",
      },
      {
        primaryPrincipalId: "p3",
        duplicatePrincipalId: "p4",
        primaryName: "Bob",
        duplicateName: "Robert",
        reason: "same_domain",
      },
    ],
  });
  const view = renderQuillsHook(() => useContactIdentities("w1", "p1"), {});
  await waitFor(() => expect(view.result.current.items).toHaveLength(1));
  await waitFor(() => expect(view.result.current.matchingDups).toHaveLength(1));
  expect(view.result.current.matchingDups[0]?.duplicatePrincipalId).toBe("p2");
});
