// dsh-plugin-archive-manager — Client bundle 冒烟测试。
//
// 在 Node 中用一个最小化的浏览器桩（window/document/fetch）执行
// lib/client.js 的 factory，验证：
//   - bundle 定义阶段不抛错（CSS 注入、组件定义、词典、常量）；
//   - 导出 { apply, inject }，且 inject 服务列表正确。
// 组件渲染与交互需要真实浏览器，由功能验收清单覆盖。

import { readFileSync } from "node:fs";
import { resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const bundle = readFileSync(resolve(root, "lib/client.js"), "utf8");

// ---- 浏览器桩 ----
const elements = new Set();
globalThis.document = {
  querySelector: () => null,
  createElement: () => ({ dataset: {} }),
  head: {
    appendChild: (node) => { elements.add(node); }
  }
};
globalThis.window = {
  __ModuleLoader__: {
    load: ({ id, factory }) => {
      const fakeRequire = (spec) => {
        if (spec === "react/jsx-runtime") return { Fragment: "Fragment", jsx: () => null, jsxs: () => null };
        if (spec === "react") return { useState: () => [null, () => {}], useRef: () => ({}), useEffect: () => {}, useMemo: () => null, useCallback: () => {} };
        if (spec === "@deepseek-ai/dsh-client-ui-primitives") return new Proxy({}, { get: () => () => null });
        if (spec === "@deepseek-ai/dsh-client-runtime/client") return { defineStore: () => ({}), indexSubagentDescendants: () => new Map() };
        throw new Error(`smoke: unexpected require("${spec}")`);
      };
      const module = { exports: {} };
      const result = factory(fakeRequire);
      return result;
    }
  }
};

// 执行 bundle（factory 会在 load 里被调用）
const text = bundle.trim();
if (!text.includes("window.__ModuleLoader__.load")) {
  console.error("[smoke] bundle is not a window.__ModuleLoader__.load(...) bundle");
  process.exit(1);
}

let captured = null;
globalThis.window.__ModuleLoader__.load = ({ id, factory }) => {
  if (id !== "dsh-plugin-archive-manager") {
    console.error(`[smoke] unexpected bundle id: ${id}`);
    process.exit(1);
  }
  captured = factory;
};

// 用 Function 构造执行 bundle（保持全局桩可见）
new Function(text)();

if (captured === null) {
  console.error("[smoke] factory not registered");
  process.exit(1);
}

const fakeRequire = (spec) => {
  if (spec === "react/jsx-runtime") return { Fragment: "Fragment", jsx: () => null, jsxs: () => null };
  if (spec === "react") return { useState: () => [null, () => {}], useRef: () => ({}), useEffect: () => {}, useMemo: () => null, useCallback: () => {} };
  if (spec === "@deepseek-ai/dsh-client-ui-primitives") return new Proxy({}, { get: () => () => null });
  if (spec === "@deepseek-ai/dsh-client-runtime/client") return { defineStore: () => ({}), indexSubagentDescendants: () => new Map() };
  throw new Error(`smoke: unexpected require("${spec}")`);
};

const exports_ = captured(fakeRequire);

if (typeof exports_.apply !== "function") {
  console.error("[smoke] exports.apply is not a function");
  process.exit(1);
}
const expectedInject = ["slots", "sessions", "workspaces", "locale"];
if (JSON.stringify(exports_.inject) !== JSON.stringify(expectedInject)) {
  console.error(`[smoke] exports.inject mismatch: ${JSON.stringify(exports_.inject)}`);
  process.exit(1);
}
if (elements.size < 4) {
  console.error(`[smoke] expected 4 injected style tags, got ${elements.size}`);
  process.exit(1);
}

// ---- 客户端 apply() 的运行时补丁行为测试 ----
// 模拟 SessionRuntime / WorkspaceRuntime 的最小形状（原型方法 + 实例状态），
// 验证：
//   1. apply 把 project/clear 补到原型上；
//   2. 投影期间对“已归档当前会话”的 clear 被跳过（会话可继续查看）；
//   3. 投影之外的 clear（如用户点“新会话”）不受影响；
//   4. dispose 后原型还原。
function buildClientPatchHarness() {
  const sessionsProto = {
    clear() {
      this.current = undefined;
    }
  };
  const workspacesProto = {
    // 模拟官方 project() 的归档清空规则
    project() {
      const current = this.sessions.list.getSnapshot().current;
      if (current !== undefined && this.list.getSnapshot().archivedSessionIds.includes(current)) {
        this.sessions.clear();
      }
    }
  };
  const sessionsSvc = Object.create(sessionsProto);
  sessionsSvc.current = "archived-x";
  // 与真实 SessionRuntime/WorkspaceRuntime 一致：list 是实例属性（快照闭包）
  sessionsSvc.list = { getSnapshot: () => ({ current: sessionsSvc.current }) };
  const workspacesSvc = Object.create(workspacesProto);
  workspacesSvc.sessions = sessionsSvc; // WorkspaceRuntime 持有的 sessions 端口
  workspacesSvc.list = { getSnapshot: () => ({ archivedSessionIds: ["archived-x"] }) };
  return { sessionsProto, workspacesProto, sessionsSvc, workspacesSvc };
}

function buildClientCtx(harness) {
  const disposers = [];
  return {
    get(name) {
      if (name === "workspaces") return harness.workspacesSvc;
      if (name === "sessions") return harness.sessionsSvc;
      return undefined;
    },
    locale: {
      register: () => () => {}
    },
    slots: {
      inject: () => () => {}
    },
    effect(fn) {
      const disposer = fn();
      if (typeof disposer === "function") disposers.push(disposer);
      return () => {};
    },
    __dispose() {
      for (const d of [...disposers].reverse()) d();
    }
  };
}

{
  const harness = buildClientPatchHarness();
  const originalProject = harness.workspacesProto.project;
  const originalClear = harness.sessionsProto.clear;
  const ctx = buildClientCtx(harness);

  exports_.apply(ctx);

  if (harness.workspacesProto.project === originalProject) {
    console.error("[smoke] FAIL: workspaces project not patched");
    process.exit(1);
  }
  if (harness.sessionsProto.clear === originalClear) {
    console.error("[smoke] FAIL: sessions clear not patched");
    process.exit(1);
  }

  // 投影清空已归档当前会话 → 被跳过，会话保持选中
  harness.workspacesSvc.project();
  if (harness.sessionsSvc.current !== "archived-x") {
    console.error("[smoke] FAIL: archived current was cleared during projection");
    process.exit(1);
  }

  // 投影之外的 clear（用户主动清空）不受影响
  harness.sessionsSvc.clear();
  if (harness.sessionsSvc.current !== undefined) {
    console.error("[smoke] FAIL: user-initiated clear was suppressed");
    process.exit(1);
  }

  // dispose 后原型还原
  ctx.__dispose();
  if (harness.workspacesProto.project !== originalProject || harness.sessionsProto.clear !== originalClear) {
    console.error("[smoke] FAIL: prototypes not restored on dispose");
    process.exit(1);
  }
  // 还原后规则回归：投影再次清空已归档当前会话
  harness.sessionsSvc.current = "archived-x";
  harness.workspacesSvc.project();
  if (harness.sessionsSvc.current !== undefined) {
    console.error("[smoke] FAIL: archive-clear rule did not return after dispose");
    process.exit(1);
  }
}

console.log("[smoke] ok: factory executed, apply/inject exported, style tags injected, runtime patch behavior verified");
