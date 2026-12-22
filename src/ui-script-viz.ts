// DOM and SVG visualization helpers for `dori ui`. Uses DOM/SVG APIs and textContent exclusively.
export const UI_VIZ_SCRIPT = `const DoriViz = (() => {
  const NS = "http://www.w3.org/2000/svg", $ = (id) => document.getElementById(id), anims = new WeakMap();
  const reduced = () => Boolean(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);
  const trunc = (s, n) => {
    const v = s == null ? "" : String(s);
    return v.length > n ? v.slice(0, Math.max(1, n - 2)) + ".." : v;
  };
  const el = (tag, cls, kids) => {
    const n = document.createElement(tag);
    if (cls) n.className = cls;
    for (const c of kids === undefined ? [] : Array.isArray(kids) ? kids : [kids]) {
      if (c != null) n.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    }
    return n;
  };
  const svgEl = (tag, attrs, text) => {
    const n = document.createElementNS(NS, tag);
    if (attrs) for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, String(v));
    if (text !== undefined) n.textContent = String(text);
    return n;
  };
  const toneVar = (t) => (t === "ok" ? "var(--ok)" : t === "wait" ? "var(--wait)" : t === "danger" ? "var(--danger)"
    : t === "accent" ? "var(--accent)" : t === "omo" ? "var(--omo)" : "var(--ink-3)");
  const laneTone = (s) => (s === "ready" ? "ok" : s === "waiting" ? "wait" : s === "lost" ? "danger"
    : s === "working" || s === "running" || s === "active" ? "accent" : "muted");
  const isOpen = (l) => l && l.status !== "done" && l.status !== "lost";
  const toMs = (v) => (typeof v === "number" && Number.isFinite(v) ? v
    : typeof v === "string" && !Number.isNaN(Date.parse(v)) ? Date.parse(v) : 0);
  const fmtClock = (ms) => {
    const d = ms ? new Date(ms) : null;
    return !d || Number.isNaN(d.getTime()) ? "--:--:--" : d.toISOString().slice(11, 19);
  };
  const wirePath = (x1, y1, x2, y2) => {
    const mx = Math.round((x1 + x2) / 2);
    return "M" + x1 + " " + y1 + " C" + mx + " " + y1 + " " + mx + " " + y2 + " " + x2 + " " + y2;
  };
  const meshBox = (x, y, w, h, tone, title, sub, opts) => {
    const o = opts || {}, sqY = y + (h >= 50 ? 12 : h >= 42 ? 11 : 9), subY = y + (h >= 50 ? 38 : h >= 42 ? 33 : 30);
    const g = svgEl("g", { class: "mesh-node" + (o.active ? " is-active" : ""), opacity: o.dim ? "0.38" : null });
    g.appendChild(svgEl("rect", { class: "mesh-box", x, y, width: w, height: h, "stroke-dasharray": o.dash || null }));
    g.appendChild(svgEl("rect", { x: x + 10, y: sqY, width: 8, height: 8, fill: toneVar(tone) }));
    g.appendChild(svgEl("text", { class: "mesh-label", x: x + 24, y: sqY + 8 }, trunc(title, w > 150 ? 19 : 17)));
    g.appendChild(svgEl("text", { class: "mesh-sub", x: x + 10, y: subY }, trunc(sub, w > 150 ? 23 : 20)));
    if (o.onClick) g.addEventListener("click", o.onClick);
    return g;
  };
  const termRow = (ts, tag, msg, cls) => el("div", "term-line", [
    el("span", "term-ts", ts + " "), el("span", "term-tag", tag + " "), el("span", cls || "", msg),
  ]);
  function toast(text, isErr) {
    const box = $("toasts");
    if (!box) return;
    while (box.children.length >= 4 && box.firstElementChild) box.removeChild(box.firstElementChild);
    const node = el("div", isErr ? "toast err" : "toast", String(text || ""));
    box.appendChild(node);
    setTimeout(() => { if (node.parentNode) node.parentNode.removeChild(node); }, 2600);
  }
  function copyText(text, label) {
    const val = text == null ? "" : String(text);
    try {
      const p = navigator.clipboard && navigator.clipboard.writeText && navigator.clipboard.writeText(val);
      if (p && p.catch) p.catch(() => {});
    } catch {}
    toast("Copied " + (label || val), false);
  }
  function meterBar(pct, text, tone) {
    const raw = Number(pct), clamped = Number.isFinite(raw) ? Math.max(0, Math.min(100, Math.round(raw))) : 0;
    const tCls = tone === "warn" || tone === "err" || tone === "accent" ? " is-" + tone : "";
    const fill = el("span", "meter-fill" + tCls);
    fill.style.width = clamped + "%";
    const lbl = text == null || text === "" ? "-" : String(text);
    return el("span", "meter-wrap", [el("span", "meter", [fill]), el("span", "num", lbl)]);
  }
  function animateCount(elNode, nextStr) {
    if (!elNode) return;
    const prevId = anims.get(elNode);
    if (prevId !== undefined) { cancelAnimationFrame(prevId); anims.delete(elNode); }
    const next = nextStr == null ? "" : String(nextStr), prev = (elNode.textContent || "").trim();
    const isInt = /^[0-9]+$/.test(prev) && /^[0-9]+$/.test(next), from = Number(prev), to = Number(next);
    if (!isInt || from === to || reduced() || typeof requestAnimationFrame !== "function") {
      elNode.textContent = next; return;
    }
    const start = performance.now();
    const step = (now) => {
      const t = Math.min(1, (now - start) / 260), eased = 1 - (1 - t) * (1 - t) * (1 - t);
      elNode.textContent = String(Math.round(from + (to - from) * eased));
      if (t < 1) anims.set(elNode, requestAnimationFrame(step));
      else { anims.delete(elNode); elNode.textContent = next; }
    };
    anims.set(elNode, requestAnimationFrame(step));
  }
  const BUCKETS = [["running", "accent"], ["open", "muted"], ["decide", "wait"], ["done", "ok"], ["dropped", "danger"]];
  function renderBacklog(backlog) {
    const bar = $("backlog-bar"), legend = $("backlog-legend"), b = backlog || {};
    if (!bar && !legend) return;
    let total = 0;
    for (const [k] of BUCKETS) total += Math.max(0, Number(b[k] || 0));
    if (bar) {
      const segs = [];
      for (const [k] of BUCKETS) {
        const v = Math.max(0, Number(b[k] || 0));
        if (!v || !total) continue;
        const seg = el("span", "backlog-seg seg-" + k);
        seg.style.width = ((v / total) * 100).toFixed(2) + "%";
        seg.setAttribute("title", k + ": " + v); segs.push(seg);
      }
      bar.replaceChildren(el("div", "backlog-track", segs));
    }
    if (legend) {
      if (!total) { legend.replaceChildren(el("span", "muted mono", "Backlog clear")); return; }
      legend.replaceChildren(...BUCKETS.map(([k, tone]) => {
        const v = Math.max(0, Number(b[k] || 0));
        return el("span", "st t-" + tone + " mono" + (v ? "" : " muted"), k + " " + v);
      }));
    }
  }
  function renderMesh(data, activeFilter, onSelect) {
    const svg = $("mesh-svg"), meta = $("mesh-meta"), resetBtn = $("mesh-filter-reset");
    if (!svg) return;
    const status = (data && data.status) || {}, rt = status.runtime || {};
    const openLanes = (Array.isArray(status.lanes) ? status.lanes : []).filter(isOpen);
    const fleet = Array.isArray(data && data.fleet) ? data.fleet : [], byM = new Map();
    for (const l of openLanes) { const mk = l.machine || "local"; byM.set(mk, (byM.get(mk) || 0) + 1); }
    const localDef = { name: "local", kind: "local", online: true, eligible: true };
    const machines = fleet.some((m) => m && m.name === "local") ? fleet.slice() : [localDef, ...fleet];
    const shownM = machines.length > 4
      ? [...machines.slice(0, 3), { name: "+" + (machines.length - 3) + " more", more: true }] : machines;
    const mH = 42, mGap = 12, mY0 = Math.round((240 - (shownM.length * mH + (shownM.length - 1) * mGap)) / 2);
    const mPos = new Map(), wiresG = svgEl("g"), nodesG = svgEl("g");
    const hubTone = rt.error ? "danger" : rt.kind ? "ok" : "muted";
    const hubSub = rt.error ? "runtime err" : (rt.kind || "offline") + (data && data.live ? " / live" : "");
    nodesG.appendChild(meshBox(24, 94, 132, 52, hubTone, "dori control", hubSub));
    const hasCb = typeof onSelect === "function";
    shownM.forEach((m, i) => {
      const y = mY0 + i * (mH + mGap), cy = y + 21;
      const top3 = shownM.slice(0, 3).reduce((s, x) => s + (byM.get(x.name) || 0), 0);
      const count = m.more ? Math.max(0, openLanes.length - top3)
        : m.activeLanes !== undefined ? Number(m.activeLanes) : (byM.get(m.name) || 0);
      let tone = "muted";
      if (!m.more) {
        if (m.online !== undefined) tone = m.online ? (m.eligible !== false ? "ok" : "wait") : "danger";
        else if (m.enabled !== false) tone = m.name === "local" || count > 0 ? "ok" : "muted";
      }
      const liveM = !m.more && (m.online === true || m.name === "local" || count > 0);
      const wCls = "mesh-wire" + (liveM ? " is-live" : "") + (m.kind === "hc" ? " is-omo" : "");
      wiresG.appendChild(svgEl("path", { class: wCls, d: wirePath(156, 120, 230, cy) }));
      const active = activeFilter && activeFilter.type === "machine" && activeFilter.value === m.name;
      const sub = m.more ? count + " open" : (m.kind || "local") + " / " + count + (count === 1 ? " lane" : " lanes");
      const click = !m.more && hasCb ? () => onSelect({ type: "machine", value: m.name }) : null;
      nodesG.appendChild(meshBox(230, y, 150, mH, tone, m.name, sub, { active, onClick: click }));
      mPos.set(m.more ? "__more__" : m.name, { cy, kind: m.kind || "local" });
    });
    const fVal = activeFilter && activeFilter.type === "machine" ? activeFilter.value : "";
    const ordered = fVal ? openLanes.slice().sort((a, b) =>
      ((b.machine || "local") === fVal ? 1 : 0) - ((a.machine || "local") === fVal ? 1 : 0)) : openLanes;
    const shownL = ordered.slice(0, 5);
    if (!shownL.length) {
      const src = mPos.get("local") || mPos.values().next().value || { cy: 120 };
      wiresG.appendChild(svgEl("path", { class: "mesh-wire", d: wirePath(380, src.cy, 456, 120) }));
      nodesG.appendChild(meshBox(456, 99, 160, 42, "muted", "idle: no open lanes", "ready for hand-off",
        { dash: "3 3" }));
    } else {
      const lH = 38, lGap = 8, lY0 = Math.round((240 - (shownL.length * lH + (shownL.length - 1) * lGap)) / 2);
      shownL.forEach((l, i) => {
        const y = lY0 + i * (lH + lGap), cy = y + 19, mk = l.machine || "local";
        const src = mPos.get(mk) || mPos.get("__more__") || mPos.values().next().value || { cy: 120, kind: "local" };
        const remote = src.kind === "hc" || l.runtime === "hc";
        const liveL = l.status === "working" || l.status === "running" || l.status === "active" || l.status === "ready";
        wiresG.appendChild(svgEl("path", {
          class: "mesh-wire" + (liveL ? " is-live" : "") + (remote ? " is-omo" : ""), d: wirePath(380, src.cy, 456, cy),
        }));
        const active = activeFilter && activeFilter.type === "lane" && activeFilter.value === l.key;
        const click = hasCb ? () => onSelect({ type: "lane", value: l.key }) : null;
        const opts = { active, dim: Boolean(fVal && mk !== fVal), onClick: click };
        const sub = (l.model || l.runtime || "lane") + " / " + l.status;
        nodesG.appendChild(meshBox(456, y, 160, lH, laneTone(l.status), l.key, sub, opts));
      });
    }
    svg.replaceChildren(wiresG, nodesG);
    if (meta) {
      const mc = machines.length, oc = openLanes.length;
      const base = mc + (mc === 1 ? " machine / " : " machines / ") + oc + (oc === 1 ? " open lane" : " open lanes");
      meta.textContent = activeFilter && activeFilter.value ? base + " | filter: " + activeFilter.value : base;
    }
    if (resetBtn) resetBtn.hidden = !(activeFilter && activeFilter.value);
  }
  function renderTermFeed(data) {
    const feed = $("term-feed"), stEl = $("term-status");
    if (!feed) return;
    const now = Number((data && data.now) || Date.now()), status = (data && data.status) || {};
    const lanes = Array.isArray(status.lanes) ? status.lanes : [], stopped = status.stopped || {};
    const cooldowns = (data && data.models && data.models.cooldowns) || [];
    const audit = (data && data.vault && data.vault.audit) || [], evs = [];
    for (const l of lanes) {
      if (!l || !l.lastLog) continue;
      const k = l.lastLog.kind || "log";
      const cls = k === "stuck" || k === "lost" ? "term-err" : k === "nudge" ? "term-warn"
        : k === "ready" || k === "done" ? "term-ok" : "";
      evs.push({ at: toMs(l.lastLog.at), tag: "lane:" + l.key, msg: "[" + k + "] " + (l.lastLog.text || ""), cls });
    }
    for (const c of cooldowns) {
      const sec = Math.max(0, Math.ceil((Number(c.until || 0) - now) / 1000));
      evs.push({ at: toMs(c.recordedAt || now), tag: "model:" + c.sourceId,
        msg: "cooldown " + sec + "s (" + (c.reason || "limit") + ")", cls: "term-warn" });
    }
    for (const k of ["duty", "loop"]) {
      const s = stopped[k];
      if (s) evs.push({ at: toMs(s.at), tag: k + ":stop", msg: s.reason || "stopped", cls: "term-warn" });
    }
    for (const a of audit) {
      const tail = (a.origin || "") + (a.path || "") + (a.reason ? " (" + a.reason + ")" : "");
      const msg = (a.outcome || "event") + " " + tail, cls = a.outcome === "allowed" ? "term-ok" : "term-err";
      evs.push({ at: toMs(a.at), tag: "vault:" + (a.itemId || "audit"), msg, cls });
    }
    evs.sort((a, b) => b.at - a.at);
    const lines = [];
    if (!evs.length) {
      const rt = status.runtime, ts = fmtClock(now);
      const rtLine = !rt ? "runtime standby"
        : rt.error ? "runtime err: " + rt.error : "runtime " + rt.kind + " (" + rt.source + ") online";
      lines.push(
        termRow(ts, "sys", "dori control listening on 127.0.0.1", "term-ok"),
        termRow(ts, "rt", rtLine, rt && rt.error ? "term-err" : ""),
        termRow(ts, "mesh", "ready for live probe or lane hand-off", ""),
      );
    } else {
      for (const ev of evs.slice(0, 8)) lines.push(termRow(fmtClock(ev.at), ev.tag, ev.msg, ev.cls));
    }
    lines.push(el("div", "term-line", [el("span", "term-ts", "$ "), el("span", "caret")]));
    feed.replaceChildren(...lines);
    if (stEl) stEl.textContent = evs.length || (data && data.live) ? "live" : "standby";
  }
  return { toast, copyText, meterBar, animateCount, renderBacklog, renderMesh, renderTermFeed };
})();`;
