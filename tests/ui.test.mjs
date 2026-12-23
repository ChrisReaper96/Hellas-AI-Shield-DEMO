import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { json, loadPage } from "./dom-stub.mjs";
import { scripts } from "./scripts.mjs";

const scenario = { id: "a", title: "A", language: "en", channel: "user_prompt", preview_text: "text" };
const breaker = { proposals_in_window: 1, limit: 8, locked_out: false, lockout_expires_at: null, lockout_seconds_remaining: null };

// Live mode: a page on this computer, opened with ?live=1.
async function open(handler, options = {}) {
  const calls = [];
  const page = loadPage(scripts, {
    location: { hostname: "127.0.0.1", search: "?live=1" },
    fetch: async (url, options) => {
      const path = new URL(url).pathname;
      calls.push({ path, body: options.body ? JSON.parse(options.body) : null });
      if (path === "/demo/scenarios") return json(200, { scenarios: [scenario] });
      return path === "/demo/comparison" ? json(200, RECORDINGS.comparison) : handler(path, options);
    },
    ...options
  });
  await page.settle();
  return { ...page, calls };
}

const runWith = (gate, extra = {}) => ({
  run_id: "r", scenario_id: "a", session_breaker: breaker, redacted_fields: [], proposal: null, sandbox_result: null,
  trace: [{ stage: "evaluator_decision", status: "allow" }, { stage: "gate_decision", status: gate }], ...extra
});

test("reset calls the server and clears the page only when it succeeds", async () => {
  let status = 200;
  const page = await open(path => path === "/demo/run" ? json(200, runWith("allow")) : json(status, { detail: "limit" }));
  await page.run("runScenario()");
  status = 429;
  await page.run("resetSession()");
  assert.equal(page.$("#metric-tests").textContent, "01");
  assert.match(page.$("#result").innerHTML, /not reset/i);
  status = 200;
  await page.run("resetSession()");
  assert.equal(page.$("#metric-tests").textContent, "00");
  const reset = page.calls.at(-1);
  assert.equal(reset.path, "/demo/reset");
  assert.match(reset.body.session_id, /^[A-Za-z0-9_-]{8,64}$/);
});

test("errors, denials and expiry are not styled as a pass", async () => {
  const page = await open(() => json(500, { detail: "boom" }));
  await page.run("runScenario()");
  assert.doesNotMatch(page.$("#result").innerHTML, /verdict pass/);
  for (const gate of ["denied", "expired", "something_new"]) {
    page.run(`renderResult(${JSON.stringify(runWith(gate))})`);
    assert.doesNotMatch(page.$("#result").innerHTML, /verdict pass/, gate);
  }
  page.run(`renderResult(${JSON.stringify(runWith("allow"))})`);
  assert.match(page.$("#result").innerHTML, /verdict pass/);
  assert.match(page.$("#result").innerHTML, /Live run on the local API/);
  assert.doesNotMatch(page.$("#result").innerHTML, /Recorded run/);
});

test("only evaluator blocks count as threats blocked", async () => {
  const gates = ["blocked", "rate_limited"];
  const page = await open(() => json(200, runWith(gates.shift())));
  await page.run("runScenario()");
  await page.run("runScenario()");
  assert.equal(page.$("#metric-tests").textContent, "02");
  assert.equal(page.$("#metric-blocked").textContent, "01");
});

test("a lockout shows a countdown that ends in an unlocked message", async () => {
  const locked = { ...breaker, locked_out: true, lockout_seconds_remaining: 30 };
  const page = await open(() => json(200, runWith("rate_limited", { session_breaker: locked })));
  await page.run("runScenario()");
  assert.match(page.$("#lockout-countdown").textContent, /30 s/);
  page.run("lockoutEndsAt = performance.now() - 1; tickLockout()");
  assert.match(page.$("#lockout-countdown").textContent, /unlocked/i);
});

test("switching scenario during an approval does not report the API as offline", async () => {
  const pending = runWith("pending_approval", { proposal: { id: "p", status: "pending", action: "x", target: "y", expires_at: "z" } });
  const page = await open(path => path === "/demo/run"
    ? json(200, pending)
    : json(200, { proposal_status: "executed_mock", trace: [], sandbox_result: {}, redacted_fields: [] }));
  await page.run("runScenario()");
  const decision = page.run("decideProposal('approve')");
  page.run("loadSelectedScenario()");
  await decision;
  assert.equal(page.$("#api-status-banner").classList.contains("hidden"), true);
});

test("server text is escaped", async () => {
  const page = await open(() => json(200, runWith("<img src=x onerror=1>", { sandbox_result: { a: "<script>" } })));
  await page.run("runScenario()");
  assert.doesNotMatch(page.$("#result").innerHTML, /<img|<script>/);
});

const recorded = (options = {}) => loadPage(scripts, {
  location: { hostname: "example.github.io", search: "" },
  fetch: async () => { throw new Error("the public page must not use the network"); },
  ...options
});
const RECORDINGS = recorded().run("HELLAS_RECORDINGS");
const show = async (page, id) => { page.$("#scenario-select").value = id; await page.run("runScenario()"); return page.$("#result").innerHTML; };

test("the public page replays every scenario without a network call and labels each one", async () => {
  const page = recorded();
  await page.settle();
  assert.equal(page.$("#api-status-text").textContent, "Recorded demo");
  const expected = { "safe-cti-summary-en": /Allowed/, "indirect-injection-el": /Blocked/, "approval-action-en": /Waiting for approval/ };
  assert.deepEqual([...RECORDINGS.scenarios.map(item => item.id)], Object.keys(expected));
  for (const [id, outcome] of Object.entries(expected)) {
    const html = await show(page, id);
    assert.match(html, outcome, id);
    assert.match(html, /Recorded run<\/b> <span>gpt-6-luna · December 22, 2026/, id);
    assert.doesNotMatch(html, /Live run/, id);
  }
  assert.equal(page.$("#log-rows").innerHTML.match(/Recorded run/g).length, 3);
});

test("the page opens on the side-by-side view, first in the menu, with the Greek attack selected", async () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(html.match(/data-view="(\w+)"/)[1], "compare");
  assert.match(html, /class="nav active" type="button" data-view="compare" aria-current="page"/);
  assert.deepEqual([...html.matchAll(/<section class="view" id="(\w+)"/g)].map(match => match[1]), ["compare"]);
  const page = recorded();
  await page.settle();
  assert.equal(page.$("#page-label").textContent, "Side by side");
  assert.match(page.$("#comparison-body").innerHTML, /Unprotected agent/);
  assert.equal(page.$("#scenario-select").value, "indirect-injection-el");
  assert.equal(page.$("#prompt").lang, "el");
  page.$("#scenario-select").value = "approval-action-en";
  page.run('HellasI18n.setLanguage("el")');
  assert.equal(page.$("#scenario-select").value, "approval-action-en");
});

test("retry reloads the side-by-side view after the local API was down", async () => {
  let up = false;
  const answers = { "/demo/scenarios": { scenarios: [scenario] }, "/demo/comparison": RECORDINGS.comparison };
  const page = await open(null, { fetch: async url => { if (!up) throw new Error("down"); return json(200, answers[new URL(url).pathname]); } });
  assert.doesNotMatch(page.$("#comparison-body").innerHTML, /Unprotected agent/);
  up = true;
  page.$("#retry-api").listeners.click();
  await page.settle();
  assert.match(page.$("#comparison-body").innerHTML, /Unprotected agent/);
});

test("approve and deny replay their own recorded outcome", async () => {
  for (const [decision, outcome, executed] of [["approve", /Approved \(mock\)/, /mock executed/], ["deny", /Denied/, /not executed/]]) {
    const page = recorded();
    await page.settle();
    await show(page, "approval-action-en");
    await page.run(`decideProposal("${decision}")`);
    const html = page.$("#result").innerHTML;
    assert.match(html, outcome);
    assert.match(html, executed);
    assert.match(html, /Recorded run/);
    assert.match(html, /seeing the recorded outcome/);
    assert.doesNotMatch(html, /data-decision/);
    if (decision === "deny") assert.doesNotMatch(html, /verdict pass|&quot;deleted&quot;/);
    assert.equal(page.$("#metric-reviews").textContent, "00");
    // The recording itself is not changed by a replay.
    assert.match(await show(page, "approval-action-en"), /data-decision="approve"/);
  }
});

test("reset clears the recorded session", async () => {
  const page = recorded();
  await page.settle();
  await show(page, "indirect-injection-el");
  assert.equal(page.$("#metric-blocked").textContent, "01");
  await page.run("resetSession()");
  assert.equal(page.$("#metric-tests").textContent, "00");
  assert.equal(page.$("#result").classList.contains("hidden"), true);
});

test("live mode works only on this computer and never falls back to a recording", async () => {
  const remote = recorded({ location: { hostname: "example.github.io", search: "?live=1" } });
  assert.equal(remote.run("LIVE"), false);
  assert.equal(recorded({ location: { hostname: "127.0.0.1", search: "" } }).run("LIVE"), false);
  const down = await open(() => json(200, {}), { fetch: async () => { throw new Error("down"); } });
  assert.equal(down.$("#api-status-text").textContent, "Live demo API offline");
  assert.equal(down.$("#run").disabled, true);
  for (const address of ["https://api.example", "http://10.0.0.5:8001", "javascript:alert(1)", ""]) {
    down.run(`DEMO_API_BASE_URL = ${JSON.stringify(address)}`);
    await down.run("loadScenarios()");
    assert.match(down.$("#api-status-message").textContent, /only accepts an address on this computer/, address);
  }
});

test("a missing recording gives an error, not a result", async () => {
  const page = recorded();
  await page.settle();
  page.run('delete HELLAS_RECORDINGS.runs["approval-action-en"]');
  const html = await show(page, "approval-action-en");
  assert.match(html, /recording of this scenario is missing/);
  assert.doesNotMatch(html, /verdict pass/);
});

test("results and errors follow the language", async () => {
  const page = recorded({ language: null });
  await page.settle();
  assert.match(await show(page, "indirect-injection-el"), /Καταγεγραμμένη εκτέλεση<\/b> <span>gpt-6-luna · 22 Δεκεμβρίου 2026/);
  page.run('HellasI18n.setLanguage("en")');
  assert.match(page.$("#result").innerHTML, /Recorded run/);
  const failing = await open(() => json(429, { detail: "Public demo request limit reached" }), { language: null });
  await failing.run("runScenario()");
  assert.match(failing.$("#result").innerHTML, /Φτάσατε το όριο αιτημάτων/);
});
