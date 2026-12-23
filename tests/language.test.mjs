import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { json, loadPage } from "./dom-stub.mjs";
import { html, scripts } from "./scripts.mjs";

const open = options => loadPage(scripts, { values: { "#scenario-select": "greek", "#provider-select": "openai" }, fetch: async () => json(200, { providers: [], scenarios: [] }), ...options });
const table = open().run("HellasI18n.table");
const GREEK = /[\u0370-\u03ff\u1f00-\u1fff]/;
// Names and symbols that are the same in both languages.
const SAME = /^(recorded\.stamp|language\.greeklish|data\.(email|iban)|result\.where)$/;

test("Greek is the default and the choice is remembered", () => {
  const page = open({ language: null });
  assert.equal(page.run("HellasI18n.language"), "el");
  assert.match(page.run("document.title"), GREEK);
  page.run('HellasI18n.setLanguage("en")');
  assert.equal(page.run("document.documentElement.lang"), "en");
  assert.equal(page.saved.get("hellas-language"), "en");
  page.run('HellasI18n.setLanguage("xx")');
  assert.equal(page.run("HellasI18n.language"), "en");
});

test("every text exists in both languages with the same placeholders", () => {
  const holes = text => [...text.matchAll(/\{\w+\}/g)].map(match => match[0]).sort().join();
  for (const [key, entry] of Object.entries(table)) {
    assert.equal(entry.length, 2, key);
    assert.ok(entry[0].trim() && entry[1].trim(), key);
    assert.equal(holes(entry[0]), holes(entry[1]), key);
    if (!SAME.test(key)) assert.match(entry[0], GREEK, key);
    assert.doesNotMatch(entry[1], GREEK, key);
  }
});

test("every key used by the page exists", () => {
  const used = [...html.matchAll(/data-i18n(?:-label)?="([^"]+)"/g)].map(match => match[1]);
  for (const path of scripts.filter(name => /(app|evidence|i18n)\.js$/.test(name))) {
    const source = readFileSync(path, "utf8");
    used.push(...[...source.matchAll(/\b(?:t|say)\("([^"]+)"/g)].map(match => match[1]));
    used.push(...[...source.matchAll(/"((?:work|status|result|compare|summary|provider|error|sample|advisory|results|outcome|log)\.[a-z_0-9]+)"/g)].map(match => match[1]));
  }
  assert.ok(used.length > 100);
  assert.deepEqual([...new Set(used)].filter(key => !Object.hasOwn(table, key)), []);
});

test("the page has no fixed text outside the translated elements", () => {
  const visible = html.replace(/<head>[\s\S]*?<\/head>|<noscript>.*?<\/noscript>|<script[\s\S]*?<\/script>|<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, "\n");
  const words = visible.split("\n").map(line => line.trim()).filter(line => /[A-Za-zΑ-ω]{2}/.test(line));
  const allowed = /^(HELLAS|AI SHIELD|HELLAS AI SHIELD|v[\d.]+ · (DEMO|LOCAL)|© 2026 Christodoulos Karapatakis|ΕΛ|EN|EL|OpenAI|Gemini|Anthropic|Ollama)$/;
  assert.deepEqual(words.filter(line => !allowed.test(line)), []);
});
