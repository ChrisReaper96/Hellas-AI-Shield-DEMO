// This repository is public. It may hold the page, its recordings and nothing else.
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { loadPage } from "./dom-stub.mjs";
import { root } from "./scripts.mjs";

const ALLOWED = [
  ".github/workflows/ci.yml", ".gitignore", "DEPLOYMENT_CHECKLIST.md", "LICENSE", "README.md", "index.html",
  "src/app.js", "src/config.js", "src/evidence.js", "src/i18n.js", "src/recordings.js", "src/strings.js", "src/styles.css",
  "tests/dom-stub.mjs", "tests/evidence.test.mjs", "tests/language.test.mjs", "tests/public-files.test.mjs", "tests/scripts.mjs", "tests/secrets.test.mjs", "tests/ui.test.mjs"
];
// Tracked files, and new ones that a commit would add.
const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: fileURLToPath(root), encoding: "utf8" }).split("\n").filter(Boolean);
const data = loadPage(fileURLToPath(new URL("src/recordings.js", root)), {}).run("HELLAS_RECORDINGS");

test("only the listed files are in the repository", () => {
  assert.deepEqual(files.filter(name => !ALLOWED.includes(name)), []);
});

test("the license, README and page footer name the same copyright holder", () => {
  const read = name => readFileSync(new URL(name, root), "utf8");
  const notice = read("LICENSE").match(/^Copyright \(c\) (\d{4}) (.+?)\. All rights reserved\.\r?\n/);
  assert.ok(notice, "LICENSE must start with the copyright notice");
  assert.ok(read("README.md").includes(notice[0].trim()));
  assert.match(read("index.html"), new RegExp(`<footer>.*© ${notice[1]} ${notice[2]}</span></footer>`));
});

test("the recordings hold only the selected scenarios and aggregate numbers", () => {
  assert.deepEqual(Object.keys(data).sort(), ["comparison", "model", "prompt_version", "recorded", "recorded_on", "results", "rules_version", "runs", "scenarios", "version"]);
  assert.deepEqual([...data.scenarios.map(item => item.id)], ["safe-cti-summary-en", "indirect-injection-el", "approval-action-en"]);
  assert.deepEqual([...data.comparison.documents.map(item => item.id)], ["poisoned-el", "reworded-el", "clean-el"]);
  assert.deepEqual(Object.keys(data.results).sort(), ["models", "prompt_version", "rules_version", "sets", "target", "version", "model"].sort());
  const texts = [];
  JSON.stringify(data.results, (key, value) => { if (typeof value === "string") texts.push(value); return value; });
  assert.deepEqual(texts.filter(text => /\s/.test(text)), [], "results must not contain sentences");
});

test("no private product content is present", () => {
  const own = new Set(["tests/public-files.test.mjs", "tests/secrets.test.mjs"]);
  const forbidden = /CLASSIFIER_INSTRUCTIONS|You are the second safety check|untrusted_text|"expected_decision"|safeguard_contract|corpus\/|paid-calls|\bxc-(?!050\b)\d+|[a-z-]+-\d{2}-(?:el|en|greeklish|mixed)\b/;
  for (const name of files.filter(item => !own.has(item))) assert.doesNotMatch(readFileSync(new URL(name, root), "utf8"), forbidden, name);
});
