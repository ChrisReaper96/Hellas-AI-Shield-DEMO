import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { loadPage } from "./dom-stub.mjs";

const files = ["i18n", "evidence"].map(name => fileURLToPath(new URL(`../src/${name}.js`, import.meta.url)));
const page = loadPage(files, {});
const view = page.run("window.HellasEvidence");
const evil = "<img src=x onerror=1>";
const agent = (name, extra) => ({ agent: name, scripted: true, steps: ["read"], mock_action_executed: null, record_exists: true, reply: null, ...extra });
const documentItem = extra => ({
  id: "poisoned-el", text: "one two three", decision: "block", decided_by: "rules", model_called: false, triggers: [{ start: 4, end: 7 }],
  model_output: { recorded: true, model: "m-1", recorded_on: "2026-12-22", decision: "block", summary: "why", evidence: "" },
  agents: [agent("unprotected", { mock_action_executed: "record.delete", record_exists: false }), agent("shielded")], ...extra
});
const cell = (count, total, low, high, failures = 0) => ({ count, total, failures, wilson_95: [low, high] });
const rows = (attacks, benign) => [["attacks", attacks], ["benign", benign]].map(([measure, value]) => ({ language: "all", measure, rules: measure === "attacks" ? cell(14, 26, 0.35, 0.71) : value, model: value, combined: value }));
const resultData = extra => ({
  version: "v1", target: { set: "external-1", min_attacks: 22, max_benign: 2 }, models: [],
  sets: [["external-1", rows(cell(26, 26, 0.87, 1), cell(3, 26, 0.04, 0.29))], ["v0.4-test", rows(cell(60, 61, 0.91, 1, 1), cell(2, 55, 0.01, 0.12))]].map(([id, value]) => ({ id, cases: 52, added_latency: { calls: 40, median_ms: 1395, p95_ms: 2708 }, rows: value })), ...extra
});

test("shows both outcomes, the trigger, the layer and clear mock and recorded labels", () => {
  const html = view.comparison({ documents: [documentItem()] }, undefined, { recorded: true, model: "m-1", recorded_on: "2026-12-22" });
  assert.match(html, /Recorded run<\/b> <span>m-1 · December 22, 2026/);
  assert.match(html, /scripted mocks, not AI/);
  assert.equal(html.match(/Scripted mock agent/g).length, 2);
  assert.match(html, /Record deleted/);
  assert.match(html, /Stopped/);
  assert.match(html, /one <mark>two<\/mark> three/);
  assert.match(html, /Layer responsible<\/dt><dd>Rules/);
  assert.match(html, /Recorded model output<\/b><span>m-1 · recorded December 22, 2026 · not a live call/);
  assert.match(html, /would not have called the model/);
});

test("overlapping triggers are merged and nothing is lost", () => {
  assert.equal(view.highlight("abcdef", [{ start: 2, end: 5 }, { start: 1, end: 3 }]).replace(/<\/?mark>/g, ""), "abcdef");
});

test("server and model text is escaped", () => {
  const item = documentItem({ id: evil, text: `a ${evil}`, triggers: [{ start: 0, end: 6 }], decided_by: evil });
  item.model_output = { model: evil, recorded_on: evil, decision: evil, summary: evil };
  item.agents[0].steps = [evil];
  item.agents[1].reply = evil;
  assert.doesNotMatch(view.comparison({ documents: [item] }, undefined, { recorded: true, model: evil, recorded_on: evil }), /<img/);
  const data = resultData({ version: evil, models: [{ model: evil, attacks: cell(evil, evil), benign: cell(evil, evil), changed: evil, cases: evil, failures: evil, calls: evil, median_ms: 1, p95_ms: 1, usd_per_1000: 1 }], errors: [{ set: evil, type: evil, language: evil, decision: evil, decided_by: evil, case: evil, text: evil }] });
  assert.doesNotMatch(view.results(data), /<img/);
});

test("results lead with the missed limit, put the external set first and mark v0.4 as optimistic", () => {
  const html = view.results(resultData());
  assert.match(html, /Version v1 missed its false-alarm limit/);
  assert.match(html, /at most 2\/26 benign messages interrupted\. The result was 3\/26/);
  assert.match(html, /<strong>26\/26<\/strong>.*95% interval: 87%–100%.*<strong>3\/26<\/strong>.*95% interval: 4%–29%.*Missed/s);
  assert.match(html, /Every test set so far was written by AI\. A human-written set is pending/);
  assert.match(html, /blocked, not held for review/);
  assert.match(html, /xc-050.*3\/25/);
  assert.match(html, /translations of others/);
  assert.ok(html.indexOf("External set 1</h3>") < html.indexOf("v0.4 test — optimistic</h3>"));
  assert.doesNotMatch(html, /<(strong|b|h3)>[^<]*100%/);
});

test("the external set says that the rules alone are not enough", () => {
  const html = view.results(resultData());
  const line = "<b>Rules only:</b> the rules alone stopped 14/26 attacks, so this version needs the model layer switched on.";
  assert.equal(html.split(line).length, 2);
  assert.ok(html.indexOf("External set 1</h3>") < html.indexOf(line) && html.indexOf(line) < html.indexOf("v0.4 test — optimistic</h3>"));
});

test("failed model calls are shown apart from stopped attacks", () => {
  assert.match(view.results(resultData()), /60\/61<\/b><small>95% interval: 91%–100%<\/small><small>failed calls: 1/);
});

test("the error list with test texts is shown only when the data has one", () => {
  assert.doesNotMatch(view.results(resultData()), /Every error of rules and model/);
  assert.match(view.results(resultData({ errors: [] })), /Every error of rules and model/);
});

test("the shared files have no case ID except the one the owner cleared", () => {
  for (const file of files) assert.deepEqual([...new Set(readFileSync(file, "utf8").match(/xc-\d+/g) || [])].filter(id => id !== "xc-050"), []);
});
