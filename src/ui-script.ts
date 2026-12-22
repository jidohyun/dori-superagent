// Client-side dashboard runtime for `dori ui`. Uses DOM APIs and textContent exclusively.
export const UI_SCRIPT = `(() => {
  const token = document.querySelector('meta[name="dori-token"]')?.getAttribute("content") || "";
  if (location.search.includes("token=")) history.replaceState(null, "", location.pathname);
  const $ = (id) => document.getElementById(id);
  const dash = (v) => (v === null || v === undefined || v === "" ? "-" : String(v));
  const list = (v) => (Array.isArray(v) && v.length ? v.join(", ") : "-");
  const THEME_KEY = "dori_ui_theme";
  let lastLive = false, timer = null;

  function applyTheme(choice, save) {
    const c = choice === "light" || choice === "dark" ? choice : "system";
    if (c === "system") document.documentElement.removeAttribute("data-theme");
    else document.documentElement.setAttribute("data-theme", c);
    for (const b of document.querySelectorAll("[data-theme-choice]")) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-theme-choice") === c));
    }
    if (save) { try { localStorage.setItem(THEME_KEY, c); } catch {} }
  }
  let initTheme = "system";
  try { initTheme = localStorage.getItem(THEME_KEY) || "system"; } catch {}
  applyTheme(initTheme, false);
  for (const b of document.querySelectorAll("[data-theme-choice]")) {
    b.addEventListener("click", () => applyTheme(b.getAttribute("data-theme-choice"), true));
  }

  function el(tag, attrs, children) {
    const n = document.createElement(tag);
    if (attrs) {
      for (const [k, v] of Object.entries(attrs)) {
        if (v === undefined || v === null || v === false) continue;
        if (k === "class") n.className = v;
        else if (k === "onclick") n.addEventListener("click", v);
        else if (k === "colSpan") n.colSpan = v;
        else if (k === "disabled") n.disabled = true;
        else n.setAttribute(k, String(v));
      }
    }
    for (const c of children === undefined ? [] : Array.isArray(children) ? children : [children]) {
      if (c !== null && c !== undefined) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return n;
  }

  const st = (label, tone) => el("span", { class: "st t-" + (tone || "muted") }, dash(label));
  const tdSt = (label, tone) => el("td", null, st(label, tone));
  const btn = (label, fn, cls) => el("button", { type: "button", class: cls || "act", onclick: fn }, label);
  const td = (text, cls) => el("td", cls ? { class: cls } : null, dash(text));
  const setCnt = (id, n) => { const x = $(id); if (x) x.textContent = String(n); };
  const setMsg = (text, err) => {
    const b = $("msg");
    if (b) { b.textContent = text; b.className = err ? "msg mono err" : "msg mono"; }
  };
  const setRows = (id, rows, cols, title, cmd) => {
    const empty = [el("tr", null, el("td", { colSpan: cols, class: "empty-cell" }, [
      el("div", { class: "empty-title" }, title), el("code", { class: "empty-cmd" }, cmd),
    ]))];
    $(id).replaceChildren(...(rows.length ? rows : empty));
  };
  const showSkeletons = () => {
    for (const [id, cols] of [["tb-lanes", 9], ["tb-fleet", 7], ["tb-models", 6],
      ["tb-notes", 6], ["tb-vault", 6], ["tb-audit", 6]]) {
      $(id).replaceChildren(el("tr", null, el("td", { colSpan: cols }, el("div", { class: "skeleton" }))));
    }
  };

  async function api(path, body) {
    const init = { headers: { "X-Dori-Ui-Token": token } };
    if (body !== undefined) {
      init.method = "POST"; init.headers["Content-Type"] = "application/json"; init.body = JSON.stringify(body);
    }
    const res = await fetch(path, init);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "HTTP " + res.status);
    return data;
  }
  async function act(path, body) {
    try {
      await api(path, body); setMsg("OK " + path.replace("/api/", ""), false); await load(lastLive);
    } catch (e) { setMsg(e && e.message ? e.message : String(e), true); }
  }
  const fmtTime = (v) => {
    if (!v) return "-";
    const d = new Date(v);
    return Number.isNaN(d.getTime()) ? dash(v) : d.toISOString().slice(5, 19).replace("T", " ");
  };
  const fmtLive = (l) => (!l ? "-" : l.error ? "err: " + l.error : l.status + (l.shellInFront ? " (shell)" : ""));
  const inboxFor = (data, target, item) => {
    if (item && Array.isArray(item.inbox)) return item.inbox;
    if (item && Array.isArray(item.entries)) return item.entries;
    const bag = (data.status && data.status.inboxes) || data.inboxes;
    return bag && Array.isArray(bag[target]) ? bag[target] : [];
  };
  function renderStopCtl(id, label, target, stopped) {
    $(id).replaceChildren(
      el("span", { class: "meta-k" }, label),
      st(stopped ? "stopped" : "active", stopped ? "wait" : "ok"),
      btn(stopped ? "Resume" : "Stop", () => act("/api/stop", { target, action: stopped ? "resume" : "stop" }), "act"),
    );
  }
  function renderTopAndKpi(data) {
    const status = data.status || {}, rt = status.runtime, stopped = status.stopped || {};
    $("home").textContent = dash(status.home);
    $("runtime").textContent = !rt ? "-" : rt.error ? "err: " + rt.error : rt.kind + " (" + rt.source + ")";
    renderStopCtl("duty-ctl", "Duty", "duty", stopped.duty);
    renderStopCtl("loop-ctl", "Loop", "loop", stopped.loop);
    const lanes = Array.isArray(status.lanes) ? status.lanes : [], roles = status.roles || {};
    let queued = 0;
    for (const l of lanes) queued += Number(l.queued || 0);
    for (const r of Object.values(roles)) if (r) queued += Number(r.queued || 0);
    const fleet = Array.isArray(data.fleet) ? data.fleet : [];
    const probed = fleet.some((m) => m.online !== undefined);
    const online = probed ? fleet.filter((m) => m.online).length : fleet.filter((m) => m.enabled !== false).length;
    const models = (data.models && data.models.sources) || [];
    const cdSet = new Set(((data.models && data.models.cooldowns) || []).map((c) => c.sourceId));
    const notes = Array.isArray(data.notes) ? data.notes : [];
    const vaultItems = (data.vault && data.vault.items) || [];
    $("kpi-lanes").textContent = String(lanes.filter((l) => l.status !== "done" && l.status !== "lost").length);
    $("kpi-inbox").textContent = String(queued);
    $("kpi-fleet").textContent = fleet.length ? online + "/" + fleet.length : "0";
    $("kpi-models").textContent = String(models.filter((m) => m.enabled && !cdSet.has(m.id)).length);
    $("kpi-notes").textContent = String(notes.filter((n) => n.active).length);
    $("kpi-vault").textContent = String(vaultItems.filter((v) => !v.revoked).length);
  }
  function renderInboxRow(target, entries, label) {
    const items = entries.map((e) => {
      const acts = [];
      if (e.state === "held") {
        acts.push(btn("ack", () => act("/api/inbox/action", { target, action: "ack", index: e.index })));
        acts.push(btn("resend", () => act("/api/inbox/action", { target, action: "resend", index: e.index })));
      }
      if (e.state === "queued") {
        acts.push(btn("drop", () => act("/api/inbox/action", { target, action: "drop", index: e.index })));
      }
      return el("div", { class: "inbox-item" }, [
        el("span", { class: "mono muted" }, "#" + e.index), st(e.state, e.state === "held" ? "wait" : "muted"),
        el("span", { class: "mono" }, dash(e.from)), el("span", { class: "preview mono" }, dash(e.preview)),
        el("span", { class: "actions" }, acts),
      ]);
    });
    const out = label ? [el("div", { class: "muted subhead" }, label), ...items] : items;
    return el("tr", { class: "subrow" }, el("td", { colSpan: 9 }, el("div", { class: "inbox-list" }, out)));
  }
  const laneTone = (s) => (s === "ready" ? "ok" : s === "waiting" ? "wait"
    : s === "lost" ? "danger" : s === "running" || s === "active" ? "accent" : "muted");
  function renderLanes(data) {
    const status = data.status || {}, lanes = Array.isArray(status.lanes) ? status.lanes : [], rows = [];
    setCnt("cnt-lanes", lanes.length);
    for (const l of lanes) {
      const age = typeof l.ageMinutes === "number" ? l.ageMinutes + "m" : "-";
      rows.push(el("tr", null, [
        td(l.key, "mono strong"), tdSt(l.status, laneTone(l.status)), td(l.runtime, "mono"), td(l.ref, "mono"),
        td(l.machine, "mono"), td(l.model, "mono"), td(fmtLive(l.live), "mono"), td(age, "num"), td(l.queued, "num"),
      ]));
      const entries = inboxFor(data, l.key, l);
      if (entries.length) rows.push(renderInboxRow(l.key, entries, null));
    }
    for (const [role, info] of Object.entries(status.roles || {})) {
      const entries = info ? inboxFor(data, role, info) : [];
      if (entries.length) rows.push(renderInboxRow(role, entries, "role " + role + " (" + dash(info.ref) + ")"));
    }
    setRows("tb-lanes", rows, 9, "No active lanes", "dori start <key> --brief <file>");
  }
  function renderFleet(data) {
    const fleet = Array.isArray(data.fleet) ? data.fleet : [];
    setCnt("cnt-fleet", fleet.length);
    const rows = fleet.map((m) => {
      let label = m.enabled === false ? "disabled" : "configured", tone = "muted";
      if (m.online !== undefined) {
        label = m.online ? (m.eligible ? "online" : "busy: " + dash(m.reason)) : "offline: " + dash(m.reason);
        tone = m.online ? (m.eligible ? "ok" : "wait") : "danger";
      }
      const load = m.load1 !== undefined && m.cores !== undefined ? Number(m.load1).toFixed(2) + "/" + m.cores : "-";
      const mem = m.memFreePct !== undefined ? m.memFreePct + "%" : "-";
      const slots = (m.activeLanes !== undefined ? m.activeLanes : "-") + "/" + dash(m.maxLanes);
      return el("tr", null, [
        td(m.name, "mono strong"), td(m.kind, "mono"), tdSt(label, tone),
        td(load, "num"), td(mem, "num"), td(slots, "num"), td(list(m.tags), "mono muted"),
      ]);
    });
    setRows("tb-fleet", rows, 7, "No machines registered", "dori fleet add <name> --kind ssh --host <host>");
  }
  function renderModelsAndNotes(data) {
    const now = Number(data.now || Date.now()), sources = (data.models && data.models.sources) || [];
    const cdMap = new Map(((data.models && data.models.cooldowns) || []).map((c) => [c.sourceId, c]));
    setCnt("cnt-models", sources.length);
    setRows("tb-models", sources.map((s) => {
      const cd = cdMap.get(s.id);
      const sec = cd ? Math.max(0, Math.ceil((cd.until - now) / 1000)) + "s " + dash(cd.reason) : "";
      const cell = cd
        ? el("td", null, [st(sec, "wait"), " ", btn("Clear", () => act("/api/models/cooldown-clear", { id: s.id }))])
        : tdSt(s.enabled ? "active" : "disabled", s.enabled ? "ok" : "muted");
      return el("tr", null, [
        td(s.id, "mono strong"), td(s.provider, "mono"), td(s.model, "mono"),
        td(s.reasoningEffort, "mono"), td(list(s.profiles), "mono muted"), cell,
      ]);
    }), 6, "No BYOM sources configured", "dori model add <id> --provider <p> --model <m>");
    const notes = Array.isArray(data.notes) ? data.notes : [];
    setCnt("cnt-notes", notes.length);
    setRows("tb-notes", notes.map((n) => el("tr", null, [
      td(n.id, "mono strong"), td(n.scope, "mono"), td(list(n.tags), "mono muted"), td(n.body),
      tdSt(n.active ? "active" : "retired", n.active ? "ok" : "muted"),
      n.active ? el("td", null, btn("Retire", () => act("/api/notes/retire", { id: n.id }))) : td("-", "muted"),
    ])), 6, "No memory notes yet", "Add a note above or run: dori note add <id> <body>");
  }
  function renderVault(data) {
    const items = (data.vault && data.vault.items) || [], audit = (data.vault && data.vault.audit) || [];
    setCnt("cnt-vault", items.length); setCnt("cnt-audit", audit.length);
    setRows("tb-vault", items.map((v) => el("tr", null, [
      td(v.id, "mono strong"), td(v.kind, "mono"), td(v.last4 ? "..." + v.last4 : "-", "mono"),
      td(list(v.allowedOrigins), "mono"), tdSt(v.revoked ? "revoked" : "active", v.revoked ? "danger" : "ok"),
      v.revoked ? td("-", "muted") : el("td", null, btn("Revoke", () => act("/api/vault/revoke", { id: v.id }))),
    ])), 6, "No vault secrets stored", "dori vault add <id> --origin https://api.example.com");
    setRows("tb-audit", audit.map((a) => el("tr", null, [
      td(fmtTime(a.at), "num muted"), td(a.itemId, "mono"), td(a.origin, "mono"), td(a.path, "mono"),
      tdSt(a.outcome, a.outcome === "allowed" ? "ok" : "danger"), td(a.reason, "muted"),
    ])), 6, "No vault access events recorded", "Vault proxy reads appear here automatically.");
  }
  async function load(live) {
    lastLive = Boolean(live);
    try {
      const data = await api(live ? "/api/overview?live=1" : "/api/overview");
      renderTopAndKpi(data); renderLanes(data); renderFleet(data); renderModelsAndNotes(data); renderVault(data);
      setMsg("Updated " + fmtTime(data.now || Date.now()) + (live ? " (live)" : ""), false);
    } catch (e) { setMsg(e && e.message ? e.message : String(e), true); }
  }
  $("btn-refresh").addEventListener("click", () => { showSkeletons(); void load(false); });
  $("btn-probe").addEventListener("click", () => { showSkeletons(); void load(true); });
  $("auto-refresh").addEventListener("change", (ev) => {
    if (timer) clearInterval(timer);
    timer = ev.target.checked ? setInterval(() => void load(false), 15000) : null;
  });
  $("note-form").addEventListener("submit", async (ev) => {
    ev.preventDefault();
    const id = $("note-id").value.trim(), scope = $("note-scope").value.trim(), body = $("note-body").value.trim();
    const tags = $("note-tags").value.split(",").map((t) => t.trim()).filter(Boolean);
    try {
      await api("/api/notes/add", { id, body, ...(scope ? { scope } : {}), ...(tags.length ? { tags } : {}) });
      $("note-id").value = ""; $("note-tags").value = ""; $("note-body").value = "";
      setMsg("Note saved: " + id, false); await load(lastLive);
    } catch (e) { setMsg(e && e.message ? e.message : String(e), true); }
  });
  timer = setInterval(() => void load(false), 15000);
  void load(false);
})();`;
