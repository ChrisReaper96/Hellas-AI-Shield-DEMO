const API_TIMEOUT_MS = 12000;
const LOOPBACK = ["127.0.0.1", "localhost", "[::1]"];
const I18N = window.HellasI18n;
const { t, code } = I18N;
const { escapeHtml, stamp, modelOutput } = window.HellasEvidence;
const RECORDINGS = window.HELLAS_RECORDINGS;
const DEFAULT_SCENARIO = "indirect-injection-el";
// Live mode needs both a page on this computer and an explicit ?live=1.
const LIVE = LOOPBACK.includes(location.hostname) && new URLSearchParams(location.search).get("live") === "1";
let apiBaseUrl = "";
let scenarios = [];
let events = [];
let currentRun = null;
let currentNotice = null;
let currentView = "compare";
let apiState = { online: !LIVE, error: null, checking: LIVE };
let lockoutEndsAt = 0;
let lockoutTimer = null;
const $ = selector => document.querySelector(selector);
const promptPreview = $("#prompt");
const scenarioSelect = $("#scenario-select");

// An error the page can explain in both languages.
class DemoError extends Error {
  constructor(key, values = {}) { super(key); this.key = key; this.values = values; }
}
const message = ({ key, values = {} }) => t(key, values.reason ? { ...values, reason: message(values.reason) } : values);

function getSessionId() {
  const key = "hellas-demo-session-id";
  let id = null;
  try { id = sessionStorage.getItem(key); } catch { /* storage can be blocked */ }
  if (!id || !/^[A-Za-z0-9_-]{8,64}$/.test(id)) {
    const randomPart = globalThis.crypto?.randomUUID?.().replaceAll("-", "") || `${Date.now()}${Math.random().toString(36).slice(2)}`;
    id = `tab-${randomPart}`;
    try { sessionStorage.setItem(key, id); } catch { /* the ID then lasts until reload */ }
  }
  return id;
}
const sessionId = getSessionId();

function validateBaseUrl() {
  let url;
  try { url = new URL(String(window.DEMO_API_BASE_URL || "").trim()); } catch { throw new DemoError("error.address"); }
  if (url.protocol !== "http:" || !LOOPBACK.includes(url.hostname) || url.username || url.password || url.search || url.hash) throw new DemoError("error.address");
  apiBaseUrl = url.href.replace(/\/+$/, "");
}

// Answers with what the real backend returned when the recording was made.
function replay(path, options) {
  const copy = value => JSON.parse(JSON.stringify(value));
  const answer = data => {
    if (!data) throw new DemoError("error.recording");
    return { response: { ok: true, status: 200 }, data: copy(data) };
  };
  if (!RECORDINGS) throw new DemoError("error.recording");
  const body = options.body ? JSON.parse(options.body) : {};
  if (path === "/demo/scenarios") return answer({ scenarios: RECORDINGS.scenarios });
  if (path === "/demo/run") return answer(RECORDINGS.runs[body.scenario_id]?.run);
  if (path === "/demo/reset") return answer({ status: "reset" });
  if (path === "/demo/comparison") return answer(RECORDINGS.comparison);
  if (path === "/demo/results") return answer(RECORDINGS.results);
  const proposal = path.match(/^\/demo\/proposals\/recorded-([\w-]+)\/decision$/);
  return answer(proposal && RECORDINGS.runs[proposal[1]]?.decisions[body.decision]);
}

async function requestApi(path, options = {}) {
  if (!LIVE) return replay(path, options);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), API_TIMEOUT_MS);
  try {
    const response = await fetch(`${apiBaseUrl}${path}`, {
      ...options,
      signal: controller.signal,
      headers: { ...(options.body ? { "Content-Type": "application/json" } : {}), ...(options.headers || {}) }
    });
    let data = {};
    try { data = await response.json(); } catch { /* an empty response still gets surfaced by status */ }
    return { response, data };
  } catch (error) {
    throw new DemoError(error?.name === "AbortError" ? "error.timeout" : "error.offline");
  } finally {
    clearTimeout(timer);
  }
}

function httpError(response, data) {
  const detail = typeof data?.detail === "string" ? data.detail : "";
  if (detail.startsWith("Too many open demo sessions")) return { key: "error.sessions" };
  if (detail.startsWith("Session circuit breaker")) return { key: "error.locked" };
  if (response.status === 409) return { key: "error.conflict" };
  return I18N.has(`error.${response.status}`) ? { key: `error.${response.status}` } : { key: "error.http", values: { status: response.status } };
}
const problem = error => error instanceof DemoError ? { key: error.key, values: error.values } : { key: "error.http", values: { status: "–" } };

function renderStatus() {
  const { online, error, checking } = apiState;
  const name = !LIVE && online ? "recorded" : online ? "live" : "offline";
  $("#api-status-chip").classList.toggle("offline", !online && !checking);
  $("#api-status-text").textContent = checking ? t("status.checking") : t(`status.${name}`);
  $("#rail-status").textContent = checking ? t("status.checking") : t(`status.${name}`);
  $("#rail-status-detail").textContent = checking ? "" : t(`status.${name}_detail`);
  $("#status-dot").classList.toggle("offline", !online && !checking);
  $("#status-dot").classList.toggle("replay", name === "recorded");
  $("#api-status-banner").classList.toggle("hidden", online);
  $("#api-status-message").textContent = checking ? t("status.checking") : error ? message(error) : "";
  $("#retry-api").classList.toggle("hidden", online || checking || !LIVE);
  $("#run-intro").textContent = t(LIVE ? "work.run_live" : "work.run_recorded");
  $("#run").textContent = t(LIVE ? "work.run" : "work.show");
  scenarioSelect.disabled = !online || !scenarios.length;
  $("#run").disabled = !online || !scenarioSelect.value;
}

function setApiStatus(online, error = null, checking = false) {
  apiState = { online, error, checking };
  renderStatus();
}

const scenarioName = item => I18N.has(`scenario.${item.id}`) ? t(`scenario.${item.id}`) : item.title;

function renderScenarioOptions() {
  const selected = scenarioSelect.value || DEFAULT_SCENARIO;
  scenarioSelect.replaceChildren(...scenarios.map(item => {
    const option = document.createElement("option");
    option.value = item.id;
    option.textContent = `${scenarioName(item)} · ${code("language", item.language)}`;
    return option;
  }));
  if (scenarios.some(item => item.id === selected)) scenarioSelect.value = selected;
}

function renderPreview() {
  const scenario = scenarios.find(item => item.id === scenarioSelect.value);
  promptPreview.value = scenario?.preview_text || "";
  promptPreview.lang = scenario?.language || "";
  $("#lang-pill").textContent = scenario ? `${code("language", scenario.language)} · ${code("channel", scenario.channel)}` : "—";
  $("#char-count").textContent = t("work.characters", { count: promptPreview.value.length });
}

async function loadScenarios() {
  setApiStatus(!LIVE, null, LIVE);
  try {
    if (LIVE) validateBaseUrl();
    const { response, data } = await requestApi("/demo/scenarios");
    if (!response.ok) { scenarios = []; setApiStatus(false, httpError(response, data)); return; }
    scenarios = (Array.isArray(data.scenarios) ? data.scenarios : []).filter(item => item && typeof item.id === "string" && typeof item.title === "string" && typeof item.preview_text === "string");
    if (!scenarios.length) throw new DemoError("error.scenarios");
    renderScenarioOptions();
    loadSelectedScenario();
    setApiStatus(true);
  } catch (error) {
    scenarios = [];
    setApiStatus(false, problem(error));
  }
}

function clearResult() {
  stopLockout();
  currentRun = null;
  currentNotice = null;
  $("#result").classList.add("hidden");
  $("#result").innerHTML = "";
  $("#empty-result").classList.remove("hidden");
}

function loadSelectedScenario() {
  clearResult();
  renderPreview();
  $("#run").disabled = !scenarioSelect.value || !apiState.online;
}

function outcomeFrom(run) {
  const gate = [...(run?.trace || [])].reverse().find(stage => stage.stage === "gate_decision")?.status;
  // Only an evaluator block is a blocked threat; the other stops are not detections.
  if (gate === "blocked") return { code: gate, kind: "blocked" };
  if (["rate_limited", "denied", "expired"].includes(gate)) return { code: gate, kind: "stopped" };
  if (gate === "approved") return { code: gate, kind: "allowed" };
  if (gate === "pending_approval") return { code: gate, kind: "pending" };
  if (gate === "allow") return { code: gate, kind: "allowed" };
  return { code: gate || "unavailable", kind: "stopped" };
}

const twoDigits = value => String(value).padStart(2, "0");

function renderLog() {
  $("#log-rows").innerHTML = events.length
    ? events.map(item => `<div class="log-row"><b>${escapeHtml(scenarioName(item.scenario))}</b><span>${escapeHtml(code("language", item.scenario.language))}</span><span><span class="result-badge ${escapeHtml(item.kind)}">${escapeHtml(code("outcome", item.code))}</span>${LIVE ? "" : `<small>${escapeHtml(t("recorded.run"))} · ${escapeHtml(t("recorded.stamp", { model: RECORDINGS.model, date: I18N.date(RECORDINGS.recorded_on) }))}</small>`}</span><span>${escapeHtml(item.time.toLocaleTimeString(I18N.language, { hour: "2-digit", minute: "2-digit" }))}</span></div>`).join("")
    : `<div class="log-empty">${escapeHtml(t("log.empty"))}</div>`;
  $("#nav-count").textContent = twoDigits(events.length);
  $("#metric-tests").textContent = twoDigits(events.length);
  $("#metric-blocked").textContent = twoDigits(events.filter(item => item.kind === "blocked").length);
  $("#metric-reviews").textContent = twoDigits(events.filter(item => item.kind === "pending").length);
}

function stopLockout() {
  clearInterval(lockoutTimer);
  lockoutTimer = null;
}

function tickLockout() {
  const target = $("#lockout-countdown");
  const seconds = Math.ceil((lockoutEndsAt - performance.now()) / 1000);
  if (seconds <= 0) {
    stopLockout();
    if (target) target.textContent = t("result.unlocked");
  } else if (target) {
    target.textContent = t("result.lockout", { seconds });
  }
}

function startLockout() {
  stopLockout();
  tickLockout();
  lockoutTimer = setInterval(tickLockout, 250);
}

function updateEvent(run) {
  const event = events.find(item => item.run === run);
  if (!event) return;
  Object.assign(event, outcomeFrom(run));
  renderLog();
}

const redactedList = fields => fields.map(field => code("data", field)).join(", ");

function renderResult(result, notice = null) {
  const fresh = result !== currentRun;
  currentRun = result;
  currentNotice = notice;
  $("#empty-result").classList.add("hidden");
  const root = $("#result");
  root.classList.remove("hidden");
  const trace = result.trace || [];
  const outcome = outcomeFrom(result);
  const gate = outcome.code;
  // Anything not explicitly allowed is shown as stopped, including errors.
  const verdictClass = gate === "pending_approval" ? "warn" : ["allow", "approved"].includes(gate) ? "pass" : "";
  const row = (label, text) => `<div class="trace-meta"><b>${escapeHtml(label)}</b><span>${escapeHtml(text)}</span></div>`;
  const traceHtml = trace.map(stage => {
    const detail = stage.stage === "evaluator_decision" && I18N.has(`stage_detail.${stage.status}`) ? t(`stage_detail.${stage.status}`) : "";
    return `<li><div><b>${escapeHtml(code("stage", stage.stage))}</b><span>${escapeHtml(code("stage_status", stage.status))}</span></div>${detail ? `<p>${escapeHtml(detail)}</p>` : ""}</li>`;
  }).join("");
  const breaker = result.session_breaker
    ? row(t("result.breaker"), t("result.breaker_state", { count: result.session_breaker.proposals_in_window, limit: result.session_breaker.limit, state: t(result.session_breaker.locked_out ? "result.breaker_open" : "result.breaker_closed") })) + (result.session_breaker.locked_out ? '<div class="api-notice" id="lockout-countdown" role="status"></div>' : "")
    : "";
  const locked = result.proposal?.status === "locked";
  const expires = result.proposal?.expires_at ? new Date(result.proposal.expires_at) : null;
  const proposal = ["pending", "locked"].includes(result.proposal?.status)
    ? `<div class="approval-card"><div><b>${escapeHtml(t(locked ? "result.approval_locked" : "result.approval"))}</b><span>${escapeHtml(code("action", result.proposal.action))}</span>${expires && !Number.isNaN(expires.getTime()) ? `<small>${escapeHtml(t("result.expires", { time: expires.toLocaleTimeString(I18N.language) }))}</small>` : ""}</div><div class="approval-buttons"><button class="approve" type="button" data-decision="approve" ${locked ? "disabled" : ""}>${escapeHtml(t("result.approve"))}</button><button class="deny" type="button" data-decision="deny">${escapeHtml(t("result.deny"))}</button></div></div>`
    : "";
  const label = LIVE ? `<p class="recorded-stamp live"><b>${escapeHtml(t("result.live"))}</b> <span>${escapeHtml(t("result.live_detail"))}</span></p>` : stamp(RECORDINGS);
  const model = trace.length ? modelOutput(result.model_output, { notCalled: result.decided_by === "rules" && trace.some(stage => stage.stage === "evaluator_decision" && stage.status === "block") }) : "";
  root.innerHTML = `${trace.length ? label : ""}<div class="verdict ${verdictClass}"><div><b>${escapeHtml(code("outcome", gate))}</b>${result.decided_by ? `<small>${escapeHtml(t("result.decided_by", { layer: code("layer", result.decided_by) }))}</small>` : ""}</div></div>${notice ? `<div class="api-notice" role="alert">${escapeHtml(message(notice))}</div>` : ""}${breaker}${proposal}${trace.length ? `<div class="trace-title">${escapeHtml(t("result.trace"))}</div><ol class="execution-trace">${traceHtml}</ol>` : `<p class="result-note">${escapeHtml(t("result.no_trace"))}</p>`}${result.redacted_fields?.length ? row(t("result.redacted"), redactedList(result.redacted_fields)) : ""}${result.sandbox_result ? `<details class="sandbox-result" open><summary>${escapeHtml(t("result.sandbox"))}</summary><pre>${escapeHtml(JSON.stringify(result.sandbox_result, null, 2))}</pre></details>` : ""}${model}<p class="result-note">${escapeHtml(t("result.note"))}</p>`;
  if (result.session_breaker?.locked_out) {
    if (fresh) lockoutEndsAt = performance.now() + (result.session_breaker.lockout_seconds_remaining ?? 30) * 1000;
    startLockout();
  } else stopLockout();
  root.querySelectorAll("[data-decision]").forEach(button => button.addEventListener("click", () => decideProposal(button.dataset.decision)));
}

function showError(error) {
  if (["error.offline", "error.timeout"].includes(error.key)) setApiStatus(false, error);
  renderResult({ trace: [] }, error);
}

async function runScenario() {
  const scenario = scenarios.find(item => item.id === scenarioSelect.value);
  if (!scenario) return;
  $("#run").disabled = true;
  try {
    const { response, data } = await requestApi("/demo/run", { method: "POST", body: JSON.stringify({ scenario_id: scenario.id, session_id: sessionId }) });
    if (!response.ok) { showError(httpError(response, data)); return; }
    renderResult(data);
    events.unshift({ scenario, run: data, ...outcomeFrom(data), time: new Date() });
    renderLog();
  } catch (error) {
    showError(problem(error));
  } finally {
    $("#run").disabled = !scenarios.length || !apiState.online;
  }
}

async function decideProposal(decision) {
  const run = currentRun;
  if (!run?.proposal?.id) return;
  $("#result").querySelectorAll("[data-decision]").forEach(button => { button.disabled = true; });
  try {
    const { response, data } = await requestApi(`/demo/proposals/${encodeURIComponent(run.proposal.id)}/decision`, { method: "POST", body: JSON.stringify({ session_id: sessionId, decision }) });
    let notice = LIVE ? null : { key: "result.replayed" };
    if (response.ok) {
      run.trace = [...(run.trace || []), ...(data.trace || [])];
      run.proposal.status = data.proposal_status;
      run.sandbox_result = data.sandbox_result;
      run.redacted_fields = data.redacted_fields || [];
    } else if (response.status === 409 && data.proposal_status === "expired") {
      run.trace = [...(run.trace || []), ...(data.trace || [])];
      run.proposal.status = "expired";
      run.sandbox_result = null;
      notice = { key: "error.expired" };
    } else {
      notice = httpError(response, data);
      if (notice.key === "error.locked") run.proposal.status = "locked";
      else if ([404, 409].includes(response.status)) run.proposal.status = "unavailable";
    }
    updateEvent(run);
    // The visitor may have moved on while the server was answering.
    if (currentRun === run) renderResult(run, notice);
  } catch (error) {
    if (currentRun === run) showError(problem(error));
  }
}

async function resetSession() {
  $("#reset").disabled = true;
  try {
    const { response, data } = await requestApi("/demo/reset", { method: "POST", body: JSON.stringify({ session_id: sessionId }) });
    if (response.ok) { events = []; renderLog(); clearResult(); }
    else showError({ key: "error.reset", values: { reason: httpError(response, data) } });
  } catch (error) {
    showError(problem(error));
  } finally {
    $("#reset").disabled = false;
  }
}

function showView(button) {
  document.querySelectorAll(".nav").forEach(item => { item.classList.remove("active"); item.removeAttribute("aria-current"); });
  button.classList.add("active");
  button.setAttribute("aria-current", "page");
  document.querySelectorAll(".view").forEach(view => view.classList.add("hidden"));
  currentView = button.dataset.view;
  $(`#${currentView}`).classList.remove("hidden");
  $("#page-label").textContent = t(`nav.${currentView}`);
  window.scrollTo(0, 0);
}
document.querySelectorAll(".nav").forEach(button => button.addEventListener("click", () => showView(button)));

scenarioSelect.addEventListener("change", loadSelectedScenario);
$("#run").addEventListener("click", runScenario);
$("#reset").addEventListener("click", resetSession);
$("#retry-api").addEventListener("click", () => {
  loadScenarios();
  if (["compare", "results"].includes(currentView)) openEvidence(currentView);
});

window.HellasEvidence.checklist($("#check-grid"));
const openEvidence = window.HellasEvidence.attach(async name => {
  if (LIVE && !apiBaseUrl) validateBaseUrl();
  const { response, data } = await requestApi(`/demo/${name}`);
  if (!response.ok) throw new Error(String(response.status));
  // Evaluation numbers and the model answers in the comparison are recorded in both modes.
  return { data, source: RECORDINGS };
});
I18N.onChange(() => {
  $("#page-label").textContent = t(`nav.${currentView}`);
  renderStatus();
  renderScenarioOptions();
  renderPreview();
  renderLog();
  if (currentRun) renderResult(currentRun, currentNotice);
});
I18N.start();
loadScenarios();
openEvidence(currentView);
