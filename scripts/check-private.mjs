import { execFileSync } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Case-insensitive whole-word/phrase regex; word boundaries apply only at word-char edges. */
function termRegex(term) {
  const start = /^\w/.test(term) ? "(?<!\\w)" : "";
  const end = /\w$/.test(term) ? "(?!\\w)" : "";
  return new RegExp(start + escapeRegExp(term) + end, "i");
}

export function findLeaks(files, denylist) {
  const terms = denylist.map((t) => t.trim()).filter(Boolean);
  const compiled = terms.map((term) => ({ term, re: termRegex(term) }));
  const leaks = [];
  for (const { path, text } of files) {
    for (const { term, re } of compiled) {
      if (re.test(text)) leaks.push({ path, term });
    }
  }
  return leaks;
}

const DENYLIST_PATH = ".private-source/denylist.txt";

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });
}

function main() {
  if (!existsSync(DENYLIST_PATH)) {
    console.warn(`check-private: ${DENYLIST_PATH} not found, skipping scan`);
    return 0;
  }
  const denylist = readFileSync(DENYLIST_PATH, "utf8").split(/\r?\n/);
  const paths = new Set([
    ...git(["ls-files"]).split("\n"),
    ...git(["diff", "--cached", "--name-only"]).split("\n"),
  ]);
  const files = [];
  for (const path of paths) {
    if (!path || !existsSync(path)) continue;
    const buf = readFileSync(path);
    if (buf.includes(0)) continue; // binary
    files.push({ path, text: buf.toString("utf8") });
  }
  const leaks = findLeaks(files, denylist);
  for (const { path, term } of leaks) console.error(`${path}: ${term}`);
  return leaks.length > 0 ? 1 : 0;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) process.exit(main());
