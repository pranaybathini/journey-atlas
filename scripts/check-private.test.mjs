import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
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

const CLI = resolve(import.meta.dirname, "check-private.mjs");

function makeRepo({ denylist, files }) {
  const dir = mkdtempSync(join(tmpdir(), "check-private-"));
  const git = (...args) => spawnSync("git", args, { cwd: dir });
  git("init", "-q");
  if (denylist !== undefined) {
    mkdirSync(join(dir, ".private-source"));
    writeFileSync(join(dir, ".private-source", "denylist.txt"), denylist);
  }
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
  git("add", ...Object.keys(files));
  return dir;
}

const runCli = (cwd) => spawnSync("node", [CLI], { cwd, encoding: "utf8" });

test("CLI exits 1 and lists path: term for a tracked leak", () => {
  const dir = makeRepo({ denylist: "secret\n", files: { "a.txt": "a Secret here" } });
  const res = runCli(dir);
  assert.equal(res.status, 1);
  assert.match(res.stderr + res.stdout, /a\.txt: secret/);
});

test("CLI exits 0 for clean tracked files", () => {
  const dir = makeRepo({ denylist: "secret\n", files: { "a.txt": "nothing here" } });
  const res = runCli(dir);
  assert.equal(res.status, 0);
});

test("CLI warns and exits 0 when the denylist is absent", () => {
  const dir = makeRepo({ files: { "a.txt": "a Secret here" } });
  const res = runCli(dir);
  assert.equal(res.status, 0);
  assert.match(res.stderr + res.stdout, /not found/);
});
