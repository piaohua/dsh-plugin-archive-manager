// dsh-plugin-archive-manager — Host 半区（进程端）
//
// 职责：
//   1. 给 ctx.workspaceRegistry 实例补上官方缺失的 unarchiveSession。
//      底层数据模型本来就为“取消归档”保留了位置（归档只把 session id 加入全局
//      归档集合，工作区记账槽位不动，官方注释写明 "unarchiving restores its
//      position"），只是没有任何 API/UI。这里补的方法与官方 archiveSession 完全
//      对称：幂等、持久化、走同一条 domain/changed 事件链。注意必须补在“原型”
//      上：cordis 的 Service 实例带 tracker，ctx.get 返回可追踪 Proxy，对代理赋值
//      属性不可见。
//   2. 工作区级归档状态：DSH 本身没有“工作区归档”概念。本插件在
//      $DSH_HOME/storages/dsh-plugin-archive-manager.json 维护一份
//      archivedWorkspaceIds（序列化读写，与 workspace.json 同级约定）。
//      工作区归档与其中的会话归档相互独立：归档工作区不改变会话的归档状态。
//   3. HTTP 路由（浏览器半区同源 fetch 调用）：
//      - GET  /api/dsh-archive-manager/state
//             → { ok, archivedWorkspaceIds }
//      - POST /api/dsh-archive-manager/unarchive        { sessionId }
//             → { ok, archivedSessionIds }（会话取消归档，走官方持久化链路，
//               apiproxy 自动广播 host/archived-sessions-changed）
//      - POST /api/dsh-archive-manager/workspace/archive   { workspaceId }
//             → { ok, archivedWorkspaceIds }
//      - POST /api/dsh-archive-manager/workspace/unarchive { workspaceId }
//             → { ok, archivedWorkspaceIds }
//
// 路由安全（本路由不经过 /api 网关的浏览器信任围栏，需要自己做同等防护）：
//   - 仅允许 POST（state 允许 GET）；
//   - 必须携带自定义头 x-dsh-archive-manager: 1 —— 自定义头会触发 CORS 预检，
//     而 webServer 不回应预检，跨站请求被浏览器拦截（防 DNS-rebinding / CSRF）；
//   - Host 必须解析为回环地址（127.0.0.1 / ::1 / localhost）。
//
// 兼容性：依赖 dsh-workspace 注册表实例的内部方法 enqueueOperation/requireState/
// setState（与官方 archiveSession 使用同一组方法），对 0.1.0-rc.x 系列稳定。

import { homedir } from "node:os";
import { join, dirname } from "node:path";
import { existsSync, mkdirSync, readFileSync, writeFileSync, renameSync } from "node:fs";

const STATE_ROUTE = "/api/dsh-archive-manager/state";
const UNARCHIVE_PATH = "/api/dsh-archive-manager/unarchive";
const WORKSPACE_ARCHIVE_PATH = "/api/dsh-archive-manager/workspace/archive";
const WORKSPACE_UNARCHIVE_PATH = "/api/dsh-archive-manager/workspace/unarchive";
const PLUGIN_HEADER = "x-dsh-archive-manager";
const PLUGIN_HEADER_VALUE = "1";
const MAX_BODY_BYTES = 64 * 1024;

/** 业务参数缺失/非法 → 400（区别于 500 服务端错误）。 */
class BadRequestError extends Error {}

/** 解析 DSH_HOME：$DSH_HOME（非空）优先，否则 ~/.dsh（与 dsh-home-paths 优先级一致）。 */
function resolveDshHome() {
  const env = process.env.DSH_HOME;
  if (typeof env === "string" && env.trim() !== "") return env;
  return join(homedir(), ".dsh");
}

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
 * 工作区归档状态存储：$DSH_HOME/storages/dsh-plugin-archive-manager.json。
 * 序列化读写（写 tmp + rename，原子替换），读写操作串行排队。
 */
function createWorkspaceArchiveStore(filePath) {
  let ids = [];
  let loaded = false;
  let tail = Promise.resolve();
  const load = () => {
    if (loaded) return;
    loaded = true;
    try {
      if (existsSync(filePath)) {
        const raw = JSON.parse(readFileSync(filePath, "utf8"));
        if (Array.isArray(raw?.archivedWorkspaceIds)) {
          ids = raw.archivedWorkspaceIds.filter((value) => typeof value === "string");
        }
      }
    } catch {
      // 文件损坏/不可读：按空集合继续，避免插件把 DSH 启动搞挂。
    }
  };
  const persist = () => {
    const dir = dirname(filePath);
    if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    writeFileSync(tmp, JSON.stringify({ archivedWorkspaceIds: ids }, null, 2));
    renameSync(tmp, filePath);
  };
  return {
    get ids() {
      load();
      return [...ids];
    },
    /**
     * 串行执行一个就地修改。注意：fn 接收的是内部数组（非 getter 的拷贝），
     * 直接修改该数组即可，persist 会把它写盘。
     * @param {(list: string[]) => void} fn
     */
    mutate(fn) {
      const op = tail.then(() => {
        load();
        fn(ids);
        persist();
      });
      tail = op.then(() => {}, () => {});
      return op;
    }
  };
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
 * 构造一个 JSON 路由处理器：安全校验（方法/自定义头/回环 Host）+ body 解析 +
 * 统一的 ok/error 响应。
 * @param {object} options
 * @param {string[]} [options.methods] - 允许的方法，默认 ["POST"]。
 * @param {(body: object) => Promise<object> | object} options.handle - 业务处理，
 *   返回的值将展开进 { ok: true, ...result }；抛 BadRequestError → 400，其余 → 500。
 */
function makeRoute({ methods = ["POST"], handle }) {
  return async (req, res) => {
    const respond = (status, body) => {
      const payload = JSON.stringify(body);
      res.writeHead(status, {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store"
      });
      res.end(payload);
    };

    if (!methods.includes(req.method)) {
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

    let body = {};
    if (req.method === "POST") {
      try {
        body = await readJsonBody(req);
      } catch {
        respond(400, { ok: false, error: "invalid request body" });
        return;
      }
    }

    try {
      const result = await handle(body);
      respond(200, { ok: true, ...result });
    } catch (error) {
      const status = error instanceof BadRequestError ? 400 : 500;
      respond(status, { ok: false, error: error instanceof Error ? error.message : String(error) });
    }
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
    ctx.logger?.warn?.("[dsh-plugin-archive-manager] webServer unavailable; routes not registered");
    return;
  }

  const registry = ctx.get("workspaceRegistry");
  const restorePatch = installUnarchiveSession(registry);
  const wsState = createWorkspaceArchiveStore(join(resolveDshHome(), "storages", "dsh-plugin-archive-manager.json"));

  const stateHandler = makeRoute({
    methods: ["GET", "POST"],
    handle: () => ({ archivedWorkspaceIds: wsState.ids })
  });

  const sessionUnarchiveHandler = makeRoute({
    handle: async (body) => {
      const sessionId = typeof body?.sessionId === "string" ? body.sessionId : "";
      if (sessionId === "") throw new BadRequestError("sessionId is required");
      if (registry === undefined || typeof registry.unarchiveSession !== "function") {
        throw new Error("unarchive unavailable: workspace registry missing or not patched");
      }
      await registry.unarchiveSession(sessionId);
      return { archivedSessionIds: [...registry.archivedSessionIds] };
    }
  });

  const workspaceArchiveHandler = makeRoute({
    handle: async (body) => {
      const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : "";
      if (workspaceId === "") throw new BadRequestError("workspaceId is required");
      await wsState.mutate((list) => {
        if (!list.includes(workspaceId)) list.push(workspaceId);
      });
      return { archivedWorkspaceIds: wsState.ids };
    }
  });

  const workspaceUnarchiveHandler = makeRoute({
    handle: async (body) => {
      const workspaceId = typeof body?.workspaceId === "string" ? body.workspaceId : "";
      if (workspaceId === "") throw new BadRequestError("workspaceId is required");
      await wsState.mutate((list) => {
        const index = list.indexOf(workspaceId);
        if (index !== -1) list.splice(index, 1);
      });
      return { archivedWorkspaceIds: wsState.ids };
    }
  });

  // 注意：ctx.effect(execute) 会立即调用 execute，其“返回值”才是卸载时执行的 disposer。
  ctx.effect(() => webServer.register({ kind: "exact", path: STATE_ROUTE, handler: stateHandler }), "dsh-plugin-archive-manager: state route");
  ctx.effect(() => webServer.register({ kind: "exact", path: UNARCHIVE_PATH, handler: sessionUnarchiveHandler }), "dsh-plugin-archive-manager: session unarchive route");
  ctx.effect(() => webServer.register({ kind: "exact", path: WORKSPACE_ARCHIVE_PATH, handler: workspaceArchiveHandler }), "dsh-plugin-archive-manager: workspace archive route");
  ctx.effect(() => webServer.register({ kind: "exact", path: WORKSPACE_UNARCHIVE_PATH, handler: workspaceUnarchiveHandler }), "dsh-plugin-archive-manager: workspace unarchive route");
  ctx.effect(() => restorePatch, "dsh-plugin-archive-manager: registry patch");
}

export { apply, inject };
