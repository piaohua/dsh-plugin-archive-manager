// dsh-plugin-archive-manager — Client bundle 构建脚本。
//
// 把 src/client.src.js（含 __CSS_PLACEHOLDER__ 占位符）与 src/*.css 组装成
// lib/client.js（window.__ModuleLoader__.load 格式，样式内嵌，独立注入）。

import { readFileSync, writeFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const read = (path) => readFileSync(resolve(root, path), "utf8");

const src = read("src/client.src.js");
const rows = read("src/rows.css");
const browser = read("src/browser.css");
const picker = read("src/picker.css");
const extra = read("src/extra.css");

const cssBlock = [
  "const ROWS_CSS = " + JSON.stringify(rows) + ";",
  "const BROWSER_CSS = " + JSON.stringify(browser) + ";",
  "const PICKER_CSS = " + JSON.stringify(picker) + ";",
  "const EXTRA_CSS = " + JSON.stringify(extra) + ";",
  "for (const [tagId, css] of [",
  '  ["@dsh-plugin-archive-manager/rows.css", ROWS_CSS],',
  '  ["@dsh-plugin-archive-manager/browser.css", BROWSER_CSS],',
  '  ["@dsh-plugin-archive-manager/picker.css", PICKER_CSS],',
  '  ["@dsh-plugin-archive-manager/extra.css", EXTRA_CSS]',
  "]) {",
  '  if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {',
  '    const tag = document.createElement("style");',
  '    tag.dataset.plugin = "dsh-plugin-archive-manager";',
  '    tag.dataset.pluginCss = tagId;',
  "    tag.textContent = css;",
  "    document.head.appendChild(tag);",
  "  }",
  "}",
  ""
].join("\n");

if (!src.includes("__CSS_PLACEHOLDER__")) {
  console.error("[build] src/client.src.js missing __CSS_PLACEHOLDER__ marker");
  process.exit(1);
}

const out = src.replaceAll("__CSS_PLACEHOLDER__", cssBlock);
writeFileSync(resolve(root, "lib/client.js"), out);
console.log("[build] lib/client.js written (" + out.length + " bytes)");
