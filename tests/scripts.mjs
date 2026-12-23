// The scripts of a page, in the order index.html loads them.
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

export const root = new URL("../", import.meta.url);
export const html = readFileSync(new URL("index.html", root), "utf8");
export const scripts = [...html.matchAll(/<script src="([^"]+)"/g)].map(match => fileURLToPath(new URL(match[1], root)));
