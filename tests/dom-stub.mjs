// Minimal DOM stand-in so src/app.js can run under `node --test` without a dependency.
import { readFileSync } from "node:fs";
import vm from "node:vm";

function element() {
  const classes = new Set();
  const node = {
    value: "", textContent: "", innerHTML: "", className: "", disabled: false, dataset: {}, options: [], children: [], listeners: {}, attributes: {},
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      contains: name => classes.has(name),
      toggle: (name, on = !classes.has(name)) => { on ? classes.add(name) : classes.delete(name); return on; }
    },
    addEventListener: (type, handler) => { node.listeners[type] = handler; },
    setAttribute: (name, value) => { node.attributes[name] = value; },
    removeAttribute: name => { delete node.attributes[name]; },
    querySelector: () => null,
    replaceChildren: (...items) => { node.children = items; node.value = items[0]?.value ?? ""; },
    appendChild: item => node.children.push(item),
    querySelectorAll: () => [],
    focus() {}, remove() {}
  };
  return node;
}

// Loads one script or a list of them, in order, in English unless `language` says otherwise.
export function loadPage(paths, { fetch, extra = {}, values = {}, language = "en", location = { hostname: "127.0.0.1", search: "" } }) {
  const nodes = new Map();
  const $ = selector => { if (!nodes.has(selector)) nodes.set(selector, element()); return nodes.get(selector); };
  for (const [selector, value] of Object.entries(values)) $(selector).value = value;
  const store = new Map();
  const saved = new Map(language ? [["hellas-language", language]] : []);
  const storage = map => ({ getItem: key => map.get(key) ?? null, setItem: (key, value) => map.set(key, value) });
  const context = vm.createContext({
    console, URL, URLSearchParams, Intl, location, scrollTo() {}, performance, AbortController, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, encodeURIComponent, fetch,
    document: { querySelector: $, querySelectorAll: () => [], createElement: element, documentElement: element(), title: "" },
    sessionStorage: storage(store), localStorage: storage(saved),
    ...extra
  });
  context.window = context;
  for (const path of [paths].flat()) vm.runInContext(readFileSync(path, "utf8"), context);
  return { $, saved, run: code => vm.runInContext(code, context), settle: () => new Promise(resolve => setTimeout(resolve, 5)) };
}

export const json = (status, data) => ({ ok: status < 400, status, json: async () => data });
