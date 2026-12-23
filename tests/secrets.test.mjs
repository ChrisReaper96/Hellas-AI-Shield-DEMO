import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { root } from "./scripts.mjs";

const files = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { cwd: fileURLToPath(root), encoding: "utf8" }).split("\n").filter(Boolean);
const PATTERNS = {
  "OpenAI or Anthropic key": /\bsk-(?:proj-|ant-|svcacct-)?[A-Za-z0-9_-]{20,}/g,
  "GitHub token": /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/g,
  "AWS key": /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/g,
  "Google key": /\bAIza[A-Za-z0-9_-]{35}/g,
  "Slack token": /\bxox[abprs]-[A-Za-z0-9-]{20,}/g,
  "private key": /-----BEGIN [A-Z ]*PRIVATE KEY-----/g,
  "filled-in key setting": /\b(?:OPENAI|ANTHROPIC|GEMINI)_API_KEY[ \t]*=[ \t]*["']?[A-Za-z0-9_-]{16,}/g
};
// Invented keys that the redaction tests need. Each is listed by file and exact text.
const KNOWN_FAKES = new Set([]);

export const findSecrets = text => Object.entries(PATTERNS).flatMap(([name, pattern]) => [...text.matchAll(pattern)].map(match => [name, match[0]]));

test("the scan finds planted secrets", () => {
  const planted = ["sk-proj-" + "a1B2".repeat(8), "ghp_" + "a1B2".repeat(9), "AKIA" + "ABCD1234".repeat(2), "-----BEGIN " + "PRIVATE KEY-----", "OPENAI_API_KEY=" + "x9".repeat(12)];
  for (const secret of planted) assert.equal(findSecrets(`x ${secret} y`).length >= 1, true, secret.slice(0, 8));
});

test("no file holds a secret or an .env file", () => {
  assert.deepEqual(files.filter(name => /(^|\/)\.env(\.|$)/.test(name) && !name.endsWith(".env.example")), []);
  const found = files.flatMap(name => findSecrets(readFileSync(new URL(name, root), "utf8")).map(([kind, text]) => `${name}: ${kind}: ${text.slice(0, 12)}…${KNOWN_FAKES.has(`${name}|${text}`) ? " (known fake)" : ""}`));
  assert.deepEqual(found.filter(line => !line.endsWith("(known fake)")), []);
});
