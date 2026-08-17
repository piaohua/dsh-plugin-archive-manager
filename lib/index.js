// dsh-plugin-archive-manager — Host 半区（进程端）
//
// 职责：
//   1. 给 ctx.workspaceRegistry 实例补上官方缺失的 unarchiveSession。
//      底层数据模型本来就为“取消归档”保留了位置（归档只把 session id 加入全局
//      归档集合，工作区记账槽位不动，官方注释写明 "unarchiving restores its
//      position"），只是没有任何 API/UI。这里补的方法与官方 archiveSession 完全
//      对称：幂等、持久化、走同一条 domain/changed 事件链。
//   2. 注册一个 exact HTTP 路由 /api/dsh-archive-manager/unarchive，浏览器半区
//      通过同源 fetch 调用。setState 写入持久化表后，apiproxy 会自动向所有客户端
//      广播 host/archived-sessions-changed，所有标签页无需手动刷新即同步。
//
// 路由安全（本路由不经过 /api 网关的浏览器信任围栏，需要自己做同等防护）：
//   - 仅允许 POST；
//   - 必须携带自定义头 x-dsh-archive-manager: 1 —— 自定义头会触发 CORS 预检，
//     而 webServer 不回应预检，跨站请求被浏览器拦截（防 DNS-rebinding / CSRF）；
//   - Host 必须解析为回环地址（127.0.0.1 / ::1 / localhost）。
//
// 兼容性：依赖 dsh-workspace 注册表实例的内部方法 enqueueOperation/requireState/
// setState（与官方 archiveSession 使用同一组方法），对 0.1.0-rc.x 系列稳定。

const UNARCHIVE_PATH = "/api/dsh-archive-manager/unarchive";
const PLUGIN_HEADER = "x-dsh-archive-manager";
const PLUGIN_HEADER_VALUE = "1";
const MAX_BODY_BYTES = 64 * 1024;

/** 请求体是否来自本机（剥掉端口号后比对回环地址）。 */
function isLoopbackHost(hostHeader) {
  if (typeof hostHeader !== "string" || hostHeader === "") return false;
  const host = hostHeader.split(":")[0].toLowerCase();
  return host === "127.0.0.1" || host === "::1" || host === "localhost";
}

/** 读取并解析 JSON 请求体（限制大小，防止滥用）。 */
function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on("data", (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        reject(new Error("request body too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8");
        resolve(text === "" ? {} : JSON.parse(text));
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

/**
 * 给注册表补 unarchiveSession（仅当不存在；重复安装是 no-op）。
 *
 * ⚠️ 必须补在“原型”上，而不是实例上：cordis 的 Service 实例带有 tracker，
 * `ctx.get("workspaceRegistry")` 返回的是可追踪 Proxy——对代理做属性赋值不会让
 * 该属性通过代理可读（代理无 set 陷阱）。补在原型上，代理的 get 会沿原型链读到。
 * @param {object} registry - ctx.workspaceRegistry 返回的（可能是 Proxy 的）实例。
 * @returns {() => void} 清理函数：卸载插件时删除补上的方法。
 */
function installUnarchiveSession(registry) {
  if (registry === null || registry === undefined) return () => {};
  const proto = Object.getPrototypeOf(registry);
  if (proto === null || proto === Object.prototype) return () => {};
  if (typeof proto.unarchiveSession === "function") return () => {};
  proto.unarchiveSession = function unarchiveSession(sessionId) {
    const enqueueOperation = this.enqueueOperation;
    const requireState = this.requireState;
    const setState = this.setState;
    if (typeof enqueueOperation !== "function" || typeof requireState !== "function" || typeof setState !== "function") {
      return Promise.reject(new Error("workspace registry internals unavailable (dsh version drift?)"));
    }
    return enqueueOperation.call(this, async () => {
      const state = requireState.call(this);
      if (!state.archivedSessionIds.includes(sessionId)) return; // 幂等 no-op
      await setState.call(this, {
        ...state,
        archivedSessionIds: state.archivedSessionIds.filter((id) => id !== sessionId)
      });
    });
  };
  return () => {
    if (proto.unarchiveSession !== undefined) delete proto.unarchiveSession;
  };
}

/**
 * Required services：
 *  - webServer：路由载体；
 *  - workspaceRegistry：必须等它“激活”后再 apply（cordis 的 ctx.get 默认只返回
 *    已激活服务；若不声明依赖，apply 可能先于它运行，导致补丁打不上）。
 */
const inject = ["webServer", "workspaceRegistry"];

/** Host 插件体。 */
function apply(ctx) {
  const webServer = ctx.get("webServer");
  if (webServer === undefined) {
    ctx.logger?.warn?.("[dsh-plugin-archive-manager] webServer unavailable; unarchive route not registered");
    return;
  }

  const registry = ctx.get("workspaceRegistry");
  const restorePatch = installUnarchiveSession(registry);

  const handler = async (req, res) => {
    const respond = (status, body) => {
      const payload = JSON.stringify(body);
      res.writeHead(status, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      });
      res.end(payload);
    };

    if (req.method !== "POST") {
      respond(405, { ok: false, error: "method not allowed" });
      return;
    }
    if (req.headers[PLUGIN_HEADER] !== PLUGIN_HEADER_VALUE) {
      respond(403, { ok: false, error: "forbidden: missing plugin header" });
      return;
    }
    if (!isLoopbackHost(req.headers.host)) {
      respond(403, { ok: false, error: "forbidden: non-loopback host" });
      return;
    }

    let body;
    try {
      body = await readJsonBody(req);
    } catch {
      respond(400, { ok: false, error: "invalid request body" });
      return;
    }

    const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
    if (sessionId === "") {
      respond(400, { ok: false, error: "sessionId is required" });
      return;
    }

    if (registry === undefined || typeof registry.unarchiveSession !== "function") {
      respond(500, { ok: false, error: "unarchive unavailable: workspace registry missing or not patched" });
      return;
    }

    try {
      await registry.unarchiveSession(sessionId);
      respond(200, { ok: true, archivedSessionIds: [...registry.archivedSessionIds] });
    } catch (error) {
      respond(500, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  };

  // 两个 effect：unload 时按逆序执行（先删路由，再还原注册表补丁）。
  // 注意：ctx.effect(execute) 会立即调用 execute，其“返回值”才是卸载时执行的 disposer。
  ctx.effect(() => webServer.register({ kind: "exact", path: UNARCHIVE_PATH, handler }), "dsh-plugin-archive-manager: unarchive route");
  ctx.effect(() => restorePatch, "dsh-plugin-archive-manager: registry patch");
}

export { apply, inject };
