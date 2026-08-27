// dsh-plugin-archive-manager — Client 半区（浏览器端 bundle）
//
// 功能（遮蔽并复刻官方工作区浏览区，在此之上叠加归档管理）：
//   1. 遮蔽 sidebar.workspaces 槽位（priority -1，官方为 0，最低优先级渲染者胜出）
//   2. 视图选项菜单新增“筛选条件”组：已归档 / 未归档 两个可同时勾选的项
//   3. 已归档会话按原工作区位置显示，标题暗化
//   4. 已归档会话的行菜单“归档会话”变为“取消归档”（专属图标），点击后恢复会话
//   5. “添加工作区”改用 Host 原生目录选择（pickDirectory）+ 路径输入回退
//
// 打包格式：window.__ModuleLoader__.load({ id, factory })，factory 内 require()
// 静态模块（react / primitives / runtime client），导出 { apply, inject }。
// 样式：复刻官方 Rows/WorkspaceBrowser/WorkspacePicker 的 CSS（独立注入），
// 外加本插件私有暗色规则（src/extra.css）。

window.__ModuleLoader__.load({
  id: "dsh-plugin-archive-manager",
  factory: (require) => {
    var module = { exports: {} };
    var exports = module.exports;
    Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });

    const { Fragment, jsx, jsxs } = require("react/jsx-runtime");
    const React = require("react");
    const P = require("@deepseek-ai/dsh-client-ui-primitives");
    const runtime = require("@deepseek-ai/dsh-client-runtime/client");

    // ── CSS（build 阶段注入）──────────────────────────────────────────────
    const ROWS_CSS = ".YDXeBa_projectRow,.YDXeBa_sessionRow{cursor:pointer;user-select:none;color:var(--dsw-alias-label-primary);border-radius:8px;align-items:center;gap:6px;padding:0 8px;display:flex}.YDXeBa_projectRow:hover,.YDXeBa_sessionRow:hover,.YDXeBa_sessionRow.YDXeBa_selected{background:var(--dsw-alias-interactive-bg-hover)}.YDXeBa_searchResultRow{box-sizing:border-box;cursor:pointer;text-align:left;width:100%;min-height:48px;color:var(--dsw-alias-label-primary);background:0 0;border:none;border-radius:8px;flex-direction:column;align-items:stretch;padding:4px 8px;display:flex}.YDXeBa_searchResultRow:hover,.YDXeBa_searchResultRow.YDXeBa_selected{background:var(--dsw-alias-interactive-bg-hover)}.YDXeBa_searchResultHeading{align-items:center;min-width:0;display:flex}.YDXeBa_searchResultTitle{text-overflow:ellipsis;white-space:nowrap;min-width:0;margin-left:4px;font-size:14px;line-height:20px;overflow:hidden}.YDXeBa_searchResultMeta{align-items:center;gap:6px;min-width:0;margin-left:20px;display:flex}.YDXeBa_searchResultWorkspace,.YDXeBa_searchResultSnippet{text-overflow:ellipsis;white-space:nowrap;font-size:12px;line-height:17px;overflow:hidden}.YDXeBa_searchResultWorkspace{max-width:40%;color:var(--dsw-alias-label-tertiary);flex:none}.YDXeBa_searchResultSnippet{min-width:0;color:var(--dsw-alias-label-secondary);flex:1}.YDXeBa_projectRow{box-sizing:border-box;align-items:center;height:34px}.YDXeBa_projectRow .YDXeBa_rowActions{height:20px}.YDXeBa_sessionRow{height:32px;animation:YDXeBa_row-in .15s var(--ds-ease-in-out);gap:0}.YDXeBa_sessionRow .YDXeBa_title{margin:0 6px 0 4px}.YDXeBa_flatSessionRowWithoutStatus .YDXeBa_title{margin-left:0}@keyframes YDXeBa_row-in{0%{opacity:0}}.YDXeBa_slot{width:16px;height:20px;color:var(--dsw-alias-label-tertiary);flex:none;justify-content:center;align-items:center;display:inline-flex}.YDXeBa_visuallyHidden{clip:rect(0 0 0 0);white-space:nowrap;width:1px;height:1px;position:absolute;overflow:hidden}.YDXeBa_folderActive{color:var(--dsw-alias-state-business-primary)}.YDXeBa_projectRow .YDXeBa_chevron{display:none}.YDXeBa_projectRow:hover .YDXeBa_chevron{display:inline-flex}.YDXeBa_projectRow:hover .YDXeBa_folder{display:none}.YDXeBa_arrow{transition:transform .15s var(--ds-ease-in-out)}.YDXeBa_arrowOpen{transform:rotate(90deg)}.YDXeBa_projectText{flex-direction:column;flex:1;gap:2px;min-width:0;display:flex}.YDXeBa_title{text-overflow:ellipsis;white-space:nowrap;min-width:0;font-size:14px;line-height:20px;overflow:hidden}.YDXeBa_renameInput{border:1px solid var(--dsw-alias-border-l2);background:var(--dsw-alias-button-elevated-fill);min-width:0;color:inherit;border-radius:4px;outline:none;padding:0 2px;font-size:14px;line-height:20px}.YDXeBa_sessionRow .YDXeBa_title{flex:1}.YDXeBa_meta{text-overflow:ellipsis;white-space:nowrap;color:var(--dsw-alias-label-tertiary);font-size:12px;line-height:20px;overflow:hidden}.YDXeBa_time{color:var(--dsw-alias-label-tertiary);flex:none;font-size:12px;line-height:20px}.YDXeBa_dot{flex:none}.YDXeBa_rowActions{flex:none;align-items:center;gap:12px;display:none}.YDXeBa_projectRow:hover .YDXeBa_rowActions,.YDXeBa_sessionRow:hover .YDXeBa_rowActions,.YDXeBa_projectRow.YDXeBa_menuOpen .YDXeBa_rowActions,.YDXeBa_sessionRow.YDXeBa_menuOpen .YDXeBa_rowActions{display:inline-flex}.YDXeBa_sessionRow:hover .YDXeBa_time,.YDXeBa_sessionRow.YDXeBa_menuOpen .YDXeBa_time{display:none}.YDXeBa_projectRow.YDXeBa_menuOpen,.YDXeBa_sessionRow.YDXeBa_menuOpen{background:var(--dsw-alias-interactive-bg-hover)}.YDXeBa_sessionRow.YDXeBa_dropBefore,.YDXeBa_sessionRow.YDXeBa_dropAfter{position:relative}.YDXeBa_sessionRow.YDXeBa_dropBefore:before,.YDXeBa_sessionRow.YDXeBa_dropAfter:after{content:\\";
const BROWSER_CSS = ".qDHVXG_root{--dsh-session-list-edge-inset:var(--dsh-sidebar-inline-padding);--dsh-session-list-scrollbar-width:8px;--dsh-session-list-scrollbar-offset:2px;box-sizing:border-box;min-height:0;padding-right:var(--dsh-session-list-edge-inset);flex-direction:column;flex:1;display:flex}.qDHVXG_root.qDHVXG_rail{padding-right:0}.qDHVXG_iconButton{cursor:pointer;width:28px;height:28px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.qDHVXG_iconButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.qDHVXG_sectionHeader{box-sizing:border-box;height:36px;color:var(--dsw-alias-label-tertiary);border-radius:12px;flex:none;justify-content:flex-end;align-items:center;gap:4px;margin-bottom:4px;padding-left:4px;display:flex;overflow:hidden}.qDHVXG_root:not(.qDHVXG_rail) .qDHVXG_sectionHeader{margin-top:2px;margin-right:-4px}.qDHVXG_sectionLabel{white-space:nowrap;opacity:1;visibility:visible;min-width:0;max-width:45%;transition:max-width .18s var(--ds-ease-in-out), margin-right .18s var(--ds-ease-in-out), opacity .12s var(--ds-ease-in-out), transform .18s var(--ds-ease-in-out), visibility 0s linear;flex:none;line-height:20px;overflow:hidden}.qDHVXG_sectionLabelHidden{opacity:0;visibility:hidden;max-width:0;margin-right:-4px;transition-delay:0s,0s,0s,0s,.18s;transform:translate(-4px)}.qDHVXG_searchSlot{box-sizing:border-box;min-width:0;max-width:28px;transition:max-width .18s var(--ds-ease-in-out), padding-left .18s var(--ds-ease-in-out);flex:1;align-items:center;margin-left:auto;padding-left:0;display:flex}.qDHVXG_searchSlotExpanded{max-width:100%;padding-left:0}.qDHVXG_headerActions{opacity:1;visibility:visible;max-width:60px;transition:max-width .18s var(--ds-ease-in-out), opacity .12s var(--ds-ease-in-out), transform .18s var(--ds-ease-in-out), visibility 0s linear;flex:none;align-items:center;gap:4px;display:flex;overflow:hidden}.qDHVXG_headerActionsHidden{opacity:0;visibility:hidden;pointer-events:none;max-width:0;transition-delay:0s,0s,0s,.18s;transform:translate(4px)}.qDHVXG_search{box-sizing:border-box;cursor:text;width:100%;height:28px;color:var(--dsw-alias-label-secondary);transition:width .18s var(--ds-ease-in-out), padding .18s var(--ds-ease-in-out), border-color .18s var(--ds-ease-in-out), background-color .18s var(--ds-ease-in-out);background:0 0;border:none;border-radius:50%;flex:none;align-items:center;gap:0;margin:0;padding:0;display:flex;overflow:hidden}.qDHVXG_searchExpanded{border:1px solid var(--dsw-alias-border-l2);width:calc(100% + 4px);height:30px;color:var(--dsw-alias-label-caption);background:0 0;border-radius:10px;margin-inline:-2px;padding:0 4px 0 0}.qDHVXG_searchButton{cursor:pointer;width:28px;height:28px;color:inherit;background:0 0;border:none;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.qDHVXG_searchExpanded .qDHVXG_searchButton{width:28px;height:30px}.qDHVXG_searchButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.qDHVXG_searchExpanded .qDHVXG_searchButton:hover{background:0 0}.qDHVXG_searchInput{opacity:0;pointer-events:none;width:0;min-width:0;color:var(--dsw-alias-label-primary);transition:opacity .12s var(--ds-ease-in-out);background:0 0;border:none;outline:none;flex:1;font-size:13px;line-height:18px}.qDHVXG_searchExpanded .qDHVXG_searchInput{opacity:1;pointer-events:auto;margin-left:-2px}.qDHVXG_searchInput::placeholder{color:var(--dsw-alias-label-tertiary)}.qDHVXG_clearButton{cursor:pointer;width:24px;height:24px;color:var(--dsw-alias-label-secondary);background:0 0;border:none;border-radius:50%;flex:none;justify-content:center;align-items:center;padding:0;display:inline-flex}.qDHVXG_clearButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.qDHVXG_rail .qDHVXG_sectionHeader{justify-content:flex-start;gap:0;margin-bottom:12px;padding-left:0}.qDHVXG_rail .qDHVXG_headerActions{max-width:none}.qDHVXG_rail .qDHVXG_iconButton{width:36px;height:36px;color:var(--dsw-alias-label-primary)}.qDHVXG_rail .qDHVXG_search{background:0 0;border-color:#0000;gap:0;width:36px;height:36px;margin:0 0 12px;padding:0}.qDHVXG_rail .qDHVXG_searchButton{width:36px;height:36px;color:var(--dsw-alias-label-primary)}.qDHVXG_rail .qDHVXG_searchButton:hover{background:var(--dsw-alias-interactive-bg-hover)}.qDHVXG_listArea{min-height:0;margin-left:-4px;margin-right:calc(-1 * var(--dsh-session-list-edge-inset));flex-direction:column;flex:1;padding-left:4px;display:flex;overflow:visible}.qDHVXG_rail .qDHVXG_listArea{margin-left:0;margin-right:0;padding-left:0}.qDHVXG_treeBody{flex-direction:column;flex:1;min-height:0;display:flex;position:relative}.qDHVXG_fade{left:0;right:var(--dsh-session-list-edge-inset);background:linear-gradient(to bottom, transparent, var(--dsw-specific-sidebar-fill));pointer-events:none;height:24px;position:absolute;bottom:0}.qDHVXG_wide{animation:qDHVXG_wide-in .2s var(--ds-ease-in-out)}@keyframes qDHVXG_wide-in{0%{opacity:0}}.qDHVXG_list{min-height:0;margin-left:-4px;margin-right:var(--dsh-session-list-scrollbar-offset);padding-left:4px;padding-right:calc(var(--dsh-session-list-edge-inset) - var(--dsh-session-list-scrollbar-width) - var(--dsh-session-list-scrollbar-offset));scrollbar-gutter:stable;flex:1;padding-bottom:16px;overflow-y:auto}.qDHVXG_flatList>*+*,.qDHVXG_searchTree>[role=treeitem]+[role=treeitem],.qDHVXG_groupSection>*+*{margin-top:2px}.qDHVXG_searchStatus,.qDHVXG_searchWarning{color:var(--dsw-alias-label-tertiary);padding:10px 12px;font-size:12px;line-height:18px}.qDHVXG_searchWarning{color:var(--dsw-alias-label-secondary)}.qDHVXG_groupSection{position:relative}.qDHVXG_groupSection+.qDHVXG_groupSection{margin-top:4px}.qDHVXG_listTopDropIndicator,.qDHVXG_workspaceDropBefore:before,.qDHVXG_workspaceDropAfter:after{content:\\";
const PICKER_CSS = "._G5b-a_modalAction{min-width:72px}._G5b-a_modalError,._G5b-a_menuStatus{margin-top:8px;font-size:12px;line-height:18px}._G5b-a_modalError{color:var(--dsw-alias-state-error-primary)}._G5b-a_menuStatus{color:var(--dsw-alias-label-secondary)}";
const EXTRA_CSS = "/* dsh-plugin-archive-manager 私有样式（叠加在复刻的官方样式之上）。\n   官方样式用其内嵌的 hash 类名，见 rows.css / browser.css / picker.css；\n   这里只放本插件新增的视觉规则。 */\n\n/* 已归档会话的标题：比未归档更暗。 */\n.dsham-archivedTitle {\n  opacity: 0.55;\n}\n\n/* 已归档搜索结果标题同样暗化。 */\n.dsham-archivedResultTitle {\n  opacity: 0.55;\n}\n\n/* 已归档工作区的整行置灰。 */\n.dsham-archivedProjectRow {\n  opacity: 0.55;\n}\n";
for (const [tagId, css] of [
  ["@dsh-plugin-archive-manager/rows.css", ROWS_CSS],
  ["@dsh-plugin-archive-manager/browser.css", BROWSER_CSS],
  ["@dsh-plugin-archive-manager/picker.css", PICKER_CSS],
  ["@dsh-plugin-archive-manager/extra.css", EXTRA_CSS]
]) {
  if (typeof document !== "undefined" && document.querySelector("style[data-plugin-css=" + JSON.stringify(tagId) + "]") === null) {
    const tag = document.createElement("style");
    tag.dataset.plugin = "dsh-plugin-archive-manager";
    tag.dataset.pluginCss = tagId;
    tag.textContent = css;
    document.head.appendChild(tag);
  }
}


    // ── 类名表（与注入的 CSS 一致；复刻官方 hash 类名，保证像素级一致）──
    const RowsCss = {
      hoverTitle: "YDXeBa_hoverTitle",
      title: "YDXeBa_title",
      hoverContent: "YDXeBa_hoverContent",
      dropAfter: "YDXeBa_dropAfter",
      renameInput: "YDXeBa_renameInput",
      dot: "YDXeBa_dot",
      hoverTime: "YDXeBa_hoverTime",
      iconButton: "YDXeBa_iconButton",
      flatSessionRowWithoutStatus: "YDXeBa_flatSessionRowWithoutStatus",
      "row-in": "YDXeBa_row-in",
      folder: "YDXeBa_folder",
      menuOpen: "YDXeBa_menuOpen",
      selected: "YDXeBa_selected",
      searchResultHeading: "YDXeBa_searchResultHeading",
      searchResultWorkspace: "YDXeBa_searchResultWorkspace",
      visuallyHidden: "YDXeBa_visuallyHidden",
      projectRow: "YDXeBa_projectRow",
      hoverStatus: "YDXeBa_hoverStatus",
      arrowOpen: "YDXeBa_arrowOpen",
      rowActions: "YDXeBa_rowActions",
      chevron: "YDXeBa_chevron",
      arrow: "YDXeBa_arrow",
      searchResultTitle: "YDXeBa_searchResultTitle",
      searchResultMeta: "YDXeBa_searchResultMeta",
      slot: "YDXeBa_slot",
      folderActive: "YDXeBa_folderActive",
      time: "YDXeBa_time",
      sessionRow: "YDXeBa_sessionRow",
      meta: "YDXeBa_meta",
      dropBefore: "YDXeBa_dropBefore",
      searchResultSnippet: "YDXeBa_searchResultSnippet",
      projectText: "YDXeBa_projectText",
      hoverPath: "YDXeBa_hoverPath",
      searchResultRow: "YDXeBa_searchResultRow"
    };
    const BrowserCss = {
      "wide-in": "qDHVXG_wide-in",
      searchWarning: "qDHVXG_searchWarning",
      empty: "qDHVXG_empty",
      deleteStatus: "qDHVXG_deleteStatus",
      search: "qDHVXG_search",
      fade: "qDHVXG_fade",
      workspaceDropAfter: "qDHVXG_workspaceDropAfter",
      searchSlot: "qDHVXG_searchSlot",
      rail: "qDHVXG_rail",
      searchSlotExpanded: "qDHVXG_searchSlotExpanded",
      searchButton: "qDHVXG_searchButton",
      workspaceDropBefore: "qDHVXG_workspaceDropBefore",
      deleteAction: "qDHVXG_deleteAction",
      root: "qDHVXG_root",
      clearButton: "qDHVXG_clearButton",
      listTopDropIndicator: "qDHVXG_listTopDropIndicator",
      listTopDropActive: "qDHVXG_listTopDropActive",
      headerActions: "qDHVXG_headerActions",
      searchStatus: "qDHVXG_searchStatus",
      sectionLabelHidden: "qDHVXG_sectionLabelHidden",
      searchInput: "qDHVXG_searchInput",
      listArea: "qDHVXG_listArea",
      searchExpanded: "qDHVXG_searchExpanded",
      list: "qDHVXG_list",
      iconButton: "qDHVXG_iconButton",
      sectionLabel: "qDHVXG_sectionLabel",
      groupSection: "qDHVXG_groupSection",
      renameInput: "qDHVXG_renameInput",
      sessionOverflowButton: "qDHVXG_sessionOverflowButton",
      treeBody: "qDHVXG_treeBody",
      wide: "qDHVXG_wide",
      flatList: "qDHVXG_flatList",
      searchTree: "qDHVXG_searchTree",
      sectionHeader: "qDHVXG_sectionHeader",
      headerActionsHidden: "qDHVXG_headerActionsHidden",
      renameError: "qDHVXG_renameError"
    };
    const PickerCss = {
      modalAction: "_G5b-a_modalAction",
      menuStatus: "_G5b-a_menuStatus",
      modalError: "_G5b-a_modalError"
    };

    // ── 常量 ─────────────────────────────────────────────────────────────
    const NS = "workspace-archive-manager";
    const STATE_URL = "/api/dsh-archive-manager/state";
    const UNARCHIVE_URL = "/api/dsh-archive-manager/unarchive";
    const WORKSPACE_ARCHIVE_URL = "/api/dsh-archive-manager/workspace/archive";
    const WORKSPACE_UNARCHIVE_URL = "/api/dsh-archive-manager/workspace/unarchive";
    const FLAT_SESSION_ORDER_KEY = "__flat_session_order__";
    const UNGROUPED_LABEL = "Ungrouped";
    const EXPAND_SLIDE_MS = 300;
    const SEARCH_DEBOUNCE_MS = 250;
    const SEARCH_QUERY_MAX_CODE_UNITS = 500;
    const COLLAPSED_SESSION_LIMIT = 5;

    // ── 工具 ─────────────────────────────────────────────────────────────
    function clsx() {
      const parts = [];
      for (let i = 0; i < arguments.length; i++) {
        const arg = arguments[i];
        if (!arg) continue;
        if (typeof arg === "string") parts.push(arg);
        else if (Array.isArray(arg)) {
          for (const item of arg) if (item) parts.push(item);
        } else if (typeof arg === "object") {
          for (const key in arg) if (arg[key]) parts.push(key);
        }
      }
      return parts.join(" ");
    }

    /** 官方同款：控制输入与 RPC 载荷保持在 session.search 契约内。 */
    function sanitizeSearchQuery(value) {
      const withoutNul = value.replaceAll("\0", "");
      if (withoutNul.length <= SEARCH_QUERY_MAX_CODE_UNITS) return withoutNul;
      let end = SEARCH_QUERY_MAX_CODE_UNITS;
      const last = withoutNul.charCodeAt(end - 1);
      const next = withoutNul.charCodeAt(end);
      if (last >= 55296 && last <= 56319 && next >= 56320 && next <= 57343) end--;
      return withoutNul.slice(0, end);
    }

    function toggled(list, key) {
      return list.includes(key) ? list.filter((k) => k !== key) : [...list, key];
    }

    function useNativeDragAcceptance(active) {
      React.useEffect(() => {
        if (!active) return;
        const acceptDrag = (event) => {
          event.preventDefault();
          if (event.dataTransfer !== null) event.dataTransfer.dropEffect = "move";
        };
        const acceptDrop = (event) => {
          event.preventDefault();
        };
        document.addEventListener("dragover", acceptDrag);
        document.addEventListener("drop", acceptDrop);
        return () => {
          document.removeEventListener("dragover", acceptDrag);
          document.removeEventListener("drop", acceptDrop);
        };
      }, [active]);
    }

    /** 用存储的视图顺序与工作区当前记账对齐。 */
    function reconciledSessionOrder(sessionIds, stored) {
      if (stored === undefined) return [...sessionIds];
      const byId = new Map(sessionIds.map((id) => [id, id]));
      const ordered = [];
      const included = new Set();
      for (const key of stored) {
        const id = byId.get(key);
        if (id === undefined || included.has(key)) continue;
        ordered.push(id);
        included.add(key);
      }
      for (const id of sessionIds) {
        if (included.has(id)) continue;
        ordered.push(id);
      }
      return ordered;
    }

    function compareSessionRecency(a, b, byId) {
      const aUpdatedAt = byId[a]?.updatedAt ?? Number.NEGATIVE_INFINITY;
      const bUpdatedAt = byId[b]?.updatedAt ?? Number.NEGATIVE_INFINITY;
      if (aUpdatedAt !== bUpdatedAt) return bUpdatedAt - aUpdatedAt;
      return a < b ? -1 : 1;
    }

    function nextSessionOrderAccount({ sessionIds, previousOrder, previousUpdatedAt, list, orderBy, sortByRecency }) {
      let order = reconciledSessionOrder(sessionIds, previousOrder);
      if (sortByRecency) order.sort((a, b) => compareSessionRecency(a, b, list.byId));
      else if (orderBy === "updated") {
        const promoted = sessionIds.filter((id) => {
          const session = list.byId[id];
          return session !== undefined && (previousUpdatedAt[id] === undefined || session.updatedAt > previousUpdatedAt[id]);
        }).sort((a, b) => compareSessionRecency(a, b, list.byId));
        if (promoted.length > 0) {
          const promotedIds = new Set(promoted);
          order = [...promoted, ...order.filter((id) => !promotedIds.has(id))];
        }
      }
      const updatedAt = {};
      for (const id of sessionIds) {
        const session = list.byId[id];
        if (session !== undefined) updatedAt[id] = session.updatedAt;
      }
      const orderChanged = previousOrder === undefined || order.length !== previousOrder.length || order.some((id, index) => id !== previousOrder[index]);
      const timestampsChanged = Object.keys(updatedAt).length !== Object.keys(previousUpdatedAt).length || Object.entries(updatedAt).some(([id, timestamp]) => previousUpdatedAt[id] !== timestamp);
      return { order, updatedAt, changed: orderChanged || timestampsChanged };
    }

    /** 目录显示名：取路径 basename；未分组回退。 */
    function workspaceLabel(cwd) {
      if (cwd === undefined || cwd === "") return UNGROUPED_LABEL;
      const base = cwd.replace(/[/\\]+$/, "").split(/[/\\]/).pop();
      return base !== undefined && base !== "" ? base : cwd;
    }

    function relativeTime(updatedAt, now) {
      const MIN = 6e4;
      const HOUR = 36e5;
      const DAY = 864e5;
      const diff = Math.max(0, now - updatedAt);
      if (diff < MIN) return { unit: "now", n: 0 };
      if (diff < HOUR) return { unit: "minutes", n: Math.floor(diff / MIN) };
      if (diff < DAY) return { unit: "hours", n: Math.floor(diff / HOUR) };
      if (diff < 30 * DAY) return { unit: "days", n: Math.floor(diff / DAY) };
      if (diff < 365 * DAY) return { unit: "months", n: Math.floor(diff / (30 * DAY)) };
      return { unit: "years", n: Math.floor(diff / (365 * DAY)) };
    }

    function timeLabel(updatedAt, now, t) {
      const { unit, n } = relativeTime(updatedAt, now);
      return unit === "now" ? t("time.now") : t(`time.${unit}`, { n });
    }

    function hoverTimeLabel(updatedAt, now, t) {
      const { unit, n } = relativeTime(updatedAt, now);
      return unit === "now" ? t("time.now") : t("time.ago", { t: t(`time.${unit}`, { n }) });
    }

    function createdLabel(createdAt, t) {
      const d = new Date(createdAt);
      const pad2 = (v) => String(v).padStart(2, "0");
      return t("hover.created", { time: `${t("date.ymd", { y: d.getFullYear(), m: d.getMonth() + 1, d: d.getDate() })} ${pad2(d.getHours())}:${pad2(d.getMinutes())}` });
    }

    function displayTitle(node, t) {
      return node.blank ? t("session.new") : node.title;
    }

    function sessionTitle(session) {
      return session.blank ? "New Session" : session.displayTitle;
    }

    function rowHalf(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    }

    function workspaceGroupHalf(e) {
      const rect = e.currentTarget.getBoundingClientRect();
      return e.clientY < rect.top + rect.height / 2 ? "before" : "after";
    }

    // ── 归档感知的可见性 ─────────────────────────────────────────────────
    /**
     * 可见性谓词：未归档会话在 filter.showUnarchived 时可见；已归档会话在
     * filter.showArchived 时可见。空白“新会话”行只跟随未归档。
     * 默认 { showUnarchived: true, showArchived: false } 时与官方行为完全一致。
     */
    function sessionVisible(session, current, archived, filter) {
      if (session.origin === "subagent") return false;
      if (session.blank) return session.id === current && filter.showUnarchived;
      const isArchived = archived.has(session.id);
      return (isArchived && filter.showArchived) || (!isArchived && filter.showUnarchived);
    }

    function buildGroup(key, workspaceId, cwd, createdAt, label, members, order) {
      const sessions = [...members];
      if (order === "recency") sessions.sort(byRecency);
      return { key, workspaceId, cwd, createdAt, label, sessions };
    }

    function byRecency(a, b) {
      if (b.updatedAt !== a.updatedAt) return b.updatedAt - a.updatedAt;
      return a.id < b.id ? -1 : 1;
    }

    function orderedUngrouped(members, stored) {
      const byId = new Map(members.map((session) => [session.id, session]));
      const included = new Set();
      const ordered = [];
      for (const key of stored) {
        const session = byId.get(key);
        if (session === undefined || included.has(key)) continue;
        ordered.push(session);
        included.add(key);
      }
      for (const session of [...members].sort(byRecency)) {
        if (included.has(session.id)) continue;
        ordered.push(session);
      }
      return ordered;
    }

    function groupByWorkspace(list, workspaces, archived, filter, ungroupedOrder) {
      const groups = [];
      const accounted = new Set();
      for (const workspace of workspaces) {
        const members = [];
        for (const id of workspace.sessionIds) {
          const summary = list.byId[id];
          if (summary === undefined) continue;
          accounted.add(id);
          if (!sessionVisible(summary, list.current, archived, filter)) continue;
          members.push(summary);
        }
        groups.push(buildGroup(workspace.workspaceId, workspace.workspaceId, workspace.path, Date.parse(workspace.createdAt), workspace.title, members, "account"));
      }
      const stray = list.ids.map((id) => list.byId[id]).filter((s) => s !== undefined && !accounted.has(s.id) && sessionVisible(s, list.current, archived, filter));
      if (stray.length > 0) groups.push(buildGroup("", undefined, undefined, undefined, UNGROUPED_LABEL, ungroupedOrder === undefined ? stray : orderedUngrouped(stray, ungroupedOrder), ungroupedOrder === undefined ? "recency" : "account"));
      return groups;
    }

    function sessionNode(s, descendants, archived) {
      return {
        id: s.id,
        title: sessionTitle(s),
        blank: s.blank,
        archived: archived.has(s.id),
        running: s.running,
        runningSubagentCount: descendants.get(s.id)?.runningCount ?? 0,
        completed: s.completed === true,
        updatedAt: s.updatedAt,
        ...(s.pendingInteraction === undefined ? {} : { pendingInteraction: s.pendingInteraction })
      };
    }

    function deriveGroups(list, workspaces, archivedSessionIds, archivedWorkspaceIds, filter, view) {
      const archived = new Set(archivedSessionIds);
      // 防御：任何来源的坏数据（持久化损坏、旧版本写入、异常响应）都不能让整个浏览区崩溃。
      const archivedWs = new Set(Array.isArray(archivedWorkspaceIds) ? archivedWorkspaceIds : []);
      const expandedGroups = new Set(view.expandedGroups);
      const descendants = runtime.indexSubagentDescendants(list.byId);
      const currentGroup = list.current === undefined ? undefined : workspaces.find((w) => w.sessionIds.includes(list.current))?.workspaceId ?? "";
      const groups = [];
      for (const g of groupByWorkspace(list, workspaces, archived, filter, view.ungroupedOrder)) {
        const expanded = expandedGroups.has(g.key);
        // 工作区级可见性：已归档工作区只在“显示已归档”时出现；未分组桶只要有
        // 可见会话就出现。会话自身的归档状态与工作区归档相互独立。
        const isUngrouped = g.workspaceId === undefined;
        const wsArchived = !isUngrouped && archivedWs.has(g.workspaceId);
        const visible = isUngrouped
          ? g.sessions.length > 0
          : (wsArchived && filter.showArchived) || (!wsArchived && filter.showUnarchived);
        if (!visible) continue;
        groups.push({
          key: g.key,
          workspaceId: g.workspaceId,
          cwd: g.cwd,
          createdAt: g.createdAt,
          label: g.label,
          archived: wsArchived,
          sessionCount: g.sessions.length,
          expanded,
          containsCurrent: g.key === currentGroup,
          sessions: expanded ? g.sessions.map((session) => sessionNode(session, descendants, archived)) : []
        });
      }
      return groups;
    }

    function deriveFlat(list, archivedSessionIds, filter) {
      const archived = new Set(archivedSessionIds);
      const descendants = runtime.indexSubagentDescendants(list.byId);
      const rows = [];
      for (const id of list.ids) {
        const s = list.byId[id];
        if (s === undefined || !sessionVisible(s, list.current, archived, filter)) continue;
        rows.push(s);
      }
      rows.sort(byRecency);
      return rows.map((session) => sessionNode(session, descendants, archived));
    }

    function deriveSearchResults(list, workspaces, query, archivedSessionIds, filter, content, limit) {
      const q = query.trim().toLowerCase();
      if (q === "") return { items: [], hasMore: false };
      const archived = new Set(archivedSessionIds);
      const descendants = runtime.indexSubagentDescendants(list.byId);
      const workspaceBySession = new Map();
      for (const workspace of workspaces) for (const sessionId of workspace.sessionIds) if (!workspaceBySession.has(sessionId)) workspaceBySession.set(sessionId, workspace.title);
      const labelOf = (summary) => workspaceBySession.get(summary.id) ?? workspaceLabel(summary.cwd);
      const contentBySession = new Map();
      for (const item of content.items) if (!contentBySession.has(item.sessionId)) contentBySession.set(item.sessionId, item);
      const local = [];
      for (const id of list.ids) {
        const summary = list.byId[id];
        if (summary === undefined || summary.blank || !sessionVisible(summary, list.current, archived, filter)) continue;
        if (sessionTitle(summary).toLowerCase().includes(q) || labelOf(summary).toLowerCase().includes(q)) local.push(summary);
      }
      local.sort(byRecency);
      const ordered = [];
      const included = new Set();
      const include = (summary) => {
        if (included.has(summary.id)) return;
        included.add(summary.id);
        ordered.push(summary);
      };
      for (const summary of local) include(summary);
      for (const item of content.items) {
        const summary = list.byId[item.sessionId];
        if (summary !== undefined && !summary.blank && sessionVisible(summary, list.current, archived, filter)) include(summary);
      }
      return {
        items: ordered.slice(0, limit).map((summary) => {
          const match = contentBySession.get(summary.id);
          return {
            id: summary.id,
            title: sessionTitle(summary),
            workspace: labelOf(summary),
            archived: archived.has(summary.id),
            running: summary.running,
            runningSubagentCount: descendants.get(summary.id)?.runningCount ?? 0,
            ...(summary.pendingInteraction === undefined ? {} : { pendingInteraction: summary.pendingInteraction }),
            completed: summary.completed === true,
            ...(match === undefined ? {} : { snippet: match.snippet })
          };
        }),
        hasMore: content.hasMore || ordered.length > limit
      };
    }

    // ── 视图状态 store（复用官方分组/排序字段，新增筛选字段；独立持久化键）──
    function createArchiveManagerStore() {
      return runtime.defineStore({
        init: () => {
          // 一次性迁移官方 v5 偏好（分组/排序/展开/顺序），避免换皮后偏好丢失。
          let legacy = {};
          try {
            const raw = typeof localStorage !== "undefined" ? localStorage.getItem("dsh.workspace.view.v5") : null;
            if (raw !== null) legacy = JSON.parse(raw);
          } catch { /* 忽略损坏的旧数据 */ }
          return {
            groupBy: legacy.groupBy === "flat" ? "flat" : "workspace",
            orderBy: legacy.orderBy === "manual" ? "manual" : "updated",
            groupExpansion: legacy.groupExpansion ?? {},
            sessionOrderByAccount: legacy.sessionOrderByAccount ?? {},
            sessionUpdatedAtByAccount: legacy.sessionUpdatedAtByAccount ?? {},
            showArchived: false,
            showUnarchived: true,
            // 工作区级归档集合（Host 持久化，启动/工作区变化时从 state 路由拉取）。
            archivedWorkspaceIds: []
          };
        },
        persist: "dsh.workspace-archive-manager.view.v1",
        actions: {
          setGroupBy: (draft, mode) => { draft.groupBy = mode; },
          setOrderBy: (draft, mode) => { draft.orderBy = mode; },
          setGroupExpanded: (draft, key, expanded) => { draft.groupExpansion[key] = expanded; },
          setArchivedWorkspaceIds: (draft, ids) => { draft.archivedWorkspaceIds = Array.isArray(ids) ? ids : []; },
          retainAccountKeys: (draft, workspaceKeys) => {
            const retained = new Set(workspaceKeys);
            draft.groupExpansion = Object.fromEntries(Object.entries(draft.groupExpansion).filter(([key]) => retained.has(key)));
            draft.sessionOrderByAccount = Object.fromEntries(Object.entries(draft.sessionOrderByAccount).filter(([key]) => retained.has(key)));
            draft.sessionUpdatedAtByAccount = Object.fromEntries(Object.entries(draft.sessionUpdatedAtByAccount).filter(([key]) => retained.has(key)));
          },
          syncSessionOrderAccount: (draft, accountKey, order, updatedAt) => {
            draft.sessionOrderByAccount[accountKey] = order;
            draft.sessionUpdatedAtByAccount[accountKey] = updatedAt;
          },
          setSessionOrder: (draft, accountKey, order) => { draft.sessionOrderByAccount[accountKey] = order; },
          setShowArchived: (draft, value) => { draft.showArchived = value; },
          setShowUnarchived: (draft, value) => { draft.showUnarchived = value; }
        }
      });
    }

    // ── 行组件 ───────────────────────────────────────────────────────────
    function WorkspaceHoverContent({ label, cwd, createdAt, t }) {
      return jsxs("div", {
        className: RowsCss.hoverContent,
        children: [
          jsx("div", { className: RowsCss.hoverTitle, children: label }),
          jsx("div", { className: RowsCss.hoverPath, children: cwd }),
          jsx("div", { className: RowsCss.hoverTime, children: createdLabel(createdAt, t) })
        ]
      });
    }

    function assertNever(value) {
      throw new Error(`unknown pending interaction: ${String(value)}`);
    }

    function sessionStatuses(node, t) {
      const subagents = node.runningSubagentCount === 0 ? undefined : {
        state: "ongoing",
        label: t(node.runningSubagentCount === 1 ? "status.subagentsRunning.one" : "status.subagentsRunning.other", { n: node.runningSubagentCount })
      };
      let pending;
      switch (node.pendingInteraction) {
        case "approval": pending = { state: "warning", label: t("status.waitingApproval") }; break;
        case "plan-review": pending = { state: "warning", label: t("status.planReview") }; break;
        case "question": pending = { state: "warning", label: t("status.waitingAnswer") }; break;
        case undefined: break;
        default: return assertNever(node.pendingInteraction);
      }
      if (pending !== undefined) return subagents === undefined ? [pending] : [pending, subagents];
      if (node.running) {
        const primary = { state: "ongoing", label: t("status.running") };
        return subagents === undefined ? [primary] : [primary, subagents];
      }
      if (subagents !== undefined) return [subagents];
      if (node.completed) return [{ state: "done", label: t("status.completed") }];
      return [{ state: "done", label: t("status.idle") }];
    }

    function SessionStatusDots({ statuses }) {
      return jsxs(Fragment, { children: [
        jsx(P.StateDot, { state: statuses[0].state }),
        statuses.map((status) => jsx("span", { className: RowsCss.visuallyHidden, children: status.label }, status.label))
      ] });
    }

    function SessionHoverContent({ node, now, t }) {
      const statuses = sessionStatuses(node, t);
      return jsxs("div", {
        className: RowsCss.hoverContent,
        children: [
          jsx("div", { className: RowsCss.hoverTitle, children: displayTitle(node, t) }),
          !node.blank && jsx("div", { className: RowsCss.hoverTime, children: hoverTimeLabel(node.updatedAt, now, t) }),
          statuses.map((status) => jsxs("div", {
            className: RowsCss.hoverStatus,
            children: [jsx(P.StateDot, { state: status.state }), jsx("span", { children: status.label })]
          }, status.label))
        ]
      });
    }

    /** 取消归档图标：开口的箱子 + 向上取出的箭头（与“归档=带盖箱子”相对）。 */
    function UnarchiveIcon({ size = 16, className, ...rest }) {
      return jsx("svg", {
        width: size,
        height: size,
        viewBox: "0 0 16 16",
        fill: "none",
        "aria-hidden": "true",
        className,
        ...rest,
        children: [
          jsx("path", { d: "M2.5 9.5v2.75a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V9.5", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" }),
          jsx("path", { d: "M8 2.5v6", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round" }),
          jsx("path", { d: "M5.25 5.25 8 2.5l2.75 2.75", stroke: "currentColor", strokeWidth: 1.3, strokeLinecap: "round", strokeLinejoin: "round" })
        ]
      });
    }

    function ProjectRowItem({ group, onToggle, onCreate, actions, drag, onWorkspaceArchive, onWorkspaceUnarchive, t }) {
      const row = group;
      const label = row.workspaceId === undefined ? t("group.ungrouped") : row.label;
      const active = group.expanded && group.containsCurrent;
      const [menuOpen, setMenuOpen] = React.useState(false);
      const workspaceMenuItems = [
        { id: "rename", label: t("rename"), icon: jsx(P.IconEditOutline16, {}) },
        row.archived
          ? { id: "unarchive", label: t("menu.unarchiveWorkspace"), icon: jsx(UnarchiveIcon, {}) }
          : { id: "archive", label: t("menu.archiveWorkspace"), icon: jsx(P.IconArchiveOutline20, { size: 16 }) },
        { id: "delete", label: t("delete.workspace"), icon: jsx(P.IconTrashOutline16, {}), danger: true }
      ];
      const ownRow = jsxs("div", {
        className: clsx(RowsCss.projectRow, menuOpen && RowsCss.menuOpen, row.archived && "dsham-archivedProjectRow"),
        role: "treeitem",
        "aria-expanded": row.expanded,
        onClick: onToggle,
        draggable: drag !== undefined,
        onDragStart: drag === undefined ? undefined : (e) => {
          e.dataTransfer.effectAllowed = "move";
          e.dataTransfer.setData("text/plain", row.key);
          drag.start();
        },
        onDragEnd: drag?.end,
        children: [
          jsx("span", {
            className: clsx(RowsCss.slot, RowsCss.folder, active && RowsCss.folderActive),
            children: row.expanded ? jsx(P.IconFolderOpen16, {}) : jsx(P.IconFolderClose16, {})
          }),
          jsx("span", {
            className: clsx(RowsCss.slot, RowsCss.chevron),
            children: jsx(P.IconTriangleRightFill14, { className: clsx(RowsCss.arrow, row.expanded && RowsCss.arrowOpen) })
          }),
          jsx("span", {
            className: RowsCss.projectText,
            children: jsx("span", { className: RowsCss.title, children: label })
          }),
          jsxs("span", {
            className: RowsCss.rowActions,
            children: [
              actions !== undefined && jsx(P.Menu, {
                open: menuOpen,
                onClose: () => setMenuOpen(false),
                items: workspaceMenuItems,
                onSelect: (id) => {
                  setMenuOpen(false);
                  if (id === "rename") { actions.rename(); return; }
                  if (id === "delete") { actions.delete(); return; }
                  if (id === "archive" && row.workspaceId !== undefined) { onWorkspaceArchive?.(row.workspaceId); return; }
                  if (id === "unarchive" && row.workspaceId !== undefined) { onWorkspaceUnarchive?.(row.workspaceId); }
                },
                portal: true,
                closeOnPointerLeave: true,
                anchor: jsx("button", {
                  type: "button",
                  className: RowsCss.iconButton,
                  "aria-label": t("actions.workspace.aria", { name: label }),
                  onClick: (e) => { e.stopPropagation(); setMenuOpen((v) => !v); },
                  children: jsx(P.IconEllipsisOutline16, {})
                })
              }),
              jsx("button", {
                type: "button",
                className: RowsCss.iconButton,
                "aria-label": t("actions.newSession.aria", { name: label }),
                onClick: (e) => { e.stopPropagation(); onCreate(); },
                children: jsx(P.IconPlusOutline16, {})
              })
            ]
          })
        ]
      });
      if (row.createdAt === undefined) return ownRow;
      return jsx(P.HoverCard, {
        anchor: ownRow,
        content: jsx(WorkspaceHoverContent, { label: row.label, cwd: row.cwd, createdAt: row.createdAt, t }),
        disabled: menuOpen,
        copyText: row.cwd,
        copyLabel: t("copy"),
        copiedLabel: t("hover.copied")
      });
    }

    function SearchResultItem({ result, currentId, onOpen, t }) {
      const selected = result.id === currentId;
      const statuses = sessionStatuses(result, t);
      const primaryStatus = statuses[0];
      return jsxs("button", {
        type: "button",
        className: clsx(RowsCss.searchResultRow, selected && RowsCss.selected),
        role: "treeitem",
        "aria-selected": selected,
        onClick: () => onOpen(result.id),
        children: [
          jsxs("span", {
            className: RowsCss.searchResultHeading,
            children: [
              jsx("span", {
                className: RowsCss.slot,
                children: (primaryStatus.state !== "done" || result.completed) && jsx(SessionStatusDots, { statuses })
              }),
              jsx("span", {
                className: clsx(RowsCss.searchResultTitle, result.archived && "dsham-archivedResultTitle"),
                children: result.title
              })
            ]
          }),
          jsxs("span", {
            className: RowsCss.searchResultMeta,
            children: [
              jsx("span", { className: RowsCss.searchResultWorkspace, children: result.workspace }),
              result.snippet !== undefined && jsx("span", { className: RowsCss.searchResultSnippet, children: result.snippet })
            ]
          })
        ]
      });
    }

    function SessionNodeItem({ node, currentId, now, onOpen, onRename, onFork, onArchive, onUnarchive, drag, flat = false, t }) {
      const row = node;
      const title = displayTitle(node, t);
      const selected = node.id === currentId;
      const statuses = sessionStatuses(node, t);
      const showStatus = statuses[0].state !== "done" || row.completed;
      const [menuOpen, setMenuOpen] = React.useState(false);
      const sessionMenuItems = [
        { id: "rename", label: t("rename"), icon: jsx(P.IconEditOutline16, {}) },
        { id: "fork", label: t("menu.fork"), icon: jsx(P.IconBranchOutline16, {}) },
        row.archived
          ? { id: "unarchive", label: t("menu.unarchiveSession"), icon: jsx(UnarchiveIcon, {}) }
          : { id: "archive", label: t("menu.archiveSession"), icon: jsx(P.IconArchiveOutline20, { size: 16 }) }
      ];
      return jsx(P.HoverCard, {
        anchor: jsxs("div", {
          className: clsx(
            RowsCss.sessionRow,
            selected && RowsCss.selected,
            menuOpen && RowsCss.menuOpen,
            flat && !showStatus && RowsCss.flatSessionRowWithoutStatus,
            drag?.marker === "before" && RowsCss.dropBefore,
            drag?.marker === "after" && RowsCss.dropAfter
          ),
          role: "treeitem",
          "aria-selected": selected,
          onClick: () => onOpen(node.id),
          draggable: drag !== undefined,
          onDragStart: drag === undefined ? undefined : (e) => {
            e.dataTransfer.effectAllowed = "move";
            e.dataTransfer.setData("text/plain", node.id);
            drag.start();
          },
          onDragEnd: drag?.end,
          onDragOver: drag === undefined ? undefined : (e) => {
            if (!drag.active) return;
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            drag.hover(rowHalf(e));
          },
          onDrop: drag === undefined ? undefined : (e) => {
            if (!drag.active) return;
            e.preventDefault();
            drag.drop(rowHalf(e));
          },
          children: [
            (!flat || showStatus) && jsx("span", {
              className: RowsCss.slot,
              children: showStatus && jsx(SessionStatusDots, { statuses })
            }),
            jsx("span", {
              className: clsx(RowsCss.title, row.archived && "dsham-archivedTitle"),
              children: title
            }),
            !row.blank && jsx("span", { className: RowsCss.time, children: timeLabel(row.updatedAt, now, t) }),
            !row.blank && jsx("span", {
              className: RowsCss.rowActions,
              children: jsx(P.Menu, {
                open: menuOpen,
                onClose: () => setMenuOpen(false),
                items: sessionMenuItems,
                onSelect: (id) => {
                  setMenuOpen(false);
                  if (id === "rename") onRename(node.id, row.title);
                  if (id === "fork") onFork(node.id);
                  if (id === "archive") onArchive(node.id);
                  if (id === "unarchive") onUnarchive(node.id);
                },
                portal: true,
                closeOnPointerLeave: true,
                anchor: jsx("button", {
                  type: "button",
                  className: RowsCss.iconButton,
                  "aria-label": t("actions.session.aria", { name: title }),
                  onClick: (e) => { e.stopPropagation(); setMenuOpen((v) => !v); },
                  children: jsx(P.IconEllipsisOutline16, {})
                })
              })
            })
          ]
        }),
        content: jsx(SessionHoverContent, { node, now, t }),
        disabled: menuOpen || drag?.active === true,
        copyText: row.blank ? undefined : row.title,
        copyLabel: t("copy"),
        copiedLabel: t("hover.copied")
      });
    }

    // ── 视图选项菜单（分组方式 + 排序方式 + 筛选条件）────────────────────
    function ViewOptionsMenu({ groupBy, orderBy, showArchived, showUnarchived, onGroupPick, onOrderPick, onFilterPick, t }) {
      const [open, setOpen] = React.useState(false);
      const selectedIds = [
        groupBy,
        orderBy,
        ...(showArchived ? ["filter-archived"] : []),
        ...(showUnarchived ? ["filter-unarchived"] : [])
      ];
      return jsx(P.Menu, {
        open,
        onClose: () => setOpen(false),
        items: [
          { type: "label", id: "group-by", text: t("groupBy.label") },
          { id: "workspace", label: t("groupBy.workspace") },
          { id: "flat", label: t("groupBy.flat") },
          { type: "separator", id: "order-by-separator" },
          { type: "label", id: "order-by", text: t("orderBy.label") },
          { id: "manual", label: t("orderBy.manual") },
          { id: "updated", label: t("orderBy.updated") },
          { type: "separator", id: "filter-separator" },
          { type: "label", id: "filter", text: t("filter.label") },
          { id: "filter-archived", label: t("filter.archived") },
          { id: "filter-unarchived", label: t("filter.unarchived") }
        ],
        selectedIds,
        onSelect: (id) => {
          if (id === "workspace" || id === "flat") {
            onGroupPick(id);
            setOpen(false);
          } else if (id === "manual" || id === "updated") {
            onOrderPick(id);
            setOpen(false);
          } else if (id === "filter-archived") {
            onFilterPick("archived");
          } else if (id === "filter-unarchived") {
            onFilterPick("unarchived");
          }
          // 筛选勾选保持菜单打开，方便连续切换
        },
        align: "end",
        dense: true,
        portal: true,
        anchor: jsx(P.Tooltip, {
          label: t("viewOptions.label"),
          side: "bottom",
          delayMs: 500,
          children: jsx("button", {
            type: "button",
            className: clsx(BrowserCss.iconButton, BrowserCss.wide),
            "aria-label": t("viewOptions.label"),
            onClick: () => setOpen((v) => !v),
            children: jsx(P.IconPersonalizationOutline16, {})
          })
        })
      });
    }

    // ── 会话树 / 单列列表 / 搜索结果（归档感知派生）──────────────────────
    function SessionTree({ useSessions, startSession, open, forkSession, workspaces, archivedSessionIds, archivedWorkspaceIds, filter, onRenameRequest, onDeleteRequest, onSessionRename, onSessionArchive, onSessionUnarchive, onWorkspaceArchive, onWorkspaceUnarchive, insertWorkspaceBefore, insertSessionBefore, orderBy, groupExpansion, setGroupExpanded, sessionOrderByAccount, sessionUpdatedAtByAccount, syncSessionOrderAccount, setSessionOrder, t }) {
      const list = useSessions((s) => s);
      const current = list.current;
      const [expandedSessionGroups, setExpandedSessionGroups] = React.useState([]);
      const [drag, setDrag] = React.useState(null);
      const sessionDropCommitted = React.useRef(false);
      const [workspaceDrag, setWorkspaceDrag] = React.useState(null);
      const workspaceDropCommitted = React.useRef(false);
      const previousOrderBy = React.useRef(orderBy);
      useNativeDragAcceptance(drag !== null || workspaceDrag !== null);
      const currentGroup = current === undefined ? undefined : workspaces.find((w) => w.sessionIds.includes(current))?.workspaceId ?? "";
      React.useEffect(() => {
        if (current === undefined || currentGroup === undefined || Object.hasOwn(groupExpansion, currentGroup)) return;
        setGroupExpanded(currentGroup, true);
      }, [current, currentGroup, setGroupExpanded, groupExpansion]);
      const expandedGroups = React.useMemo(() => Object.entries(groupExpansion).filter(([, expanded]) => expanded).map(([key]) => key), [groupExpansion]);
      const ungroupedSessionIds = React.useMemo(() => {
        const accounted = new Set(workspaces.flatMap((workspace) => workspace.sessionIds));
        return list.ids.filter((id) => list.byId[id] !== undefined && !accounted.has(id));
      }, [list, workspaces]);
      React.useEffect(() => {
        if (list.phase !== "ready") return;
        const switchedToUpdated = previousOrderBy.current !== "updated" && orderBy === "updated";
        previousOrderBy.current = orderBy;
        const accounts = [...workspaces.map((workspace) => ({
          key: workspace.workspaceId,
          sessionIds: workspace.sessionIds.filter((id) => list.byId[id] !== undefined)
        })), {
          key: "",
          sessionIds: ungroupedSessionIds
        }];
        for (const { key, sessionIds } of accounts) {
          const previousOrder = sessionOrderByAccount[key];
          const next = nextSessionOrderAccount({
            sessionIds,
            previousOrder,
            previousUpdatedAt: sessionUpdatedAtByAccount[key] ?? {},
            list,
            orderBy,
            sortByRecency: orderBy === "updated" && (previousOrder === undefined || switchedToUpdated)
          });
          if (next.changed) syncSessionOrderAccount(key, next.order.map((id) => id), next.updatedAt);
        }
      }, [list, orderBy, sessionOrderByAccount, sessionUpdatedAtByAccount, syncSessionOrderAccount, ungroupedSessionIds, workspaces]);
      const orderedWorkspaces = React.useMemo(() => {
        return workspaces.map((workspace) => {
          const stored = sessionOrderByAccount[workspace.workspaceId];
          const sessionIds = reconciledSessionOrder(workspace.sessionIds, stored);
          return { ...workspace, sessionIds };
        });
      }, [sessionOrderByAccount, workspaces]);
      const orderedUngroupedSessionIds = React.useMemo(() => reconciledSessionOrder(ungroupedSessionIds, sessionOrderByAccount[""]), [sessionOrderByAccount, ungroupedSessionIds]);
      const groups = React.useMemo(() => deriveGroups(list, orderedWorkspaces, archivedSessionIds, archivedWorkspaceIds, filter, {
        expandedGroups,
        ...(sessionOrderByAccount[""] === undefined ? {} : { ungroupedOrder: sessionOrderByAccount[""] })
      }), [list, orderedWorkspaces, archivedSessionIds, archivedWorkspaceIds, filter, expandedGroups, sessionOrderByAccount]);
      const now = Date.now();
      const commitSessionDrag = (activeDrag, over) => {
        if (sessionDropCommitted.current) return;
        sessionDropCommitted.current = true;
        setDrag(null);
        const group = groups.find((candidate) => candidate.key === activeDrag.accountKey);
        if (group === undefined) return;
        const targetIndex = group.sessions.findIndex((session) => session.id === over.id);
        if (targetIndex === -1) return;
        const anchor = over.half === "before" ? over.id : group.sessions[targetIndex + 1]?.id;
        if (anchor === activeDrag.sessionId) return;
        const sourceIndex = group.sessions.findIndex((session) => session.id === activeDrag.sessionId);
        const anchorIndex = anchor === undefined ? group.sessions.length : group.sessions.findIndex((session) => session.id === anchor);
        if (sourceIndex !== -1 && (anchorIndex === sourceIndex || anchorIndex === sourceIndex + 1)) return;
        const accountSessionIds = activeDrag.accountKey === "" ? orderedUngroupedSessionIds : orderedWorkspaces.find((workspace) => workspace.workspaceId === activeDrag.accountKey)?.sessionIds;
        if (accountSessionIds === undefined) return;
        const nextOrder = accountSessionIds.filter((id) => id !== activeDrag.sessionId);
        const insertAt = anchor === undefined ? nextOrder.length : nextOrder.indexOf(anchor);
        nextOrder.splice(insertAt === -1 ? nextOrder.length : insertAt, 0, activeDrag.sessionId);
        setSessionOrder(activeDrag.accountKey, nextOrder.map((id) => id));
        if (orderBy === "updated" || activeDrag.accountKey === "") return;
        insertSessionBefore(activeDrag.accountKey, activeDrag.sessionId, anchor).catch((reason) => {
          console.warn("session reorder rejected:", reason);
        });
      };
      const commitWorkspaceDrag = (activeDrag, over) => {
        if (workspaceDropCommitted.current) return;
        workspaceDropCommitted.current = true;
        setWorkspaceDrag(null);
        const rowIndex = workspaces.findIndex((workspace) => workspace.workspaceId === over.id);
        if (rowIndex === -1) return;
        const anchor = over.half === "before" ? over.id : workspaces[rowIndex + 1]?.workspaceId;
        if (anchor === activeDrag.workspaceId) return;
        const sourceIndex = workspaces.findIndex((workspace) => workspace.workspaceId === activeDrag.workspaceId);
        const anchorIndex = anchor === undefined ? workspaces.length : workspaces.findIndex((workspace) => workspace.workspaceId === anchor);
        if (sourceIndex !== -1 && (anchorIndex === sourceIndex || anchorIndex === sourceIndex + 1)) return;
        insertWorkspaceBefore(activeDrag.workspaceId, anchor).catch((reason) => {
          console.warn("workspace reorder rejected:", reason);
        });
      };
      const workspaceDropAtListStart = groups[0]?.workspaceId !== undefined && workspaceDrag?.over?.id === groups[0].workspaceId && workspaceDrag.over.half === "before";
      return jsxs("div", {
        className: clsx(BrowserCss.treeBody, BrowserCss.wide),
        children: [
          workspaceDropAtListStart && jsx("span", { className: BrowserCss.listTopDropIndicator, "aria-hidden": "true" }),
          jsxs("div", {
            className: clsx(BrowserCss.list, workspaceDropAtListStart && BrowserCss.listTopDropActive),
            role: "tree",
            "aria-label": t("section.sessions"),
            children: [
              groups.length === 0 && jsx("div", { className: BrowserCss.empty, children: t("empty.none") }),
              groups.map((group) => {
                const workspaceId = group.workspaceId;
                const workspaceMarker = workspaceId !== undefined && workspaceDrag?.over?.id === workspaceId ? workspaceDrag.over.half : null;
                const workspaceDragProps = workspaceId === undefined ? undefined : {
                  start: () => {
                    workspaceDropCommitted.current = false;
                    setWorkspaceDrag({ workspaceId, over: null });
                  },
                  end: () => {
                    if (workspaceDrag?.over !== null && workspaceDrag?.over !== undefined) commitWorkspaceDrag(workspaceDrag, workspaceDrag.over);
                    else setWorkspaceDrag(null);
                    workspaceDropCommitted.current = false;
                  }
                };
                const hoverWorkspace = workspaceId === undefined ? undefined : (half) => {
                  setWorkspaceDrag((active) => active === null ? active : { ...active, over: { id: workspaceId, half } });
                };
                const dropWorkspace = workspaceId === undefined ? undefined : (half) => {
                  if (workspaceDrag === null) return;
                  commitWorkspaceDrag(workspaceDrag, { id: workspaceId, half });
                };
                return jsxs("div", {
                  className: clsx(BrowserCss.groupSection, workspaceMarker === "before" && BrowserCss.workspaceDropBefore, workspaceMarker === "after" && BrowserCss.workspaceDropAfter),
                  onDragOver: workspaceDrag === null || hoverWorkspace === undefined ? undefined : (e) => {
                    e.preventDefault();
                    e.dataTransfer.dropEffect = "move";
                    hoverWorkspace(workspaceGroupHalf(e));
                  },
                  onDrop: workspaceDrag === null || dropWorkspace === undefined ? undefined : (e) => {
                    e.preventDefault();
                    dropWorkspace(workspaceGroupHalf(e));
                  },
                  children: [
                    jsx(ProjectRowItem, {
                      group,
                      t,
                      onToggle: () => {
                        if (group.expanded) setExpandedSessionGroups((keys) => keys.filter((key) => key !== group.key));
                        setGroupExpanded(group.key, !group.expanded);
                      },
                      onCreate: () => {
                        if (group.workspaceId !== undefined) {
                          setGroupExpanded(group.key, true);
                          startSession(group.workspaceId);
                        }
                      },
                      drag: workspaceDragProps,
                      actions: group.workspaceId === undefined ? undefined : {
                        rename: () => { if (group.workspaceId !== undefined) onRenameRequest(group.workspaceId, group.label); },
                        delete: () => { if (group.workspaceId !== undefined) onDeleteRequest(group.workspaceId, group.label); }
                      },
                      onWorkspaceArchive,
                      onWorkspaceUnarchive
                    }),
                    (expandedSessionGroups.includes(group.key) ? group.sessions : group.sessions.slice(0, COLLAPSED_SESSION_LIMIT)).map((node) => {
                      const sameGroupDrag = drag !== null && drag.accountKey === group.key;
                      return jsx(SessionNodeItem, {
                        node,
                        currentId: current,
                        now,
                        onOpen: open,
                        onRename: onSessionRename,
                        onFork: forkSession,
                        onArchive: onSessionArchive,
                        onUnarchive: onSessionUnarchive,
                        drag: {
                          start: () => {
                            sessionDropCommitted.current = false;
                            setDrag({ accountKey: group.key, sessionId: node.id, over: null });
                          },
                          active: sameGroupDrag,
                          marker: sameGroupDrag && drag.over?.id === node.id ? drag.over.half : null,
                          hover: (half) => {
                            setDrag((d) => d === null ? d : { ...d, over: { id: node.id, half } });
                          },
                          drop: (half) => {
                            if (drag === null) return;
                            commitSessionDrag(drag, { id: node.id, half });
                          },
                          end: () => {
                            if (drag?.over !== null && drag?.over !== undefined) commitSessionDrag(drag, drag.over);
                            else setDrag(null);
                            sessionDropCommitted.current = false;
                          }
                        },
                        t
                      }, node.id);
                    }),
                    group.sessions.length > COLLAPSED_SESSION_LIMIT && jsx("button", {
                      type: "button",
                      className: BrowserCss.sessionOverflowButton,
                      "aria-expanded": expandedSessionGroups.includes(group.key),
                      onClick: () => setExpandedSessionGroups((keys) => toggled(keys, group.key)),
                      children: expandedSessionGroups.includes(group.key) ? t("sessions.collapse") : t("sessions.expand", { n: group.sessions.length - COLLAPSED_SESSION_LIMIT })
                    })
                  ]
                }, group.key);
              })
            ]
          }),
          jsx("span", { className: BrowserCss.fade })
        ]
      });
    }

    function FlatList({ useSessions, open, forkSession, onSessionRename, onSessionArchive, onSessionUnarchive, archivedSessionIds, filter, orderBy, sessionOrderByAccount, sessionUpdatedAtByAccount, syncSessionOrderAccount, setSessionOrder, t }) {
      const list = useSessions((s) => s);
      const baseRows = React.useMemo(() => deriveFlat(list, archivedSessionIds, filter), [list, archivedSessionIds, filter]);
      const sessionIds = React.useMemo(() => baseRows.map((row) => row.id), [baseRows]);
      const previousOrderBy = React.useRef(orderBy);
      React.useEffect(() => {
        if (list.phase !== "ready") return;
        const previousOrder = sessionOrderByAccount[FLAT_SESSION_ORDER_KEY];
        const previousUpdatedAt = sessionUpdatedAtByAccount[FLAT_SESSION_ORDER_KEY] ?? {};
        const switchedToUpdated = previousOrderBy.current !== "updated" && orderBy === "updated";
        previousOrderBy.current = orderBy;
        const next = nextSessionOrderAccount({
          sessionIds,
          previousOrder,
          previousUpdatedAt,
          list,
          orderBy,
          sortByRecency: orderBy === "updated" && (previousOrder === undefined || switchedToUpdated)
        });
        if (next.changed) syncSessionOrderAccount(FLAT_SESSION_ORDER_KEY, next.order.map((id) => id), next.updatedAt);
      }, [list, orderBy, sessionOrderByAccount, sessionUpdatedAtByAccount, sessionIds, syncSessionOrderAccount]);
      const rows = React.useMemo(() => {
        const byId = new Map(baseRows.map((row) => [row.id, row]));
        return reconciledSessionOrder(sessionIds, sessionOrderByAccount[FLAT_SESSION_ORDER_KEY]).flatMap((id) => {
          const row = byId.get(id);
          return row === undefined ? [] : [row];
        });
      }, [baseRows, sessionOrderByAccount, sessionIds]);
      const [drag, setDrag] = React.useState(null);
      const dropCommitted = React.useRef(false);
      useNativeDragAcceptance(drag !== null);
      const commitDrag = (activeDrag, over) => {
        if (dropCommitted.current) return;
        dropCommitted.current = true;
        setDrag(null);
        const targetIndex = rows.findIndex((row) => row.id === over.id);
        if (targetIndex === -1) return;
        const anchor = over.half === "before" ? over.id : rows[targetIndex + 1]?.id;
        if (anchor === activeDrag.sessionId) return;
        const sourceIndex = rows.findIndex((row) => row.id === activeDrag.sessionId);
        const anchorIndex = anchor === undefined ? rows.length : rows.findIndex((row) => row.id === anchor);
        if (sourceIndex !== -1 && (anchorIndex === sourceIndex || anchorIndex === sourceIndex + 1)) return;
        const nextOrder = rows.map((row) => row.id).filter((id) => id !== activeDrag.sessionId);
        const insertAt = anchor === undefined ? nextOrder.length : nextOrder.indexOf(anchor);
        nextOrder.splice(insertAt === -1 ? nextOrder.length : insertAt, 0, activeDrag.sessionId);
        setSessionOrder(FLAT_SESSION_ORDER_KEY, nextOrder.map((id) => id));
      };
      const now = Date.now();
      return jsxs("div", {
        className: clsx(BrowserCss.treeBody, BrowserCss.wide),
        children: [
          jsxs("div", {
            className: clsx(BrowserCss.list, BrowserCss.flatList),
            role: "tree",
            "aria-label": t("section.sessions"),
            children: [
              rows.length === 0 && jsx("div", { className: BrowserCss.empty, children: t("empty.none") }),
              rows.map((node) => {
                const active = drag !== null;
                return jsx(SessionNodeItem, {
                  node,
                  currentId: list.current,
                  now,
                  onOpen: open,
                  onRename: onSessionRename,
                  onFork: forkSession,
                  onArchive: onSessionArchive,
                  onUnarchive: onSessionUnarchive,
                  flat: true,
                  drag: {
                    start: () => {
                      dropCommitted.current = false;
                      setDrag({ accountKey: FLAT_SESSION_ORDER_KEY, sessionId: node.id, over: null });
                    },
                    active,
                    marker: active && drag.over?.id === node.id ? drag.over.half : null,
                    hover: (half) => {
                      setDrag((current) => current === null ? current : { ...current, over: { id: node.id, half } });
                    },
                    drop: (half) => {
                      if (drag !== null) commitDrag(drag, { id: node.id, half });
                    },
                    end: () => {
                      if (drag?.over !== null && drag?.over !== undefined) commitDrag(drag, drag.over);
                      else setDrag(null);
                      dropCommitted.current = false;
                    }
                  },
                  t
                }, node.id);
              })
            ]
          }),
          jsx("span", { className: BrowserCss.fade })
        ]
      });
    }

    function SearchResults({ useSessions, open, workspaces, archivedSessionIds, filter, query, remote, resultLimit, t }) {
      const list = useSessions((s) => s);
      const currentRemote = remote.query === query ? remote : { query, status: "loading", items: [], hasMore: false };
      const results = React.useMemo(() => deriveSearchResults(list, workspaces, query, archivedSessionIds, filter, currentRemote, resultLimit), [list, workspaces, query, archivedSessionIds, filter, currentRemote, resultLimit]);
      const pending = currentRemote.status === "loading";
      const failed = currentRemote.status === "error";
      return jsxs("div", {
        className: clsx(BrowserCss.treeBody, BrowserCss.wide),
        children: [
          jsxs("div", {
            className: BrowserCss.list,
            children: [
              jsx("div", {
                className: BrowserCss.searchTree,
                role: "tree",
                "aria-label": t("search.results.aria"),
                children: results.items.map((result) => jsx(SearchResultItem, { result, currentId: list.current, onOpen: open, t }, result.id))
              }),
              pending && jsx("div", { className: BrowserCss.searchStatus, role: "status", children: t("search.pending") }),
              failed && jsx("div", { className: BrowserCss.searchWarning, role: "status", children: t("search.unavailable") }),
              !pending && results.items.length === 0 && jsx("div", { className: BrowserCss.empty, children: t("search.noMatches") }),
              results.hasMore && jsx("div", { className: BrowserCss.searchStatus, children: t("search.hasMore", { n: resultLimit }) })
            ]
          }),
          jsx("span", { className: BrowserCss.fade })
        ]
      });
    }

    // ── 添加工作区（原生目录选择 + 路径输入回退）──────────────────────────
    function AddWorkspaceFlow({ pickDirectory, createWorkspace, onCreated, t }) {
      const [open, setOpen] = React.useState(false);
      const [path, setPath] = React.useState("");
      const [busy, setBusy] = React.useState(false);
      const [error, setError] = React.useState(null);
      const inputRef = React.useRef(null);

      const close = () => {
        if (busy) return;
        setOpen(false);
        setPath("");
        setError(null);
      };

      const handleClick = async () => {
        try {
          const picked = await pickDirectory();
          if (picked === null) return; // 用户取消
          setBusy(true);
          const workspace = await createWorkspace({ path: picked });
          onCreated(workspace.workspaceId);
        } catch (reason) {
          // 原生选择器不可用或失败 → 回退到路径输入对话框
          setError(reason instanceof Error ? reason.message : String(reason));
          setOpen(true);
          setTimeout(() => inputRef.current?.focus?.(), 0);
        } finally {
          setBusy(false);
        }
      };

      const confirm = async () => {
        const trimmed = path.trim();
        if (trimmed === "" || busy) return;
        setBusy(true);
        setError(null);
        try {
          const workspace = await createWorkspace({ path: trimmed });
          setOpen(false);
          setPath("");
          onCreated(workspace.workspaceId);
        } catch (reason) {
          setError(reason instanceof Error ? reason.message : String(reason));
        } finally {
          setBusy(false);
        }
      };

      return jsxs(Fragment, {
        children: [
          jsx(P.Tooltip, {
            label: t("workspace.add"),
            side: "bottom",
            delayMs: 500,
            children: jsx("button", {
              type: "button",
              className: BrowserCss.iconButton,
              "aria-label": t("workspace.add"),
              onClick: handleClick,
              children: jsx(P.IconProjectAddOutline16, { size: 16 })
            })
          }),
          jsx(P.Modal, {
            open,
            onClose: close,
            closeLabel: t("close"),
            title: t("add.path.title"),
            footer: jsxs(Fragment, {
              children: [
                jsx(P.Button, { variant: "outline", disabled: busy, onClick: close, children: t("cancel") }),
                jsx(P.Button, { variant: "primary", disabled: busy || path.trim() === "", onClick: confirm, children: t("add.path.confirm") })
              ]
            }),
            children: jsxs(Fragment, {
              children: [
                jsx("input", {
                  ref: inputRef,
                  className: BrowserCss.renameInput,
                  type: "text",
                  placeholder: t("add.path.placeholder"),
                  value: path,
                  "aria-label": t("field.workspaceName"),
                  disabled: busy,
                  onChange: (e) => { setPath(e.target.value); setError(null); },
                  onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); confirm(); } }
                }),
                error !== null && jsx("div", { className: BrowserCss.renameError, role: "alert", children: error })
              ]
            })
          })
        ]
      });
    }

    // ── 浏览区根组件 ───────────────────────────────────────────────────────
    function WorkspaceBrowserReplacement({ wide, expandSidebar, useSessions, useWorkspaces, useStore, actions, startSession, open, renameSession, forkSession, renameWorkspace, deleteWorkspace, insertWorkspaceBefore, archiveSession, unarchiveSession, insertSessionBefore, createWorkspace, pickDirectory, searchSessions, searchResultLimit, fetchWorkspaceArchiveState, archiveWorkspace, unarchiveWorkspace, t }) {
      const workspaces = useWorkspaces((state) => state.items);
      const workspacePhase = useWorkspaces((state) => state.phase);
      const archivedSessionIds = useWorkspaces((state) => state.archivedSessionIds);
      const groupBy = useStore((s) => s.groupBy);
      const orderBy = useStore((s) => s.orderBy);
      const showArchived = useStore((s) => s.showArchived);
      const showUnarchived = useStore((s) => s.showUnarchived);
      const archivedWorkspaceIds = useStore((s) => s.archivedWorkspaceIds);
      // 稳定引用：让 SessionTree/FlatList/SearchResults 的 useMemo 依赖生效。
      const filter = React.useMemo(() => ({ showArchived, showUnarchived }), [showArchived, showUnarchived]);
      const groupExpansion = useStore((s) => s.groupExpansion);
      const sessionOrderByAccount = useStore((s) => s.sessionOrderByAccount);
      const sessionUpdatedAtByAccount = useStore((s) => s.sessionUpdatedAtByAccount);
      // 工作区归档集合：挂载时拉取，工作区列表变化（含删除/重加/其他标签页）时重拉。
      React.useEffect(() => {
        let cancelled = false;
        fetchWorkspaceArchiveState().then((ids) => {
          if (!cancelled) actions.setArchivedWorkspaceIds(ids);
        }).catch((reason) => {
          console.warn("workspace archive state fetch failed:", reason);
        });
        return () => { cancelled = true; };
      }, [fetchWorkspaceArchiveState, actions.setArchivedWorkspaceIds, workspaces]);
      React.useEffect(() => {
        if (workspacePhase !== "ready") return;
        actions.retainAccountKeys([
          "",
          FLAT_SESSION_ORDER_KEY,
          ...workspaces.map((workspace) => workspace.workspaceId)
        ]);
      }, [actions.retainAccountKeys, workspacePhase, workspaces]);
      const [query, setQuery] = React.useState("");
      const [searchExpanded, setSearchExpanded] = React.useState(false);
      const normalizedQuery = sanitizeSearchQuery(query).trim();
      const [remoteSearch, setRemoteSearch] = React.useState({ query: "", status: "idle", items: [], hasMore: false });
      const searchRoot = React.useRef(null);
      const searchInput = React.useRef(null);
      const composingRef = React.useRef(false);
      const [searchOnExpand, setSearchOnExpand] = React.useState(false);
      React.useEffect(() => {
        if (wide && searchOnExpand) {
          const timer = window.setTimeout(() => {
            searchInput.current?.focus({ preventScroll: true });
            setSearchOnExpand(false);
          }, EXPAND_SLIDE_MS);
          return () => window.clearTimeout(timer);
        }
      }, [wide, searchOnExpand]);
      React.useEffect(() => {
        if (!wide || !searchExpanded || searchOnExpand) return;
        searchInput.current?.focus({ preventScroll: true });
      }, [wide, searchExpanded, searchOnExpand]);
      React.useEffect(() => {
        if (!wide || !searchExpanded) return;
        const onClick = (event) => {
          if (!(event.target instanceof Node) || searchRoot.current?.contains(event.target) === true) return;
          searchInput.current?.blur();
          if (normalizedQuery !== "") return;
          setSearchExpanded(false);
        };
        document.addEventListener("click", onClick);
        return () => document.removeEventListener("click", onClick);
      }, [normalizedQuery, wide, searchExpanded]);
      React.useEffect(() => {
        if (normalizedQuery === "") {
          setRemoteSearch({ query: "", status: "idle", items: [], hasMore: false });
          return;
        }
        const controller = new AbortController();
        setRemoteSearch({ query: normalizedQuery, status: "loading", items: [], hasMore: false });
        const timer = window.setTimeout(() => {
          searchSessions(normalizedQuery, controller.signal).then((result) => {
            if (controller.signal.aborted) return;
            setRemoteSearch({ query: normalizedQuery, status: "ready", items: result.items, hasMore: result.hasMore });
          }).catch(() => {
            if (controller.signal.aborted) return;
            setRemoteSearch({ query: normalizedQuery, status: "error", items: [], hasMore: false });
          });
        }, SEARCH_DEBOUNCE_MS);
        return () => {
          window.clearTimeout(timer);
          controller.abort();
        };
      }, [normalizedQuery, searchSessions]);

      // 重命名/删除对话框状态
      const [renameTarget, setRenameTarget] = React.useState(null);
      const [renameDraft, setRenameDraft] = React.useState("");
      const [renaming, setRenaming] = React.useState(false);
      const [renameError, setRenameError] = React.useState(null);
      const renameTrimmed = renameDraft.trim();
      const renameDuplicate = renameTarget !== null && renameTrimmed !== "" && renameTrimmed !== renameTarget.currentTitle && workspaces.some((w) => w.title === renameTrimmed);
      const renameBlocked = renaming || renameTrimmed === "" || renameTarget === null || renameTrimmed === renameTarget.currentTitle || renameDuplicate;
      const closeRename = () => {
        if (renaming) return;
        setRenameTarget(null);
        setRenameError(null);
      };
      const confirmRename = () => {
        if (renameBlocked) return;
        setRenaming(true);
        setRenameError(null);
        renameWorkspace(renameTarget.workspaceId, renameTrimmed).then(() => {
          setRenaming(false);
          setRenameTarget(null);
        }).catch((reason) => {
          setRenaming(false);
          setRenameError(reason instanceof Error ? reason.message : String(reason));
        });
      };
      const [sessionRenameTarget, setSessionRenameTarget] = React.useState(null);
      const [sessionRenameDraft, setSessionRenameDraft] = React.useState("");
      const [sessionRenaming, setSessionRenaming] = React.useState(false);
      const [sessionRenameError, setSessionRenameError] = React.useState(null);
      const sessionRenameTrimmed = sessionRenameDraft.trim();
      const sessionRenameBlocked = sessionRenaming || sessionRenameTrimmed === "" || sessionRenameTarget === null;
      const closeSessionRename = () => {
        if (sessionRenaming) return;
        setSessionRenameTarget(null);
        setSessionRenameError(null);
      };
      const confirmSessionRename = () => {
        if (sessionRenameBlocked) return;
        setSessionRenaming(true);
        setSessionRenameError(null);
        renameSession(sessionRenameTarget.sessionId, sessionRenameTrimmed).then(() => {
          setSessionRenaming(false);
          setSessionRenameTarget(null);
        }).catch((reason) => {
          setSessionRenaming(false);
          setSessionRenameError(reason instanceof Error ? reason.message : String(reason));
        });
      };
      const onSessionRename = (sessionId, currentTitle) => {
        setSessionRenameTarget({ sessionId, currentTitle });
        setSessionRenameDraft(currentTitle);
        setSessionRenameError(null);
      };
      const onSessionArchive = (sessionId) => {
        archiveSession(sessionId).catch((reason) => {
          console.warn("session archive rejected:", reason);
        });
      };
      const onSessionUnarchive = (sessionId) => {
        unarchiveSession(sessionId).catch((reason) => {
          console.warn("session unarchive rejected:", reason);
        });
      };
      const onWorkspaceArchive = (workspaceId) => {
        archiveWorkspace(workspaceId).then((ids) => {
          actions.setArchivedWorkspaceIds(ids);
        }).catch((reason) => {
          console.warn("workspace archive rejected:", reason);
        });
      };
      const onWorkspaceUnarchive = (workspaceId) => {
        unarchiveWorkspace(workspaceId).then((ids) => {
          actions.setArchivedWorkspaceIds(ids);
        }).catch((reason) => {
          console.warn("workspace unarchive rejected:", reason);
        });
      };
      const [deleteTarget, setDeleteTarget] = React.useState(null);
      const [deleting, setDeleting] = React.useState(false);
      const [deleteCommittedId, setDeleteCommittedId] = React.useState(null);
      const [deleteError, setDeleteError] = React.useState(null);
      React.useEffect(() => {
        if (deleteCommittedId === null || workspaces.some((workspace) => workspace.workspaceId === deleteCommittedId)) return;
        setDeleting(false);
        setDeleteCommittedId(null);
        setDeleteTarget(null);
      }, [deleteCommittedId, workspaces]);
      const closeDelete = () => {
        if (deleting) return;
        setDeleteTarget(null);
        setDeleteError(null);
      };
      const confirmDelete = () => {
        if (deleting || deleteTarget === null) return;
        setDeleting(true);
        setDeleteCommittedId(null);
        setDeleteError(null);
        deleteWorkspace(deleteTarget.workspaceId).then(() => {
          setDeleteCommittedId(deleteTarget.workspaceId);
        }).catch((reason) => {
          setDeleting(false);
          setDeleteError(reason instanceof Error ? reason.message : String(reason));
        });
      };

      return jsxs("div", {
        className: clsx(BrowserCss.root, !wide && BrowserCss.rail),
        children: [
          jsxs("div", {
            className: BrowserCss.sectionHeader,
            children: [
              wide && jsx("span", {
                className: clsx(BrowserCss.sectionLabel, BrowserCss.wide, searchExpanded && BrowserCss.sectionLabelHidden),
                children: groupBy === "flat" ? t("section.sessions") : t("section.workspaces")
              }),
              wide && jsx("div", {
                className: clsx(BrowserCss.searchSlot, searchExpanded && BrowserCss.searchSlotExpanded),
                children: jsxs("div", {
                  ref: searchRoot,
                  className: clsx(BrowserCss.search, searchExpanded && BrowserCss.searchExpanded),
                  onClick: () => {
                    setSearchExpanded(true);
                    searchInput.current?.focus();
                  },
                  children: [
                    jsx(P.Tooltip, {
                      label: t("search"),
                      side: "bottom",
                      delayMs: 500,
                      disabled: searchExpanded,
                      children: jsx("button", {
                        type: "button",
                        className: BrowserCss.searchButton,
                        "aria-label": t("search.sessions.aria"),
                        "aria-expanded": searchExpanded,
                        onClick: () => setSearchExpanded(true),
                        children: jsx(P.IconSearchOutline16, { size: searchExpanded ? 11 : 14 })
                      })
                    }),
                    jsx("input", {
                      ref: searchInput,
                      className: BrowserCss.searchInput,
                      type: "text",
                      placeholder: t("search.placeholder"),
                      maxLength: SEARCH_QUERY_MAX_CODE_UNITS,
                      value: query,
                      tabIndex: searchExpanded ? 0 : -1,
                      onChange: (e) => setQuery(sanitizeSearchQuery(e.target.value)),
                      onKeyDown: (e) => {
                        if (e.key !== "Escape") return;
                        setQuery("");
                        setSearchExpanded(false);
                      }
                    }),
                    searchExpanded && jsx("button", {
                      type: "button",
                      className: BrowserCss.clearButton,
                      "aria-label": t("search.clear"),
                      onClick: (e) => {
                        e.stopPropagation();
                        setQuery("");
                        setSearchExpanded(false);
                      },
                      children: jsx(P.IconCloseFill14, {})
                    })
                  ]
                })
              }),
              jsxs("div", {
                className: clsx(BrowserCss.headerActions, wide && searchExpanded && BrowserCss.headerActionsHidden),
                children: [
                  wide && jsx(ViewOptionsMenu, {
                    groupBy,
                    orderBy,
                    showArchived,
                    showUnarchived,
                    onGroupPick: (mode) => actions.setGroupBy(mode),
                    onOrderPick: (mode) => actions.setOrderBy(mode),
                    onFilterPick: (kind) => {
                      if (kind === "archived") actions.setShowArchived(!showArchived);
                      else actions.setShowUnarchived(!showUnarchived);
                    },
                    t
                  }),
                  jsx(AddWorkspaceFlow, {
                    pickDirectory,
                    createWorkspace,
                    onCreated: (workspaceId) => startSession(workspaceId),
                    t
                  })
                ]
              })
            ]
          }),
          !wide && jsx("div", {
            className: BrowserCss.search,
            children: jsx(P.Tooltip, {
              label: t("search"),
              children: jsx("button", {
                type: "button",
                className: BrowserCss.searchButton,
                "aria-label": t("search.sessions.aria"),
                onClick: () => {
                  setSearchExpanded(true);
                  setSearchOnExpand(true);
                  expandSidebar();
                },
                children: jsx(P.IconSearchOutline16, { size: 18 })
              })
            })
          }),
          jsx("div", {
            className: BrowserCss.listArea,
            children: wide && (normalizedQuery !== "" ? jsx(SearchResults, {
              useSessions,
              open,
              workspaces,
              archivedSessionIds,
              filter,
              query: normalizedQuery,
              remote: remoteSearch,
              resultLimit: searchResultLimit,
              t
            }) : groupBy === "flat" ? jsx(FlatList, {
              useSessions,
              open,
              forkSession,
              onSessionRename,
              onSessionArchive,
              onSessionUnarchive,
              archivedSessionIds,
              filter,
              orderBy,
              sessionOrderByAccount,
              sessionUpdatedAtByAccount,
              syncSessionOrderAccount: actions.syncSessionOrderAccount,
              setSessionOrder: actions.setSessionOrder,
              t
            }) : jsx(SessionTree, {
              useSessions,
              onSessionRename,
              onSessionArchive,
              onSessionUnarchive,
              onWorkspaceArchive,
              onWorkspaceUnarchive,
              forkSession,
              workspaces,
              archivedSessionIds,
              archivedWorkspaceIds,
              filter,
              groupExpansion,
              setGroupExpanded: actions.setGroupExpanded,
              sessionOrderByAccount,
              sessionUpdatedAtByAccount,
              syncSessionOrderAccount: actions.syncSessionOrderAccount,
              setSessionOrder: actions.setSessionOrder,
              startSession,
              open,
              insertWorkspaceBefore,
              insertSessionBefore,
              orderBy,
              t,
              onRenameRequest: (workspaceId, currentTitle) => {
                setRenameTarget({ workspaceId, currentTitle });
                setRenameDraft(currentTitle);
                setRenameError(null);
              },
              onDeleteRequest: (workspaceId, title) => {
                setDeleteTarget({ workspaceId, title });
                setDeleteError(null);
              }
            }))
          }),
          jsxs(P.Modal, {
            open: renameTarget !== null,
            onClose: closeRename,
            closeLabel: t("close"),
            title: t("rename.workspace.title"),
            footer: jsxs(Fragment, {
              children: [
                jsx(P.Button, { variant: "outline", disabled: renaming, onClick: closeRename, children: t("cancel") }),
                jsx(P.Button, { variant: "primary", disabled: renameBlocked, onClick: confirmRename, children: t("rename") })
              ]
            }),
            children: [
              jsx("input", {
                className: BrowserCss.renameInput,
                value: renameDraft,
                "aria-label": t("field.workspaceName"),
                autoFocus: true,
                disabled: renaming,
                onFocus: (e) => e.target.select(),
                onChange: (e) => { setRenameDraft(e.target.value); setRenameError(null); },
                onCompositionStart: () => { composingRef.current = true; },
                onCompositionEnd: () => { composingRef.current = false; },
                onKeyDown: (e) => {
                  if (e.key === "Enter" && !composingRef.current) {
                    e.preventDefault();
                    confirmRename();
                  }
                }
              }),
              renameDuplicate && jsx("div", { className: BrowserCss.renameError, role: "alert", children: t("conflict.named", { name: renameTrimmed }) }),
              renameError !== null && jsx("div", { className: BrowserCss.renameError, role: "alert", children: renameError })
            ]
          }),
          jsxs(P.Modal, {
            open: sessionRenameTarget !== null,
            onClose: closeSessionRename,
            closeLabel: t("close"),
            title: t("rename.session.title"),
            footer: jsxs(Fragment, {
              children: [
                jsx(P.Button, { variant: "outline", disabled: sessionRenaming, onClick: closeSessionRename, children: t("cancel") }),
                jsx(P.Button, { variant: "primary", disabled: sessionRenameBlocked, onClick: confirmSessionRename, children: t("rename") })
              ]
            }),
            children: [
              jsx("input", {
                className: BrowserCss.renameInput,
                value: sessionRenameDraft,
                "aria-label": t("field.sessionName"),
                autoFocus: true,
                disabled: sessionRenaming,
                onFocus: (e) => e.target.select(),
                onChange: (e) => { setSessionRenameDraft(e.target.value); setSessionRenameError(null); },
                onCompositionStart: () => { composingRef.current = true; },
                onCompositionEnd: () => { composingRef.current = false; },
                onKeyDown: (e) => {
                  if (e.key === "Enter" && !composingRef.current) {
                    e.preventDefault();
                    confirmSessionRename();
                  }
                }
              }),
              sessionRenameError !== null && jsx("div", { className: BrowserCss.renameError, role: "alert", children: sessionRenameError })
            ]
          }),
          jsxs(P.Modal, {
            open: deleteTarget !== null,
            onClose: closeDelete,
            closeLabel: t("close"),
            title: t("delete.workspace"),
            ...(deleteTarget === null ? {} : { description: t("delete.desc", { name: deleteTarget.title }) }),
            footer: jsxs(Fragment, {
              children: [
                jsx(P.Button, { variant: "outline", disabled: deleting, onClick: closeDelete, children: t("cancel") }),
                jsx(P.Button, {
                  variant: "outline",
                  className: BrowserCss.deleteAction,
                  disabled: deleting,
                  onClick: confirmDelete,
                  children: t("delete.workspace")
                })
              ]
            }),
            children: [
              deleting && jsx("div", { className: BrowserCss.deleteStatus, role: "status", children: t("delete.pending") }),
              deleteError !== null && jsx("div", { className: BrowserCss.renameError, role: "alert", children: deleteError })
            ]
          })
        ]
      });
    }

    // ── 语言包（复刻官方 workspace 词典 + 本插件新增键）────────────────────
    const zh = {
      "group.ungrouped": "未分组",
      "session.new": "新会话",
      "section.workspaces": "工作区",
      "section.sessions": "会话",
      "viewOptions.label": "视图选项",
      "groupBy.label": "分组方式",
      "groupBy.workspace": "按工作区",
      "groupBy.flat": "单列表",
      "orderBy.label": "排序方式",
      "orderBy.manual": "手动排序",
      "orderBy.updated": "最近更新",
      "sessions.expand": "展开其余 {n} 个会话",
      "sessions.collapse": "收起",
      "empty.none": "暂无会话",
      "empty.noMatches": "无匹配结果",
      "workspace.add": "添加工作区",
      "search.sessions.aria": "搜索会话",
      "search.placeholder": "搜索会话…",
      "search.clear": "清除搜索",
      "search.results.aria": "搜索结果",
      "search.pending": "正在搜索会话历史…",
      "search.unavailable": "内容搜索暂不可用，仅显示名称匹配。",
      "search.noMatches": "无匹配会话",
      "search.hasMore": "仅显示前 {n} 条结果，请缩小搜索范围。",
      "menu.addWorkspace": "添加工作区…",
      "picker.loading": "正在加载工作区…",
      "conflict.named": "已存在名为“{name}”的工作区。",
      "folderError.title": "无法打开文件夹",
      "folderError.retry": "重新选择",
      "rename": "重命名",
      "rename.workspace.title": "重命名工作区",
      "rename.session.title": "重命名会话",
      "field.workspaceName": "工作区名称",
      "field.sessionName": "会话名称",
      "delete.workspace": "删除工作区",
      "delete.desc": "将把“{name}”从工作区列表中移除。文件夹与会话记录会保留，其会话将显示在“未分组”下。",
      "delete.pending": "正在删除工作区…",
      "menu.fork": "分叉会话",
      "menu.archiveSession": "归档会话",
      "sessions.count.one": "{n} 个会话",
      "sessions.count.other": "{n} 个会话",
      "actions.workspace.aria": "工作区“{name}”的操作",
      "actions.session.aria": "会话“{name}”的操作",
      "actions.newSession.aria": "在“{name}”中新建会话",
      "status.running": "进行中",
      "status.subagentsRunning.one": "{n} 个子代理运行中",
      "status.subagentsRunning.other": "{n} 个子代理运行中",
      "status.idle": "空闲",
      "status.waitingApproval": "等待审批",
      "status.planReview": "计划待审",
      "status.waitingAnswer": "等待回答",
      "status.completed": "已完成",
      "hover.created": "创建于 {time}",
      "hover.copied": "已复制",
      "date.ymd": "{y}年{m}月{d}日",
      "time.now": "刚刚",
      "time.minutes": "{n}分钟",
      "time.hours": "{n}小时",
      "time.days": "{n}天",
      "time.months": "{n}个月",
      "time.years": "{n}年",
      "time.ago": "{t}前",
      // ── 本插件新增 ──
      "filter.label": "筛选条件",
      "filter.archived": "已归档",
      "filter.unarchived": "未归档",
      "menu.unarchiveSession": "取消归档",
      "menu.archiveWorkspace": "归档工作区",
      "menu.unarchiveWorkspace": "取消归档",
      "add.path.title": "添加工作区",
      "add.path.placeholder": "输入文件夹绝对路径…",
      "add.path.confirm": "添加"
    };
    const en = {
      "group.ungrouped": "Ungrouped",
      "session.new": "New Session",
      "section.workspaces": "Workspaces",
      "section.sessions": "Sessions",
      "viewOptions.label": "View options",
      "groupBy.label": "Group by",
      "groupBy.workspace": "WorkSpace",
      "groupBy.flat": "In one list",
      "orderBy.label": "Order by",
      "orderBy.manual": "Manual",
      "orderBy.updated": "Last updated",
      "sessions.expand": "Show {n} more sessions",
      "sessions.collapse": "Show less",
      "empty.none": "No sessions yet",
      "empty.noMatches": "No matches",
      "workspace.add": "Add workspace",
      "search.sessions.aria": "Search sessions",
      "search.placeholder": "Search sessions...",
      "search.clear": "Clear search",
      "search.results.aria": "Search results",
      "search.pending": "Searching session history…",
      "search.unavailable": "Content search is temporarily unavailable. Showing name matches.",
      "search.noMatches": "No matching sessions",
      "search.hasMore": "Showing the first {n} results. Narrow your search.",
      "menu.addWorkspace": "Add workspace…",
      "picker.loading": "Loading workspaces…",
      "conflict.named": "A workspace named “{name}” already exists.",
      "folderError.title": "Couldn’t open folder",
      "folderError.retry": "Choose again",
      "rename": "Rename",
      "rename.workspace.title": "Rename workspace",
      "rename.session.title": "Rename session",
      "field.workspaceName": "Workspace name",
      "field.sessionName": "Session name",
      "delete.workspace": "Delete workspace",
      "delete.desc": "This removes “{name}” from the workspace list. The folder and session logs will be kept. Its sessions will appear under Ungrouped.",
      "delete.pending": "Deleting workspace…",
      "menu.fork": "Fork session",
      "menu.archiveSession": "Archive session",
      "sessions.count.one": "{n} session",
      "sessions.count.other": "{n} sessions",
      "actions.workspace.aria": "Workspace actions for {name}",
      "actions.session.aria": "Session actions for {name}",
      "actions.newSession.aria": "New session in {name}",
      "status.running": "Running",
      "status.subagentsRunning.one": "{n} subagent running",
      "status.subagentsRunning.other": "{n} subagents running",
      "status.idle": "Idle",
      "status.waitingApproval": "Waiting for approval",
      "status.planReview": "Plan awaiting review",
      "status.waitingAnswer": "Waiting for answer",
      "status.completed": "Completed",
      "hover.created": "Created {time}",
      "hover.copied": "Copied",
      "date.ymd": "{y}-{m}-{d}",
      "time.now": "now",
      "time.minutes": "{n}min",
      "time.hours": "{n}h",
      "time.days": "{n}d",
      "time.months": "{n}mo",
      "time.years": "{n}y",
      "time.ago": "{t} ago",
      // ── plugin additions ──
      "filter.label": "Filter",
      "filter.archived": "Archived",
      "filter.unarchived": "Not archived",
      "menu.unarchiveSession": "Unarchive",
      "menu.archiveWorkspace": "Archive workspace",
      "menu.unarchiveWorkspace": "Unarchive",
      "add.path.title": "Add workspace",
      "add.path.placeholder": "Enter the absolute folder path…",
      "add.path.confirm": "Add"
    };

    /** POST 一个工作区归档动作（archive/unarchive），返回响应体。 */
    async function postWorkspaceAction(path, workspaceId) {
      const response = await fetch(path, {
        method: "POST",
        headers: { "content-type": "application/json", "x-dsh-archive-manager": "1" },
        body: JSON.stringify({ workspaceId })
      });
      if (!response.ok) throw new Error(`workspace action failed: HTTP ${response.status}`);
      const body = await response.json();
      if (body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "workspace action failed");
      return body;
    }

    // ── 注册 ───────────────────────────────────────────────────────────────
    const inject = ["slots", "sessions", "workspaces", "locale"];

    /**
     * 允许把已归档会话作为当前会话查看。
     *
     * DSH 客户端的 WorkspaceRuntime.project() 有一条内置规则：当前会话一旦进入
     * 归档集合就强制清空选择（官方设计“归档会话无查看入口”的一部分）。这会让
     * “点击已归档会话 → 对话区立即回到空的新会话视图”。
     *
     * 本补丁（原型级，可穿透 cordis 的可追踪 Proxy）：
     *   - 包一层 WorkspaceRuntime.project：执行期间置位 suppressing 标志；
     *   - 包一层 SessionRuntime.clear：仅在 suppressing 期间、且当前会话确实
     *     在归档集合中时才跳过清空（其他来源的 clear——例如用户点“新会话”——
     *     不受影响）。
     * 效果：点击已归档会话可正常加载并阅读对话内容；归档“当前”会话时不再自动
     * 把对话区清回“新会话”（会话保持打开，在列表中作为暗色行可见）。
     * 这是私有 API 补丁（与 Host 端注册表补丁同级），随 DSH 版本钉定；插件卸载
     * 时自动还原。
     */
    function patchProjectionToAllowArchivedCurrent(ctx) {
      const workspacesSvc = ctx.get("workspaces");
      const sessionsSvc = ctx.get("sessions");
      if (workspacesSvc === undefined || sessionsSvc === undefined) return;
      const workspacesProto = Object.getPrototypeOf(workspacesSvc);
      const sessionsProto = Object.getPrototypeOf(sessionsSvc);
      if (workspacesProto === null || sessionsProto === null) return;
      if (workspacesProto.__dshArchiveManagerPatched === true) return;
      const originalProject = workspacesProto.project;
      const originalClear = sessionsProto.clear;
      if (typeof originalProject !== "function" || typeof originalClear !== "function") return;

      let suppressing = false;
      const patchedProject = function project() {
        suppressing = true;
        try {
          originalProject.call(this);
        } finally {
          suppressing = false;
        }
      };
      const patchedClear = function clear() {
        if (suppressing) {
          const current = this.list?.getSnapshot?.().current;
          if (current !== undefined && workspacesSvc.list.getSnapshot().archivedSessionIds.includes(current)) {
            return; // 投影对“已归档的当前会话”的清空 → 跳过，允许继续查看
          }
        }
        return originalClear.call(this);
      };

      workspacesProto.project = patchedProject;
      sessionsProto.clear = patchedClear;
      workspacesProto.__dshArchiveManagerPatched = true;
      ctx.effect(() => {
        return () => {
          if (workspacesProto.project === patchedProject) workspacesProto.project = originalProject;
          if (sessionsProto.clear === patchedClear) sessionsProto.clear = originalClear;
          delete workspacesProto.__dshArchiveManagerPatched;
        };
      }, "dsh-plugin-archive-manager: runtime patch (allow viewing archived sessions)");
    }

    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, { zh, en }), "dsh-plugin-archive-manager: dictionaries");
      patchProjectionToAllowArchivedCurrent(ctx);

      const searchSessions = async (query, signal) => {
        const result = await ctx.sessions.search(query, signal);
        if (!result.ok) throw new Error(result.error.message);
        return result.value;
      };

      const browserInjected = () => ({
        startSession: (workspaceId) => {
          ctx.workspaces.startSession(workspaceId);
        },
        open: (sessionId) => {
          ctx.sessions.open(sessionId);
        },
        searchSessions,
        searchResultLimit: ctx.sessions.searchResultLimit,
        renameSession: async (sessionId, title) => {
          const session = ctx.sessions.binding(sessionId)?.session;
          if (session === undefined) throw new Error(`unknown session "${sessionId}"`);
          const result = await session.rename(title);
          if (!result.ok) throw new Error(result.error.message);
        },
        forkSession: (sessionId) => {
          ctx.sessions.fork({ sessionId, increaseTitle: true }).then((childId) => {
            ctx.sessions.open(childId);
          }).catch(() => {});
        },
        renameWorkspace: async (workspaceId, title) => {
          await ctx.workspaces.rename(workspaceId, title);
        },
        deleteWorkspace: async (workspaceId) => {
          await ctx.workspaces.delete(workspaceId);
        },
        insertWorkspaceBefore: async (workspaceId, beforeWorkspaceId) => {
          await ctx.workspaces.insertBefore(workspaceId, beforeWorkspaceId);
        },
        archiveSession: async (sessionId) => {
          await ctx.workspaces.archiveSession(sessionId);
        },
        unarchiveSession: async (sessionId) => {
          const response = await fetch(UNARCHIVE_URL, {
            method: "POST",
            headers: { "content-type": "application/json", "x-dsh-archive-manager": "1" },
            body: JSON.stringify({ sessionId })
          });
          if (!response.ok) throw new Error(`unarchive failed: HTTP ${response.status}`);
          const body = await response.json();
          if (body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "unarchive failed");
        },
        fetchWorkspaceArchiveState: async () => {
          const response = await fetch(STATE_URL, {
            headers: { "x-dsh-archive-manager": "1" }
          });
          if (!response.ok) throw new Error(`workspace archive state: HTTP ${response.status}`);
          const body = await response.json();
          if (body.ok !== true) throw new Error(typeof body.error === "string" ? body.error : "failed to load workspace archive state");
          return body.archivedWorkspaceIds;
        },
        archiveWorkspace: async (workspaceId) => {
          const body = await postWorkspaceAction(WORKSPACE_ARCHIVE_URL, workspaceId);
          return body.archivedWorkspaceIds;
        },
        unarchiveWorkspace: async (workspaceId) => {
          const body = await postWorkspaceAction(WORKSPACE_UNARCHIVE_URL, workspaceId);
          return body.archivedWorkspaceIds;
        },
        insertSessionBefore: async (workspaceId, sessionId, beforeSessionId) => {
          await ctx.workspaces.insertSessionBefore(workspaceId, sessionId, beforeSessionId);
        },
        createWorkspace: (input) => ctx.workspaces.create(input),
        pickDirectory: () => ctx.workspaces.pickDirectory()
      });

      // 遮蔽官方工作区浏览区：优先级 -1 < 官方的 0，最低优先级渲染者胜出。
      ctx.slots.inject("sidebar.workspaces", () => ctx.slots.register({
        name: "sidebar.workspaces",
        priority: -1,
        store: createArchiveManagerStore(),
        inject: browserInjected,
        locale: NS
      }, WorkspaceBrowserReplacement));
    }

    exports.apply = apply;
    exports.inject = inject;
    return module.exports;
  }
});
