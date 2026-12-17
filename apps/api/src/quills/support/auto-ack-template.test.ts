import { expect, it } from "vite-plus/test";
import {
  ackVariables,
  ackNextOpening,
  formatAckTemplate,
  validateAckTemplate,
} from "./auto-ack-template";

it("allows the catalog, rejects invalid variables and formats one pass only", () => {
  for (const variable of ackVariables)
    expect(() => validateAckTemplate("{{" + variable + "}}")).not.toThrow();
  for (const bad of ["{{user.password}}", "{{foo", "{{}}", "{{hello x}}"])
    expect(() => validateAckTemplate(bad)).toThrow();
  const vars = {
    "customer.name": "A\r\nB",
    "workspace.name": "Acme",
    "conversation.subject": "{{customer.name}}",
    "conversation.reference": "#123",
    "officeHours.nextOpen": "",
    "helpCenter.url": "",
  };
  expect(
    formatAckTemplate(
      "Hi {{customer.name}}, {{conversation.reference}}",
      vars,
      true,
    ),
  ).toBe("Hi A B, #123");
  expect(formatAckTemplate("{{conversation.subject}}", vars)).toBe(
    "{{customer.name}}",
  );
});

it("formats the next opening in the workspace timezone and stays blank with no schedule", () => {
  const now = new Date("2026-12-13T16:00:00Z");
  expect(ackNextOpening(null, now)).toBe("");
  expect(
    ackNextOpening(
      {
        enabled: true,
        timezone: "Europe/Paris",
        intervals: [{ day: 1, start: "09:00", end: "17:00" }],
      },
      now,
    ),
  ).toMatch(/Monday.*09:00.*Paris/);
});
