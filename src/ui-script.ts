// Client-side dashboard runtime for `dori ui`. Uses DOM APIs and textContent exclusively.
export const UI_SCRIPT = `(() => {
  const token = document.querySelector('meta[name="dori-token"]')?.getAttribute("content") || "";
  if (location.search.includes("token=")) history.replaceState(null, "", location.pathname);
  const $ = (id) => document.getElementById(id);
  const dash = (v) => (v === null || v === undefined || v === "" ? "-" : String(v));
  const list = (v) => (Array.isArray(v) && v.length ? v.join(", ") : "-");
  let lastLive = false, timer = null;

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

  const btn = (label, fn, cls) => el("button", { type: "button", class: cls || "act", onclick: fn }, label);
  const td = (text, cls) => el("td", cls ? { class: cls } : null, dash(text));
  const setMsg = (text, err) => { const b = $("msg"); b.textContent = text; b.className = err ? "msg err" : "msg"; };
  const setRows = (id, rows, cols) => {
    const empty = [el("tr", null, el("td", { colSpan: cols, class: "muted" }, "-"))];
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
      init.method = "POST";
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
    const res = await fetch(path, init);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "HTTP " + res.status);
    return data;
  }

  async function act(path, body) {
    try {
      await api(path, body);
      setMsg("OK " + path.replace("/api/", ""), false);
      await load(lastLive);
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
    const action = stopped ? "resume" : "stop";
    $(id).replaceChildren(
      el("span", { class: "muted" }, label + ": "),
      el("span", { class: stopped ? "warn" : "ok" }, stopped ? "stopped" : "active"),
      " ",
      btn(stopped ? "Resume" : "Stop", () => act("/api/stop", { target, action }), stopped ? "act accent" : "act"),
    );
  }

  function renderTopAndKpi(data) {
    const st = data.status || {}, rt = st.runtime, stopped = st.stopped || {};
    $("home").textContent = dash(st.home);
    $("runtime").textContent = !rt ? "-" : rt.error ? "err: " + rt.error : rt.kind + " (" + rt.source + ")";
    renderStopCtl("duty-ctl", "Duty", "duty", stopped.duty);
    renderStopCtl("loop-ctl", "Loop", "loop", stopped.loop);

    const lanes = Array.isArray(st.lanes) ? st.lanes : [], roles = st.roles || {};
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
        el("span", { class: "mono muted" }, "#" + e.index),
        el("span", { class: e.state === "held" ? "warn" : "muted" }, e.state),
        el("span", { class: "mono" }, dash(e.from)),
        el("span", { class: "preview mono" }, dash(e.preview)),
        el("span", { class: "actions" }, acts),
      ]);
    });
    const out = label ? [el("div", { class: "muted subhead" }, label), ...items] : items;
    return el("tr", { class: "subrow" }, el("td", { colSpan: 9 }, el("div", { class: "inbox-list" }, out)));
  }

  function renderLanes(data) {
    const st = data.status || {}, rows = [];
    for (const l of Array.isArray(st.lanes) ? st.lanes : []) {
      const age = typeof l.ageMinutes === "number" ? l.ageMinutes + "m" : "-";
      const cls = l.status === "ready" ? "ok" : l.status === "lost" ? "err" : l.status === "waiting" ? "warn" : "";
      rows.push(el("tr", null, [
        td(l.key, "mono strong"), td(l.status, cls), td(l.runtime, "mono"), td(l.ref, "mono"),
        td(l.machine, "mono"), td(l.model, "mono"), td(fmtLive(l.live), "mono"), td(age, "num"), td(l.queued, "num"),
      ]));
      const entries = inboxFor(data, l.key, l);
      if (entries.length) rows.push(renderInboxRow(l.key, entries, null));
    }
    for (const [role, info] of Object.entries(st.roles || {})) {
      const entries = info ? inboxFor(data, role, info) : [];
      if (entries.length) rows.push(renderInboxRow(role, entries, "role " + role + " (" + dash(info.ref) + ")"));
    }
    setRows("tb-lanes", rows, 9);
  }

  function renderFleet(data) {
    const rows = (Array.isArray(data.fleet) ? data.fleet : []).map((m) => {
      let state = m.enabled === false ? "disabled" : "configured", cls = m.enabled === false ? "muted" : "";
      if (m.online !== undefined) {
        state = m.online ? (m.eligible ? "online" : "busy: " + dash(m.reason)) : "offline: " + dash(m.reason);
        cls = m.online ? (m.eligible ? "ok" : "warn") : "err";
      }
      const load = m.load1 !== undefined && m.cores !== undefined ? Number(m.load1).toFixed(2) + "/" + m.cores : "-";
      const mem = m.memFreePct !== undefined ? m.memFreePct + "%" : "-";
      const slots = (m.activeLanes !== undefined ? m.activeLanes : "-") + "/" + dash(m.maxLanes);
      return el("tr", null, [
        td(m.name, "mono strong"), td(m.kind, "mono"), td(state, cls),
        td(load, "num"), td(mem, "num"), td(slots, "num"), td(list(m.tags), "mono muted"),
      ]);
    });
    setRows("tb-fleet", rows, 7);
  }

  function renderModelsAndNotes(data) {
    const now = Number(data.now || Date.now());
    const cdMap = new Map(((data.models && data.models.cooldowns) || []).map((c) => [c.sourceId, c]));
    setRows("tb-models", ((data.models && data.models.sources) || []).map((s) => {
      const cd = cdMap.get(s.id);
      const sec = cd ? Math.max(0, Math.ceil((cd.until - now) / 1000)) + "s " + dash(cd.reason) : "";
      const st = cd
        ? el("td", null, [el("span", { class: "warn mono" }, sec), " ",
            btn("Clear", () => act("/api/models/cooldown-clear", { id: s.id }))])
        : td(s.enabled ? "active" : "disabled", s.enabled ? "ok" : "muted");
      return el("tr", null, [
        td(s.id, "mono strong"), td(s.provider, "mono"), td(s.model, "mono"),
        td(s.reasoningEffort, "mono"), td(list(s.profiles), "mono muted"), st,
      ]);
    }), 6);
    setRows("tb-notes", (Array.isArray(data.notes) ? data.notes : []).map((n) => {
      const retire = () => act("/api/notes/retire", { id: n.id });
      const cell = n.active ? el("td", null, btn("Retire", retire)) : td("-", "muted");
      return el("tr", null, [
        td(n.id, "mono strong"), td(n.scope, "mono"), td(list(n.tags), "mono muted"),
        td(n.body), td(n.active ? "active" : "retired", n.active ? "ok" : "muted"), cell,
      ]);
    }), 6);
  }

  function renderVault(data) {
    const items = (data.vault && data.vault.items) || [], audit = (data.vault && data.vault.audit) || [];
    setRows("tb-vault", items.map((v) => el("tr", null, [
      td(v.id, "mono strong"), td(v.kind, "mono"), td(v.last4 ? "..." + v.last4 : "-", "mono"),
      td(list(v.allowedOrigins), "mono"), td(v.revoked ? "revoked" : "active", v.revoked ? "err" : "ok"),
      v.revoked ? td("-", "muted") : el("td", null, btn("Revoke", () => act("/api/vault/revoke", { id: v.id }))),
    ])), 6);
    setRows("tb-audit", audit.map((a) => el("tr", null, [
      td(fmtTime(a.at), "num muted"), td(a.itemId, "mono"), td(a.origin, "mono"),
      td(a.path, "mono"), td(a.outcome, a.outcome === "allowed" ? "ok" : "err"), td(a.reason, "muted"),
    ])), 6);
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
      setMsg("Note saved: " + id, false);
      await load(lastLive);
    } catch (e) { setMsg(e && e.message ? e.message : String(e), true); }
  });
  timer = setInterval(() => void load(false), 15000);
  void load(false);
})();`;
