// Phosphor Ledger base stylesheet for `dori ui` (Sisyphus Labs / dori.bot visual system).

const LIGHT_TOKENS = `
  color-scheme: light;
  --bg: #fbfaf7; --bg-raised: #f6f5f1; --surface: #ffffff; --surface-2: #f0efea;
  --line: rgb(27 27 30 / 0.09); --line-strong: rgb(27 27 30 / 0.16);
  --ink: #1b1b1e; --ink-2: #5c5850; --ink-3: #9a958b;
  --accent: #2f5fc4; --accent-ink: #ffffff; --accent-wash: rgb(47 95 196 / 0.09);
  --omo: #0b6e7a;
  --ok: #2f7a3e; --ok-wash: rgb(47 122 62 / 0.09);
  --wait: #8a5a00; --wait-wash: rgb(138 90 0 / 0.09);
  --danger: #bf3a2b; --danger-wash: rgb(191 58 43 / 0.09);
  --primary: #1b1b1e; --primary-ink: #fbfaf7;
  --dot: rgb(20 19 17 / 0.14);
  --shadow-frame: 0 1px 0 #ffffffcc inset, 0 24px 60px -28px #28201447;
  --term-bg: #f5f3ed; --term-fg: #2a2723; --term-dim: #6f6a61;
  --glow: rgb(47 95 196 / 0.10); --nav-bg: rgb(251 250 247 / 0.84);`;

export const UI_STYLE = `
:root, :root[data-theme="dark"] {
  color-scheme: dark;
  --bg: #0f0e0d; --bg-raised: #141311; --surface: #191816; --surface-2: #211f1c;
  --line: rgb(238 238 239 / 0.09); --line-strong: rgb(238 238 239 / 0.16);
  --ink: #eeeeef; --ink-2: #a8a49b; --ink-3: #6e6a62;
  --accent: #9fb4e6; --accent-ink: #0f0e0d; --accent-wash: rgb(159 180 230 / 0.12);
  --omo: #7fcdd6;
  --ok: #8fcf9a; --ok-wash: rgb(143 207 154 / 0.12);
  --wait: #e2b86b; --wait-wash: rgb(226 184 107 / 0.12);
  --danger: #ef7d6b; --danger-wash: rgb(239 125 107 / 0.14);
  --primary: #eeeeef; --primary-ink: #0f0e0d;
  --dot: rgb(238 238 239 / 0.16);
  --shadow-frame: 0 1px 0 #ffffff0a inset, 0 24px 80px -24px #000000b3;
  --term-bg: #121210; --term-fg: #d8d4cb; --term-dim: #8c877d;
  --glow: rgb(159 180 230 / 0.16); --nav-bg: rgb(15 14 13 / 0.84);
  --radius: 0px; --radius-control: 2px;
  --gutter: clamp(20px, 4vw, 40px);
  --sans: "Inter", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Segoe UI", sans-serif;
  --mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.2, 0, 0, 1); --ease-reverb: cubic-bezier(0.1, 1, 0.1, 1);
  --dur: 220ms; --dur-enter: 650ms;
}
:root[data-theme="light"] {${LIGHT_TOKENS}
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {${LIGHT_TOKENS}
  }
}
*, *::before, *::after { box-sizing: border-box; }
[hidden] { display: none !important; }
html { scroll-behavior: smooth; }
body {
  margin: 0; background: var(--bg); color: var(--ink); font: 13px/1.5 var(--sans);
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
section[id], div[id] { scroll-margin-top: 68px; }
.wrap { width: min(100% - 2 * var(--gutter), 1200px); margin-inline: auto; }
.mono, .num { font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 12px; }
.num { text-align: right; white-space: nowrap; }
.strong { font-weight: 560; color: var(--ink); }
.muted { color: var(--ink-2); }
.ok { color: var(--ok); } .warn { color: var(--wait); } .err { color: var(--danger); } .omo { color: var(--omo); }
.nav-bar {
  position: sticky; top: 0; z-index: 40; background: var(--nav-bg);
  backdrop-filter: blur(14px); -webkit-backdrop-filter: blur(14px); border-bottom: 1px solid var(--line);
}
.nav-inner {
  display: flex; align-items: center; justify-content: space-between; gap: 14px; min-height: 52px; padding: 8px 0;
}
.brand-mark {
  display: inline-flex; align-items: center; gap: 10px; flex: none;
  color: var(--ink); text-decoration: none; font: 600 15px/1 var(--sans); letter-spacing: -0.03em;
}
.brand-sep { width: 1px; height: 13px; background: var(--line-strong); flex: none; }
.brand-sub { font: 500 11px/1 var(--mono); color: var(--ink-3); letter-spacing: 0.04em; }
.nav-links { display: flex; align-items: center; gap: 2px; min-width: 0; }
.nav-links a {
  position: relative; padding: 6px 9px; text-decoration: none; white-space: nowrap;
  font: 500 12px/1 var(--sans); color: var(--ink-2); transition: color var(--dur) var(--ease);
}
.nav-links a::after {
  content: ""; position: absolute; left: 9px; right: 9px; bottom: 0; height: 1px;
  background: var(--accent); transform: scaleX(0); transform-origin: left;
  transition: transform var(--dur) var(--ease);
}
.nav-links a:hover, .nav-links a.is-active { color: var(--ink); }
.nav-links a:hover::after, .nav-links a.is-active::after { transform: scaleX(1); }
.kbd-btn {
  display: inline-flex; align-items: center; gap: 6px; padding: 5px 8px; cursor: pointer;
  background: var(--surface); color: var(--ink-2); font: 500 11px/1 var(--mono);
  border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  transition: border-color var(--dur) var(--ease), color var(--dur) var(--ease), background var(--dur) var(--ease);
}
.kbd-btn:hover { background: var(--surface-2); border-color: var(--ink-3); color: var(--ink); }
kbd {
  display: inline-block; padding: 2px 5px; font: 500 10.5px/1 var(--mono); color: var(--ink-2);
  background: var(--bg-raised); border: 1px solid var(--line-strong); border-radius: var(--radius-control);
}
.refresh-rail {
  position: absolute; left: 0; right: 0; bottom: -1px; height: 1px; pointer-events: none; overflow: hidden;
}
.refresh-rail-fill {
  height: 100%; width: 0%; background: var(--accent); opacity: 0.85; transition: width 900ms linear;
}
.top-band { position: relative; border-bottom: 1px solid var(--line); overflow: hidden; }
.dot-field {
  pointer-events: none; position: absolute; inset: 0;
  background-image: radial-gradient(var(--dot) 1px, transparent 1.5px); background-size: 18px 18px;
  -webkit-mask-image: radial-gradient(ellipse 90% 100% at 50% 0%, #000 35%, transparent 100%);
  mask-image: radial-gradient(ellipse 90% 100% at 50% 0%, #000 35%, transparent 100%);
}
.top-inner { position: relative; z-index: 1; padding: 20px 0 22px; display: flex; flex-direction: column; gap: 14px; }
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
.theme-switch {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px;
  background: var(--bg-raised); border: 1px solid var(--line-strong); border-radius: var(--radius-control);
}
.theme-switch button {
  background: transparent; color: var(--ink-2); padding: 4px 8px; cursor: pointer;
  border: 1px solid transparent; border-radius: var(--radius-control); font: 500 11px/1.1 var(--mono);
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease), border-color var(--dur) var(--ease);
}
.theme-switch button:hover { color: var(--ink); }
.theme-switch button[aria-pressed="true"] {
  background: var(--surface); color: var(--ink); border-color: var(--line-strong);
}
.btn, .act {
  background: var(--surface); color: var(--ink); padding: 6px 11px; cursor: pointer;
  border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  font: 500 12px/1.1 var(--sans); vertical-align: middle;
  transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease), color var(--dur) var(--ease);
}
.btn:hover, .act:hover { background: var(--surface-2); border-color: var(--ink-3); }
.act { padding: 4px 8px; font: 500 11px/1.1 var(--mono); }
.btn-primary { background: var(--primary); color: var(--primary-ink); border-color: var(--primary); }
.btn-primary:hover {
  background: var(--primary); color: var(--primary-ink); border-color: var(--primary); opacity: 0.88;
}
.accent { border-color: var(--accent); color: var(--accent); background: var(--accent-wash); }
.accent:hover { border-color: var(--accent); color: var(--accent); background: var(--accent-wash); opacity: 0.9; }
label.chk {
  display: inline-flex; align-items: center; gap: 6px;
  font-size: 12px; color: var(--ink-2); cursor: pointer; user-select: none;
}
label.chk input { accent-color: var(--accent); margin: 0; width: 14px; height: 14px; }
.meta-bar {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px 22px;
  padding: 10px 16px; background: var(--surface); border: 1px solid var(--line);
}
.meta-item { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; }
.meta-k, .meta-item > .muted { font: 500 11px/1 var(--mono); color: var(--ink-3); }
.msg {
  margin-left: auto; font: 400 11px/1.2 var(--mono); font-variant-numeric: tabular-nums;
  color: var(--ink-3); max-width: 340px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.msg.err { color: var(--danger); }
.kpi-grid {
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1px; background: var(--line); border: 1px solid var(--line);
}
.kpi-cell {
  position: relative; display: flex; flex-direction: column; gap: 6px; padding: 14px 16px;
  background: var(--surface); color: inherit; text-decoration: none; transition: background var(--dur) var(--ease);
}
.kpi-cell::before {
  content: ""; position: absolute; top: 0; left: 0; right: 0; height: 2px;
  background: var(--accent); opacity: 0; transition: opacity var(--dur) var(--ease);
}
.kpi-cell:hover { background: var(--bg-raised); }
.kpi-cell:hover::before { opacity: 1; }
.kpi-label { font: 500 11px/1.2 var(--mono); color: var(--ink-3); letter-spacing: 0.01em; }
.kpi-val {
  font: 560 24px/1.1 var(--mono); font-variant-numeric: tabular-nums; letter-spacing: -0.02em; color: var(--ink);
}
main.wrap { padding: 24px 0 56px; display: flex; flex-direction: column; gap: 22px; }
section.panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); }
.panel-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 11px 16px; background: var(--bg-raised); border-bottom: 1px solid var(--line);
}
.panel-head h2 { margin: 0; font-size: 13px; font-weight: 560; letter-spacing: -0.01em; color: var(--ink); }
.panel-cnt { font-size: 11px; color: var(--ink-3); }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 14px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: middle; }
thead th {
  font: 500 11px/1.2 var(--mono); color: var(--ink-3); background: var(--surface);
  border-bottom: 1px solid var(--line-strong); white-space: nowrap;
}
tbody tr { transition: background var(--dur) var(--ease); }
tbody tr:hover td { background: var(--bg-raised); }
tbody tr:last-child td { border-bottom: none; }
tr.lane-row { cursor: pointer; }
tr.lane-row.is-selected td { background: var(--accent-wash); }
tr.subrow td, tr.subrow:hover td { background: var(--bg-raised); padding: 10px 16px 12px 24px; }
.st {
  display: inline-flex; align-items: center; gap: 7px;
  white-space: nowrap; font-size: 12px; color: var(--ink); vertical-align: middle;
}
.st::before { content: ""; width: 8px; height: 8px; background: var(--ink-3); flex: none; }
.st.t-ok::before { background: var(--ok); } .st.t-wait::before { background: var(--wait); }
.st.t-accent::before { background: var(--accent); } .st.t-danger::before { background: var(--danger); }
.st.t-muted::before { background: var(--ink-3); } .st.t-muted { color: var(--ink-2); }
.inbox-list { display: flex; flex-direction: column; gap: 6px; }
.subhead { font: 500 11px/1.3 var(--mono); color: var(--ink-3); margin-bottom: 2px; }
.inbox-item {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
  padding: 7px 10px; font-size: 12px; background: var(--surface); border: 1px solid var(--line);
}
.inbox-item .preview {
  flex: 1; min-width: 180px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-2);
}
.inbox-item .actions { display: inline-flex; gap: 6px; }
form.note-form {
  display: grid; grid-template-columns: 160px 140px 170px 1fr auto; gap: 8px;
  padding: 12px 16px; background: var(--bg-raised); border-bottom: 1px solid var(--line);
}
form.note-form input {
  background: var(--surface); color: var(--ink); padding: 7px 10px; font: 12px/1.3 var(--mono); min-width: 0;
  border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  transition: border-color var(--dur) var(--ease);
}
form.note-form input::placeholder { color: var(--ink-3); }
form.note-form input:focus { border-color: var(--accent); }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; align-items: start; }
.empty-cell, tbody tr:hover td.empty-cell { padding: 28px 16px; text-align: center; background: var(--surface); }
.empty-title { display: block; font-size: 13px; font-weight: 500; color: var(--ink-2); margin-bottom: 8px; }
.empty-cmd {
  display: inline-block; padding: 4px 9px; font: 400 11.5px/1.4 var(--mono); color: var(--ink-2);
  background: var(--bg-raised); border: 1px solid var(--line); border-radius: var(--radius-control);
  max-width: 100%; overflow-wrap: anywhere; cursor: pointer;
  transition: border-color var(--dur) var(--ease), color var(--dur) var(--ease), background var(--dur) var(--ease);
}
.empty-cmd:hover { border-color: var(--accent); color: var(--ink); background: var(--accent-wash); }
`;
