// dsh-plugin-archive-manager — 发布前自检脚本。
//
// 检查发布物（npm pack 的内容）是否满足 DSH 插件组合要求：
//   - dsh.bundle.patch 指向存在的组合补丁
//   - dsh.client 声明（platform web + exports["./client"]）
//   - Host 半区 / Client 半区 bundle 存在且 Client bundle 是 __ModuleLoader__ 格式
//   - 双语 README 存在
// 失败以非零码退出，防止发布坏包。

import { existsSync, readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const errors = [];
const warn = (message) => console.warn(`[verify] ${message}`);

function readJson(path) {
  try {
    return JSON.parse(readFileSync(path, "utf8"));
  } catch (error) {
    errors.push(`cannot read ${path}: ${error.message}`);
    return null;
  }
}

const pkg = readJson(resolve(root, "package.json"));
if (pkg === null) {
  console.error("[verify] failed");
  process.exit(1);
}

// ---- dsh.bundle ----
const patchRel = pkg.dsh?.bundle?.patch;
if (typeof patchRel !== "string") {
  errors.push('package.json missing dsh.bundle.patch (a string path to the composition patch)');
} else if (!existsSync(resolve(root, patchRel))) {
  errors.push(`dsh.bundle.patch "${patchRel}" does not exist`);
}

// ---- dsh.client ----
const clientDecl = pkg.dsh?.client;
if (clientDecl === undefined) {
  errors.push('package.json missing dsh.client declaration');
} else {
  if (clientDecl.platform !== "web") errors.push('dsh.client.platform must be "web"');
  if (clientDecl.inject !== undefined && !Array.isArray(clientDecl.inject)) {
    errors.push("dsh.client.inject must be a string array");
  }
}
const clientExport = pkg.exports?.["./client"];
if (typeof clientExport !== "string") {
  errors.push('package.json exports["./client"] must be a string path');
} else if (!existsSync(resolve(root, clientExport))) {
  errors.push(`exports["./client"] "${clientExport}" does not exist`);
}

// ---- halves ----
const mainRel = pkg.main;
if (typeof mainRel !== "string") {
  errors.push("package.json missing main (the Host half entry)");
} else if (!existsSync(resolve(root, mainRel))) {
  errors.push(`main "${mainRel}" does not exist`);
}

if (typeof clientExport === "string") {
  const clientPath = resolve(root, clientExport);
  if (existsSync(clientPath)) {
    const content = readFileSync(clientPath, "utf8");
    if (!content.includes("window.__ModuleLoader__.load")) {
      errors.push("lib/client.js must be a window.__ModuleLoader__.load(...) bundle");
    }
    if (!content.includes(`id: "${pkg.name}"`)) {
      errors.push(`lib/client.js bundle id must be "${pkg.name}" (the loader entry name)`);
    }
  }
}

// ---- docs ----
for (const doc of ["README.md", "README.en.md"]) {
  if (!existsSync(resolve(root, doc))) errors.push(`${doc} is missing`);
}

if (errors.length > 0) {
  for (const error of errors) console.error(`[verify] FAIL: ${error}`);
  console.error("[verify] failed");
  process.exit(1);
}

console.log("[verify] ok");
