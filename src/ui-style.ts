// Phosphor Ledger stylesheet for `dori ui` (Sisyphus Labs / dori.bot visual system).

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
  --dot: rgb(20 19 17 / 0.14);`;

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
  --radius: 0px; --radius-control: 2px;
  --gutter: clamp(20px, 4vw, 40px);
  --sans: "Inter", -apple-system, BlinkMacSystemFont, "Apple SD Gothic Neo", "Segoe UI", sans-serif;
  --mono: "JetBrains Mono", ui-monospace, "SF Mono", Menlo, Consolas, monospace;
  --ease: cubic-bezier(0.2, 0, 0, 1); --dur: 220ms;
}
:root[data-theme="light"] {${LIGHT_TOKENS}
}
@media (prefers-color-scheme: light) {
  :root:not([data-theme="dark"]) {${LIGHT_TOKENS}
  }
}
*, *::before, *::after { box-sizing: border-box; }
html { scroll-behavior: smooth; }
body {
  margin: 0; background: var(--bg); color: var(--ink);
  font: 13px/1.5 var(--sans);
  -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility;
}
:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
.wrap { width: min(100% - 2 * var(--gutter), 1200px); margin-inline: auto; }
.mono, .num { font-family: var(--mono); font-variant-numeric: tabular-nums; font-size: 12px; }
.num { text-align: right; white-space: nowrap; }
.strong { font-weight: 560; color: var(--ink); }
.muted { color: var(--ink-2); }
.ok { color: var(--ok); }
.warn { color: var(--wait); }
.err { color: var(--danger); }
.omo { color: var(--omo); }
.top-band { position: relative; border-bottom: 1px solid var(--line); overflow: hidden; }
.dot-field {
  pointer-events: none; position: absolute; inset: 0;
  background-image: radial-gradient(var(--dot) 1px, transparent 1.5px);
  background-size: 18px 18px;
  -webkit-mask-image: radial-gradient(ellipse 90% 100% at 50% 0%, #000 35%, transparent 100%);
  mask-image: radial-gradient(ellipse 90% 100% at 50% 0%, #000 35%, transparent 100%);
}
.top-inner { position: relative; z-index: 1; padding: 28px 0 24px; display: flex; flex-direction: column; gap: 18px; }
.head-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 14px; }
.masthead h1 {
  margin: 0; font-size: clamp(22px, 2.5vw, 28px); font-weight: 560;
  letter-spacing: -0.03em; line-height: 1.1; color: var(--ink);
}
.controls { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }
.theme-switch {
  display: inline-flex; align-items: center; gap: 2px; padding: 2px;
  background: var(--bg-raised); border: 1px solid var(--line-strong);
  border-radius: var(--radius-control);
}
.theme-switch button {
  background: transparent; color: var(--ink-2);
  border: 1px solid transparent; border-radius: var(--radius-control);
  padding: 5px 9px; font: 500 11px/1.1 var(--mono); cursor: pointer;
  transition: background var(--dur) var(--ease), color var(--dur) var(--ease), border-color var(--dur) var(--ease);
}
.theme-switch button:hover { color: var(--ink); }
.theme-switch button[aria-pressed="true"] {
  background: var(--surface); color: var(--ink); border-color: var(--line-strong);
}
.btn, .act {
  background: var(--surface); color: var(--ink);
  border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  padding: 7px 12px; font: 500 12px/1.1 var(--sans); cursor: pointer;
  vertical-align: middle;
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
  padding: 11px 16px; background: var(--surface); border: 1px solid var(--line);
}
.meta-item { display: inline-flex; align-items: center; gap: 7px; min-width: 0; font-size: 12px; }
.meta-k, .meta-item > .muted { font: 500 11px/1 var(--mono); color: var(--ink-3); }
.msg {
  margin-left: auto; font: 400 11px/1.2 var(--mono); font-variant-numeric: tabular-nums;
  color: var(--ink-3); max-width: 340px;
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.msg.err { color: var(--danger); }
.kpi-grid {
  display: grid; grid-template-columns: repeat(6, minmax(0, 1fr));
  gap: 1px; background: var(--line); border: 1px solid var(--line);
}
.kpi-cell {
  display: flex; flex-direction: column; gap: 6px; padding: 14px 16px;
  background: var(--surface); color: inherit; text-decoration: none;
  transition: background var(--dur) var(--ease);
}
.kpi-cell:hover { background: var(--bg-raised); }
.kpi-label { font: 500 11px/1.2 var(--mono); color: var(--ink-3); letter-spacing: 0.01em; }
.kpi-val {
  font: 560 24px/1.1 var(--mono); font-variant-numeric: tabular-nums;
  letter-spacing: -0.02em; color: var(--ink);
}
main.wrap { padding: 24px 0 56px; display: flex; flex-direction: column; gap: 22px; }
section.panel { background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius); }
.panel-head {
  display: flex; align-items: baseline; justify-content: space-between; gap: 12px;
  padding: 12px 16px; background: var(--bg-raised); border-bottom: 1px solid var(--line);
}
.panel-head h2 { margin: 0; font-size: 13px; font-weight: 560; letter-spacing: -0.01em; color: var(--ink); }
.panel-cnt { font-size: 11px; color: var(--ink-3); }
.scroll { overflow-x: auto; }
table { width: 100%; border-collapse: collapse; }
th, td { padding: 10px 14px; text-align: left; border-bottom: 1px solid var(--line); vertical-align: middle; }
thead th {
  font: 500 11px/1.2 var(--mono); color: var(--ink-3);
  background: var(--surface); border-bottom: 1px solid var(--line-strong); white-space: nowrap;
}
tbody tr { transition: background var(--dur) var(--ease); }
tbody tr:hover td { background: var(--bg-raised); }
tbody tr:last-child td { border-bottom: none; }
tr.subrow td, tr.subrow:hover td { background: var(--bg-raised); padding: 10px 16px 12px 24px; }
.st {
  display: inline-flex; align-items: center; gap: 7px;
  white-space: nowrap; font-size: 12px; color: var(--ink); vertical-align: middle;
}
.st::before { content: ""; width: 8px; height: 8px; background: var(--ink-3); flex: none; }
.st.t-ok::before { background: var(--ok); }
.st.t-wait::before { background: var(--wait); }
.st.t-accent::before { background: var(--accent); }
.st.t-danger::before { background: var(--danger); }
.st.t-muted::before { background: var(--ink-3); }
.st.t-muted { color: var(--ink-2); }
.inbox-list { display: flex; flex-direction: column; gap: 6px; }
.subhead { font: 500 11px/1.3 var(--mono); color: var(--ink-3); margin-bottom: 2px; }
.inbox-item {
  display: flex; flex-wrap: wrap; align-items: center; gap: 10px;
  padding: 7px 10px; font-size: 12px; background: var(--surface); border: 1px solid var(--line);
}
.inbox-item .preview {
  flex: 1; min-width: 180px; overflow: hidden; text-overflow: ellipsis;
  white-space: nowrap; color: var(--ink-2);
}
.inbox-item .actions { display: inline-flex; gap: 6px; }
form.note-form {
  display: grid; grid-template-columns: 160px 140px 170px 1fr auto; gap: 8px;
  padding: 12px 16px; background: var(--bg-raised); border-bottom: 1px solid var(--line);
}
form.note-form input {
  background: var(--surface); color: var(--ink);
  border: 1px solid var(--line-strong); border-radius: var(--radius-control);
  padding: 7px 10px; font: 12px/1.3 var(--mono); min-width: 0;
  transition: border-color var(--dur) var(--ease);
}
form.note-form input::placeholder { color: var(--ink-3); }
form.note-form input:focus { border-color: var(--accent); }
.two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 22px; align-items: start; }
.empty-cell, tbody tr:hover td.empty-cell { padding: 28px 16px; text-align: center; background: var(--surface); }
.empty-title { display: block; font-size: 13px; font-weight: 500; color: var(--ink-2); margin-bottom: 8px; }
.empty-cmd {
  display: inline-block; padding: 4px 9px; font: 400 11.5px/1.4 var(--mono);
  color: var(--ink-2); background: var(--bg-raised);
  border: 1px solid var(--line); border-radius: var(--radius-control);
  max-width: 100%; overflow-wrap: anywhere;
}
.skeleton {
  height: 12px; width: 100%; border-radius: var(--radius-control);
  background-size: 200% 100%;
  background-image: linear-gradient(90deg, var(--surface-2) 25%, var(--bg-raised) 50%, var(--surface-2) 75%);
  animation: shimmer 1.4s var(--ease) infinite;
}
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
@media (max-width: 960px) {
  .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .two-col { grid-template-columns: 1fr; }
  form.note-form { grid-template-columns: 1fr 1fr; }
  form.note-form #note-body, form.note-form button { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .head-row { align-items: flex-start; }
  .msg { margin-left: 0; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
`;
