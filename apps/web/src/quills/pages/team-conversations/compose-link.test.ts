import { it, expect } from "vite-plus/test";
import { composeLink } from "./compose-link";
it("requires an explicit compose flag and ignores structured input", () => {
  expect(composeLink({ to: "a@b.test" })).toBeUndefined();
  expect(composeLink({ compose: false })).toBeUndefined();
  expect(composeLink({ compose: "", body: { bad: true }, to: ["a"] })).toEqual({
    to: "",
    body: "",
    subject: "",
  });
});
it("keeps readable text and strips markup, scripts and header line breaks", () => {
  expect(
    composeLink({
      compose: true,
      to: "  ada@example.test  ",
      subject: "Update\r\nBCC",
      body: '<p>A &amp; B</p><img src=x onerror="bad()"><script>ignore()</script>Second<br>Third',
    }),
  ).toEqual({
    subject: "Update BCC",
    to: "ada@example.test",
    body: "A & B\nSecond\nThird",
  });
});
