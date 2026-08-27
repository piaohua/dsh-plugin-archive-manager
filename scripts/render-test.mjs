// dsh-plugin-archive-manager — 客户端渲染测试（react-dom/server）。
//
// 用 npx 检出里的真实 React 渲染我们的遮蔽组件（lib/client.js 的
// WorkspaceBrowserReplacement），覆盖“工作区已归档”与“取消归档后”两种状态。
// 任何渲染崩溃都会在这里抛出（React 渲染错误），用于复现/定位浏览器端的
// “取消归档后界面回退到官方浏览器”问题。
//
// 运行：node scripts/render-test.mjs

import { readFileSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const NPM_ROOT = "/Users/piao/.npm/_npx/1e7f6d9597241db0/node_modules";
const React = require(`${NPM_ROOT}/react/index.js`);
const { renderToString } = require(`${NPM_ROOT}/react-dom/server.js`);
const jsxRuntime = require(`${NPM_ROOT}/react/jsx-runtime.js`);

// ---- 执行 bundle factory，捕获导出 ----
const bundle = readFileSync(new URL("../lib/client.js", import.meta.url), "utf8");
// 测试专用：给 bundle 追加组件导出（不改生产 bundle）。
const testBundle = bundle.replace(
  "exports.apply = apply;",
  "exports.apply = apply;\n    exports.WorkspaceBrowserReplacement = WorkspaceBrowserReplacement;"
);
let captured = null;
globalThis.window = {
  __ModuleLoader__: {
    load: ({ id, factory }) => { captured = factory; }
  }
};
globalThis.document = {
  querySelector: () => null,
  createElement: () => ({ dataset: {} }),
  head: { appendChild: () => {} }
};
new Function(testBundle)();
if (captured === null) {
  console.error("[render-test] factory not registered");
  process.exit(1);
}

const fakeRequire = (spec) => {
  if (spec === "react") return React;
  if (spec === "react/jsx-runtime") return jsxRuntime;
  if (spec === "@deepseek-ai/dsh-client-ui-primitives") {
    // 组件桩：渲染为 null，但保持 props 透传调用（我们的逻辑在桩之外运行）
    return new Proxy({}, {
      get: (_t, prop) => {
        if (typeof prop === "string" && /^Icon/.test(prop)) return () => null;
        return (props) => null;
      }
    });
  }
  if (spec === "@deepseek-ai/dsh-client-runtime/client") {
    return {
      defineStore: () => ({}),
      indexSubagentDescendants: () => new Map()
    };
  }
  throw new Error(`render-test: unexpected require("${spec}")`);
};

const exports_ = captured(fakeRequire);
const Comp = exports_.WorkspaceBrowserReplacement;
if (typeof Comp !== "function") {
  console.error("[render-test] WorkspaceBrowserReplacement not exported (test build)");
  process.exit(1);
}

// ---- 快照构造 ----
function makeSnapshot({ archivedWsIds = [], storeOverrides = {} } = {}) {
  const sessions = [
    { id: "s1", displayTitle: "session one", blank: false, running: false, completed: false, updatedAt: Date.now() - 1000 },
    { id: "s2", displayTitle: "session two", blank: false, running: false, completed: false, updatedAt: Date.now() - 2000 },
    { id: "s3", displayTitle: "session three", blank: false, running: false, completed: true, updatedAt: Date.now() - 3000 }
  ];
  const workspaces = [
    { workspaceId: "ws-archived", path: "/tmp/a", title: "archived-ws", sessionIds: ["s1", "s2"], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() },
    { workspaceId: "ws-normal", path: "/tmp/b", title: "normal-ws", sessionIds: ["s3"], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() }
  ];
  const storeState = {
    groupBy: "workspace",
    orderBy: "updated",
    groupExpansion: {},
    sessionOrderByAccount: {},
    sessionUpdatedAtByAccount: {},
    showArchived: true,
    showUnarchived: true,
    archivedWorkspaceIds: archivedWsIds,
    ...storeOverrides
  };
  const actions = {
    setArchivedWorkspaceIds: (ids) => { storeState.archivedWorkspaceIds = ids; },
    setGroupBy: () => {}, setOrderBy: () => {}, setGroupExpanded: () => {},
    retainAccountKeys: () => {}, syncSessionOrderAccount: () => {}, setSessionOrder: () => {}
  };
  const list = {
    ids: sessions.map((s) => s.id),
    byId: Object.fromEntries(sessions.map((s) => [s.id, s])),
    current: undefined,
    phase: "ready"
  };
  const wsState = {
    items: workspaces,
    phase: "ready",
    archivedSessionIds: []
  };
  const props = {
    wide: true,
    expandSidebar: () => {},
    useSessions: (sel) => sel(list),
    useWorkspaces: (sel) => sel(wsState),
    useStore: (sel) => sel(storeState),
    actions,
    startSession: () => {}, open: () => {}, renameSession: () => Promise.resolve(),
    forkSession: () => {}, renameWorkspace: () => Promise.resolve(),
    deleteWorkspace: () => Promise.resolve(), insertWorkspaceBefore: () => Promise.resolve(),
    archiveSession: () => Promise.resolve(), unarchiveSession: () => Promise.resolve(),
    insertSessionBefore: () => Promise.resolve(), createWorkspace: () => Promise.resolve({ workspaceId: "x" }),
    pickDirectory: () => Promise.resolve(null), searchSessions: () => Promise.resolve({ items: [], hasMore: false }),
    searchResultLimit: 50,
    fetchWorkspaceArchiveState: () => Promise.resolve([]),
    archiveWorkspace: () => Promise.resolve([]), unarchiveWorkspace: () => Promise.resolve([]),
    t: (key, params) => params && params.n !== undefined ? `${key}:${params.n}` : key
  };
  return props;
}

let failed = 0;
function tryRender(label, props) {
  try {
    const html = renderToString(React.createElement(Comp, props));
    console.log(`  ok: ${label} (rendered ${html.length} chars)`);
  } catch (error) {
    failed += 1;
    console.error(`  FAIL: ${label}`);
    console.error("  " + (error && error.stack ? error.stack.split("\n").slice(0, 8).join("\n  ") : String(error)));
  }
}

// 场景 1：工作区已归档（勾选已归档显示暗色分组）
tryRender("workspace archived (showArchived)", makeSnapshot({ archivedWsIds: ["ws-archived"] }));
// 场景 2：取消归档后（集合为空，全部工作区正常显示）
tryRender("workspace unarchived", makeSnapshot({ archivedWsIds: [] }));
// 场景 3（回归）：坏数据（对象而非数组）不得让浏览区崩溃——对应本次修复的 bug
tryRender("bad archivedWorkspaceIds ({}) does not crash", makeSnapshot({
  storeOverrides: { archivedWorkspaceIds: { ok: true, archivedWorkspaceIds: [] } }
}));

console.log(`\n[render-test] ${failed === 0 ? "ok" : failed + " failed"}`);
if (failed > 0) process.exit(1);
