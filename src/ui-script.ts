// Client-side dashboard runtime for `dori ui`. Uses DOM APIs, textContent, and DoriViz exclusively.
export const UI_SCRIPT = `const $ = (id) => document.getElementById(id), qA = (s) => document.querySelectorAll(s);
const ga = (n, k) => n?.getAttribute(k) || "", tok = ga(document.querySelector('meta[name="dori-token"]'), "content");
if (location.search.includes("token=")) history.replaceState(null, "", location.pathname);
const on = (id, ev, fn) => $(id)?.addEventListener(ev, fn), V = DoriViz, val = (id) => $(id).value.trim();
const d = (v) => (v == null || v === "" ? "-" : String(v)), N = (v) => (Array.isArray(v) ? v : []);
const L = (v) => (N(v).length ? v.join(", ") : "-"), errS = (e) => (e && e.message ? e.message : String(e));
const TKEY = "dori_ui_theme", STEP = 15000;
const LTONE = { ready: "ok", waiting: "wait", lost: "danger", running: "accent", active: "accent", working: "accent" };
let lastLive = false, lastData = null, mFilt = null, selLane = null, autoOn = true;
let lastAt = Date.now(), busy = false, cmdkOn = false, cmdkIdx = 0, cmdkItems = [];
function applyTheme(choice, save) {
  const c = choice === "light" || choice === "dark" ? choice : "system";
  if (c === "system") document.documentElement.removeAttribute("data-theme");
  else document.documentElement.setAttribute("data-theme", c);
  for (const b of qA("[data-theme-choice]")) b.setAttribute("aria-pressed", String(ga(b, "data-theme-choice") === c));
  if (save) try { localStorage.setItem(TKEY, c); } catch {} }
try { applyTheme(localStorage.getItem(TKEY) || "system", false); } catch { applyTheme("system", false); }
for (const b of qA("[data-theme-choice]"))
  b.addEventListener("click", () => applyTheme(ga(b, "data-theme-choice"), true));
function el(tag, attrs, ch) {
  const n = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k === "class") n.className = v; else if (k === "onclick") n.addEventListener("click", v);
    else if (k === "colSpan") n.colSpan = v; else if (k === "disabled") n.disabled = true;
    else n.setAttribute(k, String(v)); }
  for (const c of ch === undefined ? [] : Array.isArray(ch) ? ch : [ch])
    if (c !== null && c !== undefined) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
  return n; }
const ST = (l, t, a) => el("span", { class: "st t-" + (t || "muted"), ...(a || {}) }, d(l));
const td = (t, c) => el("td", c ? { class: c } : null, d(t)), M = (t) => td(t, "mono");
const S = (t) => td(t, "mono strong"), TS = (l, t) => el("td", null, ST(l, t));
const B = (l, f, c) => el("button", { type: "button", class: c || "act", onclick: f }, l);
const R = (cs, a) => el("tr", a || null, cs), notify = (t, e) => { setMsg(t, e); V.toast(t, e); };
const setMsg = (t, e) => {
  const b = $("msg"); if (b) { b.textContent = t; b.className = "msg mono" + (e ? " err" : ""); } };
const setPanel = (id, bd, o) => {
  $(id).classList.toggle("open", o); $(bd).classList.toggle("open", o);
  $(id).setAttribute("aria-hidden", String(!o)); };
const setTbl = (k, cnt, rows, cols, title, cmd) => {
  const c = $("cnt-" + k); if (c) c.textContent = String(cnt);
  const code = el("code", { class: "empty-cmd", onclick: () => V.copyText(cmd, "command") }, cmd);
  $("tb-" + k).replaceChildren(...(rows.length ? rows
    : [R(el("td", { colSpan: cols, class: "empty-cell" }, [el("div", { class: "empty-title" }, title), code]))])); };
const SKELS = [["lanes", 9], ["fleet", 7], ["models", 6], ["notes", 6], ["vault", 6], ["audit", 6]];
const refresh = (live) => {
  for (const [k, c] of SKELS)
    $("tb-" + k).replaceChildren(R(el("td", { colSpan: c }, el("div", { class: "skeleton" }))));
  void load(live); };
async function api(path, body) {
  const init = { headers: { "X-Dori-Ui-Token": tok } };
  if (body !== undefined) {
    init.method = "POST"; init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body); }
  const res = await fetch(path, init), data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || "HTTP " + res.status); return data; }
async function act(path, body) {
  try { await api(path, body); notify("OK " + path.replace("/api/", ""), false); await load(lastLive); }
  catch (e) { notify(errS(e), true); } }
const stopAct = (t, v) => () => act("/api/stop", { target: t, action: v ? "resume" : "stop" });
const fmtCd = (u, now, r) => Math.max(0, Math.ceil((u - now) / 1000)) + "s " + d(r);
const fmtTime = (v) => { const dt = v ? new Date(v) : null;
  return !dt ? "-" : Number.isNaN(dt.getTime()) ? d(v) : dt.toISOString().slice(5, 19).replace("T", " "); };
const fmtLive = (l) => (!l ? "-" : l.error ? "err: " + l.error : l.status + (l.shellInFront ? " (shell)" : ""));
const fmtAge = (l) => (typeof l.ageMinutes === "number" ? l.ageMinutes + "m" : "-");
const inboxFor = (dt, t, it) => (Array.isArray(it?.inbox) ? it.inbox : Array.isArray(it?.entries)
  ? it.entries : (dt?.status?.inboxes || dt?.inboxes || {})[t] || []);
const inAct = (t, a, i) => B(a, () => act("/api/inbox/action", { target: t, action: a, index: i }));
const makeInbox = (t, es) => es.map((e) => el("div", { class: "inbox-item" }, [
  el("span", { class: "mono muted" }, "#" + e.index), ST(e.state, e.state === "held" ? "wait" : "muted"),
  el("span", { class: "mono" }, d(e.from)), el("span", { class: "preview mono" }, d(e.preview)),
  el("span", { class: "actions" }, e.state === "held" ? [inAct(t, "ack", e.index), inAct(t, "resend", e.index)]
    : e.state === "queued" ? [inAct(t, "drop", e.index)] : [])]));
function renderTop(data) {
  const s = data.status || {}, rt = s.runtime, stp = s.stopped || {};
  $("home").textContent = d(s.home); V.renderBacklog(s.backlog || {});
  $("runtime").textContent = !rt ? "-" : rt.error ? "err: " + rt.error : rt.kind + " (" + rt.source + ")";
  for (const [id, lbl, t, v] of [["duty-ctl", "Duty", "duty", stp.duty], ["loop-ctl", "Loop", "loop", stp.loop]])
    $(id).replaceChildren(el("span", { class: "meta-k" }, lbl), ST(v ? "stopped" : "active", v ? "wait" : "ok"),
      B(v ? "Resume" : "Stop", stopAct(t, v)));
  const lanes = N(s.lanes), fl = N(data.fleet), notes = N(data.notes);
  let q = 0; for (const l of lanes) q += Number(l.queued || 0);
  for (const r of Object.values(s.roles || {})) if (r) q += Number(r.queued || 0);
  const pr = fl.some((m) => m.online !== undefined);
  const onl = pr ? fl.filter((m) => m.online).length : fl.filter((m) => m.enabled !== false).length;
  const ms = data.models?.sources || [], vIt = data.vault?.items || [];
  const cds = new Set((data.models?.cooldowns || []).map((c) => c.sourceId));
  for (const [id, v] of [["kpi-lanes", lanes.filter((l) => l.status !== "done" && l.status !== "lost").length],
    ["kpi-inbox", q], ["kpi-fleet", fl.length ? onl + "/" + fl.length : "0"],
    ["kpi-models", ms.filter((m) => m.enabled && !cds.has(m.id)).length],
    ["kpi-notes", notes.filter((n) => n.active).length], ["kpi-vault", vIt.filter((v) => !v.revoked).length]])
    V.animateCount($(id), String(v)); }
function renderDrawer(l) {
  $("drawer-title").textContent = d(l.key);
  const cp = (v, k) => (v ? el("span", { class: "kv-copy", onclick: () => V.copyText(String(v), k) }, String(v)) : "-");
  const kv = el("div", { class: "kv-grid" }, [["Key", d(l.key)], ["Status", ST(l.status, LTONE[l.status])],
    ["Runtime", d(l.runtime)], ["Ref", cp(l.ref, "ref")], ["Machine", l.machine || "local"], ["Model", d(l.model)],
    ["CWD", cp(l.cwd, "cwd")], ["Age", fmtAge(l)], ["Nudges", d(l.nudges)], ["Live", fmtLive(l.live)]]
    .flatMap(([k, v]) => [el("div", { class: "kv-k" }, k), el("div", { class: "kv-v" }, v)]));
  const ll = l.lastLog, es = inboxFor(lastData, l.key, l);
  const txt = ll ? fmtTime(ll.at) + " [" + d(ll.kind) + "] " + d(ll.text) : "No recent log output.";
  $("drawer-body").replaceChildren(kv, el("pre", { class: "drawer-log" }, txt),
    ...(es.length ? [el("div", { class: "inbox-list" }, makeInbox(l.key, es))] : [])); }
function setDrawer(key) {
  if (!key) { if (!selLane && !$("drawer").classList.contains("open")) return; selLane = null; } else {
    const lane = N(lastData?.status?.lanes).find((l) => l.key === key);
    if (!lane) return; selLane = key; renderDrawer(lane); }
  setPanel("drawer", "drawer-backdrop", Boolean(selLane));
  if (lastData) { renderLanes(lastData); renderTopo(lastData); } }
function renderTopo(data) {
  V.renderMesh(data, mFilt ? { type: "machine", value: mFilt } : null, (sel) => {
    if (!sel) return;
    if (sel.type === "machine") { mFilt = mFilt === sel.value ? null : sel.value; renderLanes(data); renderTopo(data); }
    else if (sel.type === "lane") setDrawer(sel.value); });
  V.renderTermFeed(data); }
function renderLanes(data) {
  const s = data.status || {}, all = N(s.lanes), rows = [];
  const lanes = mFilt ? all.filter((l) => (l.machine || "local") === mFilt) : all;
  const sub = (ns) => R(el("td", { colSpan: 9 }, el("div", { class: "inbox-list" }, ns)), { class: "subrow" });
  for (const l of lanes) {
    rows.push(R([S(l.key), TS(l.status, LTONE[l.status]), M(l.runtime), M(l.ref), M(l.machine || "local"),
      M(l.model), M(fmtLive(l.live)), td(fmtAge(l), "num"), td(l.queued, "num")],
      { class: l.key === selLane ? "lane-row is-selected" : "lane-row", onclick: () => setDrawer(l.key) }));
    const es = inboxFor(data, l.key, l); if (es.length) rows.push(sub(makeInbox(l.key, es)));
  }
  if (!mFilt) for (const [role, info] of Object.entries(s.roles || {})) {
    const es = info ? inboxFor(data, role, info) : [];
    if (es.length) rows.push(sub([el("div", { class: "muted subhead" },
      "role " + role + " (" + d(info.ref) + ")"), ...makeInbox(role, es)]));
  }
  setTbl("lanes", mFilt ? lanes.length + "/" + all.length : all.length, rows, 9,
    mFilt ? "No lanes on " + mFilt : "No active lanes", "dori start <key> --brief <file>"); }
function renderFleet(data) {
  const fl = N(data.fleet);
  const bar = (ok, p, t, tn) => (ok ? el("td", { class: "num" }, V.meterBar(p, t, tn)) : td(t, "num"));
  setTbl("fleet", fl.length, fl.map((m) => {
    const onl = m.online !== undefined, rL = m.load1 !== undefined && m.cores ? m.load1 / m.cores : null;
    const rS = m.activeLanes !== undefined && m.maxLanes ? m.activeLanes / m.maxLanes : null;
    const lbl = onl ? (m.online ? (m.eligible ? "online" : "busy: " + d(m.reason)) : "offline: " + d(m.reason))
      : (m.enabled === false ? "disabled" : "configured");
    const tone = onl ? (m.online ? (m.eligible ? "ok" : "wait") : "danger") : "muted";
    const sTxt = (m.activeLanes !== undefined ? m.activeLanes : "-") + "/" + d(m.maxLanes);
    return R([S(m.name), M(m.kind), TS(lbl, tone),
      bar(rL !== null, (rL || 0) * 100, rL !== null ? Number(m.load1).toFixed(2) + "/" + m.cores : "-",
        rL >= 0.9 ? "err" : rL >= 0.7 ? "warn" : "ok"),
      bar(m.memFreePct !== undefined, m.memFreePct || 0, m.memFreePct !== undefined ? m.memFreePct + "%" : "-",
        m.memFreePct <= 15 ? "err" : m.memFreePct <= 30 ? "warn" : "ok"),
      bar(rS !== null, (rS || 0) * 100, sTxt, rS >= 1 ? "err" : rS >= 0.75 ? "warn" : "accent"),
      td(L(m.tags), "mono muted")]);
  }), 7, "No machines registered", "dori fleet add <name> --kind ssh --host <host>"); }
function renderRest(data) {
  const now = Number(data.now || Date.now()), srcs = data.models?.sources || [];
  const cds = new Map((data.models?.cooldowns || []).map((c) => [c.sourceId, c]));
  setTbl("models", srcs.length, srcs.map((s) => {
    const cd = cds.get(s.id);
    const cell = cd ? el("td", null, [ST(fmtCd(cd.until, now, cd.reason), "wait",
      { "data-cd-until": String(cd.until), "data-cd-reason": d(cd.reason) }), " ",
      B("Clear", () => act("/api/models/cooldown-clear", { id: s.id }))])
      : TS(s.enabled ? "active" : "disabled", s.enabled ? "ok" : "muted");
    return R([S(s.id), M(s.provider), M(s.model), M(s.reasoningEffort), td(L(s.profiles), "mono muted"), cell]);
  }), 6, "No BYOM sources configured", "dori model add <id> --provider <p> --model <m>");
  const notes = N(data.notes), vIt = data.vault?.items || [], aud = data.vault?.audit || [];
  setTbl("notes", notes.length, notes.map((n) => R([S(n.id), M(n.scope), td(L(n.tags), "mono muted"), td(n.body),
    TS(n.active ? "active" : "retired", n.active ? "ok" : "muted"),
    n.active ? el("td", null, B("Retire", () => act("/api/notes/retire", { id: n.id }))) : td("-", "muted")])),
    6, "No memory notes yet", "dori note add <id> <body>");
  setTbl("vault", vIt.length, vIt.map((v) => R([S(v.id), M(v.kind), M(v.last4 ? "..." + v.last4 : "-"),
    M(L(v.allowedOrigins)), TS(v.revoked ? "revoked" : "active", v.revoked ? "danger" : "ok"),
    v.revoked ? td("-", "muted") : el("td", null, B("Revoke", () => act("/api/vault/revoke", { id: v.id })))])),
    6, "No vault secrets stored", "dori vault add <id> --origin https://api.example.com");
  setTbl("audit", aud.length, aud.map((a) => R([td(fmtTime(a.at), "num muted"), M(a.itemId), M(a.origin),
    M(a.path), TS(a.outcome, a.outcome === "allowed" ? "ok" : "danger"), td(a.reason, "muted")])),
    6, "No vault access events recorded", "dori vault audit"); }
function renderCmdk() {
  const stp = lastData?.status?.stopped || {}, q = val("cmdk-input").toLowerCase();
  const all = [{ l: "Live probe", h: "p", r: () => refresh(true) },
    { l: "Refresh now", h: "r", r: () => refresh(false) },
    ...[["Auto", "system"], ["Light", "light"], ["Dark", "dark"]]
      .map(([n, v]) => ({ l: "Theme: " + n, r: () => applyTheme(v, true) })),
    { l: (stp.duty ? "Resume" : "Stop") + " Duty", r: stopAct("duty", stp.duty) },
    { l: (stp.loop ? "Resume" : "Stop") + " Loop", r: stopAct("loop", stp.loop) },
    ...[["Topology", "sec-topo"], ["Lanes", "sec-lanes"], ["Fleet", "sec-fleet"], ["Models", "sec-models"],
      ["Notes", "sec-notes"], ["Vault", "sec-vault"]]
      .map(([n, id]) => ({ l: "Jump: " + n, r: () => $(id)?.scrollIntoView({ behavior: "smooth" }) }))];
  cmdkItems = all.filter((c) => !q || c.l.toLowerCase().includes(q));
  if (cmdkIdx >= cmdkItems.length) cmdkIdx = 0;
  $("cmdk-list").replaceChildren(...cmdkItems.map((c, i) => el("button", { type: "button",
    class: i === cmdkIdx ? "cmdk-item is-active" : "cmdk-item", onclick: () => { setCmdk(false); c.r(); } },
    [el("span", null, c.l), c.h ? el("kbd", { class: "cmdk-hint" }, c.h) : null]))); }
function setCmdk(open) {
  if (open === cmdkOn) return; cmdkOn = open; setPanel("cmdk", "cmdk-backdrop", open);
  if (open) { cmdkIdx = 0; $("cmdk-input").value = ""; renderCmdk(); $("cmdk-input").focus(); } }
async function load(live) {
  lastLive = Boolean(live); busy = true;
  try {
    const data = await api(live ? "/api/overview?live=1" : "/api/overview"); lastData = data; lastAt = Date.now();
    renderTop(data); renderTopo(data); renderLanes(data); renderFleet(data); renderRest(data);
    if (selLane) { const lane = N(data.status?.lanes).find((l) => l.key === selLane);
      if (lane) renderDrawer(lane); else setDrawer(null); }
    setMsg("Updated " + fmtTime(data.now || Date.now()) + (live ? " (live)" : ""), false);
  } catch (e) { notify(errS(e), true); } finally { busy = false; } }
on("btn-refresh", "click", () => refresh(false)); on("btn-probe", "click", () => refresh(true));
on("btn-cmdk", "click", () => setCmdk(true)); on("cmdk-backdrop", "click", () => setCmdk(false));
on("cmdk-input", "input", () => { cmdkIdx = 0; renderCmdk(); });
on("drawer-close", "click", () => setDrawer(null)); on("drawer-backdrop", "click", () => setDrawer(null));
on("mesh-filter-reset", "click", () => {
  mFilt = null; if (lastData) { renderLanes(lastData); renderTopo(lastData); } });
on("auto-refresh", "change", (ev) => {
  autoOn = Boolean(ev.target.checked); lastAt = Date.now();
  if (!autoOn && $("refresh-rail")) $("refresh-rail").style.width = "0%"; });
on("note-form", "submit", async (ev) => {
  ev.preventDefault();
  const id = val("note-id"), scope = val("note-scope"), body = val("note-body");
  const tags = $("note-tags").value.split(",").map((t) => t.trim()).filter(Boolean);
  try {
    await api("/api/notes/add", { id, body, ...(scope ? { scope } : {}), ...(tags.length ? { tags } : {}) });
    for (const k of ["id", "tags", "body"]) $("note-" + k).value = "";
    notify("Note saved: " + id, false); await load(lastLive);
  } catch (e) { notify(errS(e), true); } });
document.addEventListener("keydown", (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); setCmdk(!cmdkOn); return; }
  if (ev.key === "Escape") { if (cmdkOn) setCmdk(false); else setDrawer(null); return; }
  if (cmdkOn) {
    if ((ev.key === "ArrowDown" || ev.key === "ArrowUp") && cmdkItems.length) {
      ev.preventDefault();
      cmdkIdx = (cmdkIdx + (ev.key === "ArrowDown" ? 1 : cmdkItems.length - 1)) % cmdkItems.length; renderCmdk();
    } else if (ev.key === "Enter" && cmdkItems[cmdkIdx]) {
      ev.preventDefault(); const fn = cmdkItems[cmdkIdx].r; setCmdk(false); fn();
    } return; }
  const tag = ev.target?.tagName || "";
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || ev.metaKey || ev.ctrlKey || ev.altKey) return;
  if (ev.key === "/") { ev.preventDefault(); setCmdk(true); }
  else if (ev.key === "r") { ev.preventDefault(); refresh(false); }
  else if (ev.key === "p") { ev.preventDefault(); refresh(true); } });
setInterval(() => {
  const now = Date.now(), r = $("refresh-rail"), elp = now - lastAt;
  for (const n of qA("[data-cd-until]"))
    n.textContent = fmtCd(Number(ga(n, "data-cd-until")), now, ga(n, "data-cd-reason"));
  if (r) r.style.width = autoOn ? Math.min(100, (elp / STEP) * 100).toFixed(1) + "%" : "0%";
  if (autoOn && elp >= STEP && !busy) void load(false);
}, 1000);
void load(false);`;
