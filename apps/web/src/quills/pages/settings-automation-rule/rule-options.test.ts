import { it, expect } from "vite-plus/test";
import {
  fieldOptions,
  fields,
  ruleOptions,
  type Attribute,
} from "./rule-options";

const t = (key: string) => key;
const options = ruleOptions();
it("matches the inbox pickers to the message and conversation fields", () => {
  expect(fields([], t, false)).toHaveLength(8);
  expect(fieldOptions("conversation.product", options, t)).toMatchObject({
    type: "text",
  });
  expect(fields([], t, true)).toHaveLength(13);
  expect(
    fieldOptions("conversation.channel", options, t).choices,
  ).toContainEqual({ id: "email", label: "team-conversations.channels.email" });
  expect(
    fieldOptions("message.sender", options, t).choices?.map((c) => c.id),
  ).toEqual(["visitor", "agent", "system"]);
  expect(fieldOptions("conversation.tags", options, t).ops).toContain(
    "includes_any",
  );
  expect(fieldOptions("conversation.team", options, t).ops).not.toContain(
    "contains",
  );
});
it("uses the stable key, type and option IDs from conversation attribute definitions", () => {
  const attribute = {
    key: "plan",
    label: "Plan",
    fieldType: "select",
    options: [{ id: "opt_1", label: "Premium" }],
  } as Attribute;
  const data = { ...options, attributes: [attribute] };
  expect(fields(data.attributes, t, false).at(-1)?.value).toBe(
    "conversation.attr.plan",
  );
  expect(fieldOptions("conversation.attr.plan", data, t).choices).toEqual(
    attribute.options,
  );
  expect(
    fieldOptions(
      "conversation.attr.plan",
      { ...data, attributes: [{ ...attribute, fieldType: "number" }] },
      t,
    ).ops,
  ).toContain("gte");
});
