// dsh-plugin-archive-manager — Host 半区功能测试（不依赖真实 DSH 进程）。
//
// 用内存桩模拟 cordis ctx / workspaceRegistry / webServer，执行 lib/index.js 的
// apply()，验证：
//   - 注册表补丁：unarchiveSession 幂等、走 setState 持久化、触发 domain/changed
//   - 路由：仅 POST；缺自定义头/非回环 Host 被拒；body 校验；成功/幂等路径
//   - 卸载清理：路由注销、注册表补丁删除
//
// 运行：node scripts/host-test.mjs

import { apply } from "../lib/index.js";

// ---- 最小内存注册表（模拟 dsh-workspace 的公开/内部形状） ----
function createFakeRegistry(initialArchived = []) {
  const calls = { setState: 0, domainChanged: 0 };
  const listeners = new Set();
  function emitDomainChanged(change) {
    calls.domainChanged += 1;
    for (const fn of listeners) fn({ domain: "workspace", ...change });
  }
  const proto = {
    get archivedSessionIds() {
      return this.state.archivedSessionIds;
    },
    // 官方内部方法（unarchiveSession 依赖它们）
    requireState() {
      return this.state;
    },
    setState(next) {
      calls.setState += 1;
      this.state = next;
      // 官方持久化表的 set 会发布 domain/changed（apiproxy 监听）
      emitDomainChanged({ table: "", value: next });
      return Promise.resolve();
    },
    enqueueOperation(operation) {
      const result = this.tail.then(() => operation());
      this.tail = result.then(() => {}, () => {});
      return result;
    }
  };
  const registry = Object.create(proto);
  registry.state = { archivedSessionIds: [...initialArchived] };
  registry.tail = Promise.resolve();
  registry.calls = calls;
  registry.__onDomainChanged = (fn) => {
    listeners.add(fn);
    return () => listeners.delete(fn);
  };
  return registry;
}

// ---- cordis 式可追踪 Proxy：只有 get 陷阱（没有 set 陷阱），
//      模拟 ctx.get() 对 Service 实例返回的代理 —— 对代理赋值属性不可见 ----
function traceableProxyOf(target) {
  return new Proxy(target, {
    get: (t, p, r) => Reflect.get(t, p, r)
  });
}

// ---- 最小 webServer / ctx 桩 ----
// workspaceRegistry 经 ctx.get 以“可追踪 Proxy”返回（模拟真实 cordis 行为：
// 对代理赋值属性不可见 —— 这正是插件补丁必须打在原型上的原因）。
function createFakeCtx(registry) {
  const routes = new Map(); // path -> handler
  const disposers = [];
  const registryProxy = traceableProxyOf(registry);
  const ctx = {
    get(name) {
      if (name === "webServer") return webServer;
      if (name === "workspaceRegistry") return registryProxy;
      return undefined;
    },
    logger: { warn: () => {} },
    effect(fn) {
      const disposer = fn();
      if (typeof disposer === "function") disposers.push(disposer);
      return () => {};
    },
    __dispose() {
      for (const d of [...disposers].reverse()) d();
    }
  };
  const webServer = {
    register(route) {
      routes.set(route.path, route.handler);
      return () => routes.delete(route.path);
    }
  };
  ctx.__routes = routes;
  return ctx;
}

// ---- 请求/响应桩 ----
function makeRequest({ method = "POST", url = "/api/dsh-archive-manager/unarchive", headers = {}, body = null } = {}) {
  const req = {
    method,
    url,
    headers,
    on(event, fn) {
      if (event === "data") {
        if (body !== null) fn(Buffer.from(body, "utf8"));
        return req;
      }
      if (event === "end") {
        queueMicrotask(fn);
        return req;
      }
      if (event === "error") return req;
      return req;
    },
    destroy() {}
  };
  return req;
}

function makeResponse() {
  let status = 0;
  let headers = null;
  let payload = "";
  return {
    writeHead(code, h) { status = code; headers = h; },
    end(text) { payload = text; },
    get status() { return status; },
    get payload() { return payload; }
  };
}

function parsePayload(res) {
  return res.payload === "" ? null : JSON.parse(res.payload);
}

// ---- 断言 ----
let passed = 0;
let failed = 0;
function assert(condition, label) {
  if (condition) { passed += 1; console.log(`  ok: ${label}`); }
  else { failed += 1; console.error(`  FAIL: ${label}`); }
}

const registry = createFakeRegistry(["archived-a", "archived-b", "archived-c"]);
const registryProxy = traceableProxyOf(registry);
const ctx = createFakeCtx(registry);

apply(ctx);

const routePath = "/api/dsh-archive-manager/unarchive";
assert(ctx.__routes.has(routePath), `route registered at ${routePath}`);
assert(typeof registry.unarchiveSession === "function", "registry.unarchiveSession patched (via prototype)");
assert(typeof registryProxy.unarchiveSession === "function", "unarchiveSession visible through the traceable proxy");
assert(registryProxy.unarchiveSession.length === 1, "unarchiveSession takes one argument");

const handler = ctx.__routes.get(routePath);
const baseHeaders = { "x-dsh-archive-manager": "1", host: "127.0.0.1:3080" };

// 1) 方法校验
{
  const res = makeResponse();
  handler(makeRequest({ method: "GET", headers: baseHeaders }), res);
  assert(res.status === 405, "GET rejected with 405");
}
// 2) 缺自定义头
{
  const res = makeResponse();
  handler(makeRequest({ headers: { host: "127.0.0.1:3080" } }), res);
  assert(res.status === 403, "missing plugin header rejected with 403");
}
// 3) 非回环 Host
{
  const res = makeResponse();
  handler(makeRequest({ headers: { ...baseHeaders, host: "evil.example.com" } }), res);
  assert(res.status === 403, "non-loopback host rejected with 403");
}
// 4) 无 sessionId
await new Promise((resolve) => {
  const res = makeResponse();
  const p = handler(makeRequest({ headers: baseHeaders, body: "{}" }), res);
  (p instanceof Promise ? p : Promise.resolve()).then(() => {
    assert(res.status === 400, "missing sessionId rejected with 400");
    resolve();
  });
});
// 5) 坏 JSON
await new Promise((resolve) => {
  const res = makeResponse();
  const p = handler(makeRequest({ headers: baseHeaders, body: "{oops" }), res);
  (p instanceof Promise ? p : Promise.resolve()).then(() => {
    assert(res.status === 400, "malformed body rejected with 400");
    resolve();
  });
});
// 6) 成功取消归档（异步）
await new Promise((resolve) => {
  const res = makeResponse();
  const p = handler(makeRequest({ headers: baseHeaders, body: JSON.stringify({ sessionId: "archived-b" }) }), res);
  (p instanceof Promise ? p : Promise.resolve()).then(() => {
    assert(res.status === 200, "unarchive returns 200");
    const body = parsePayload(res);
    assert(body.ok === true, "response ok: true");
    assert(
      Array.isArray(body.archivedSessionIds) &&
      body.archivedSessionIds.length === 2 &&
      !body.archivedSessionIds.includes("archived-b"),
      "archived-b removed from the archive set"
    );
    assert(registry.archivedSessionIds.length === 2, "registry state updated");
    assert(registry.calls.setState === 1 && registry.calls.domainChanged === 1, "setState + domain/changed emitted once");
    resolve();
  });
});
// 7) 幂等：取消归档一个不在集合里的 id → no-op 成功
await new Promise((resolve) => {
  const res = makeResponse();
  const p = handler(makeRequest({ headers: baseHeaders, body: JSON.stringify({ sessionId: "not-archived" }) }), res);
  (p instanceof Promise ? p : Promise.resolve()).then(() => {
    assert(res.status === 200, "idempotent unarchive returns 200");
    assert(registry.calls.setState === 1, "idempotent unarchive performs no write");
    resolve();
  });
});
// 8) 清理：卸载后路由注销、补丁删除
{
  ctx.__dispose();
  assert(!ctx.__routes.has(routePath), "route unregistered on dispose");
  assert(registry.unarchiveSession === undefined, "registry patch removed on dispose");
}

console.log(`\n[host-test] ${passed} passed, ${failed} failed`);
if (failed > 0) process.exit(1);
