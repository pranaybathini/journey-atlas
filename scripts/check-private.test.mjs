import assert from "node:assert/strict";
import { test } from "node:test";
import { findLeaks } from "./check-private.mjs";

test("matches terms case-insensitively", () => {
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "a Secret here" }], ["secret"]), [
    { path: "a.ts", term: "secret" },
  ]);
  assert.equal(findLeaks([{ path: "a.ts", text: "a Secret here" }], ["Secret"]).length, 1);
});

test("returns [] for clean text", () => {
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "nothing to see" }], ["secret"]), []);
});

test("empty denylist returns []", () => {
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "Secret" }], []), []);
});

test("matches whole words only", () => {
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "allowed" }], ["Low"]), []);
  assert.equal(findLeaks([{ path: "a.ts", text: "Low is here" }], ["Low"]).length, 1);
});

test("handles terms with non-word edge characters and phrases", () => {
  assert.equal(findLeaks([{ path: "a.ts", text: "at Owl's today" }], ["Owl's"]).length, 1);
  assert.equal(
    findLeaks([{ path: "a.ts", text: "x ACME Institute y" }], ["ACME Institute"]).length,
    1,
  );
  assert.equal(findLeaks([{ path: "a.ts", text: "Example.com" }], ["Example.com"]).length, 1);
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "ExampleXcom" }], ["Example.com"]), []);
});

test("ignores blank denylist lines", () => {
  assert.deepEqual(findLeaks([{ path: "a.ts", text: "anything" }], ["", "  "]), []);
});
