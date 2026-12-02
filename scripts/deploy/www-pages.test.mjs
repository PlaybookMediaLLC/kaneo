import assert from "node:assert/strict";
import { test } from "node:test";
import { recordsToCreate, zoneName } from "./www-pages.mjs";

test("domains without a web record get a proxied CNAME; existing ones are left alone", () => {
  const existing = [
    { type: "MX", name: "usealbus.app" },
    { type: "TXT", name: "usealbus.app" },
    { type: "CNAME", name: "www.usealbus.app" },
    { type: "A", name: "app.usealbus.app" },
  ];
  assert.deepEqual(
    recordsToCreate(
      existing,
      ["usealbus.app", "www.usealbus.app"],
      "albus-www.pages.dev",
    ),
    [
      {
        type: "CNAME",
        name: "usealbus.app",
        content: "albus-www.pages.dev",
        proxied: true,
        ttl: 1,
      },
    ],
    "email records don't block the apex, and an existing web record is never replaced",
  );
  assert.deepEqual(recordsToCreate([], [], "albus-www.pages.dev"), []);
});

test("the zone is the domain's last two labels", () => {
  assert.equal(zoneName("www.usealbus.app"), "usealbus.app");
  assert.equal(zoneName("usealbus.app"), "usealbus.app");
});
