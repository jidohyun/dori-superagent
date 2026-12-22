// Phosphor Ledger extended craft stylesheet: reveals, topology, Doriterm, meters, drawer, Cmd+K, toasts.

export const UI_STYLE_EXTRA = `
.reveal {
  animation: revealUp var(--dur-enter) var(--ease-reverb) both;
  animation-delay: var(--d, 0ms);
}
@keyframes revealUp {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}
.backlog-strip {
  display: flex; flex-direction: column; gap: 8px;
  padding: 11px 16px; background: var(--surface); border: 1px solid var(--line);
}
.backlog-track {
  display: flex; width: 100%; height: 6px; gap: 1px;
  background: var(--surface-2); border: 1px solid var(--line); overflow: hidden;
}
.backlog-seg { height: 100%; min-width: 2px; transition: width var(--dur) var(--ease); }
.seg-running { background: var(--accent); }
.seg-open { background: var(--omo); }
.seg-decide { background: var(--wait); }
.seg-done { background: var(--ok); }
.seg-dropped { background: var(--ink-3); }
.backlog-legend {
  display: flex; flex-wrap: wrap; align-items: center; gap: 8px 16px;
  font: 400 11px/1.2 var(--mono); color: var(--ink-2);
}
.backlog-legend .st { font-size: 11px; }
.backlog-swatch { display: inline-block; width: 8px; height: 8px; flex: none; }
.topo-grid {
  display: grid; grid-template-columns: minmax(0, 1.35fr) minmax(0, 1fr);
  gap: 18px; align-items: stretch;
}
.mesh-frame {
  display: flex; flex-direction: column;
  background: var(--surface); border: 1px solid var(--line-strong);
  border-radius: var(--radius); box-shadow: var(--shadow-frame); overflow: hidden;
}
.mesh-head-right { display: inline-flex; align-items: center; gap: 8px; }
#mesh-svg {
  width: 100%; height: auto; display: block; flex: 1;
  background-image: radial-gradient(var(--dot) 1px, transparent 1.5px);
  background-size: 16px 16px;
}
.mesh-wire { stroke: var(--line-strong); fill: none; stroke-width: 1.25; }
.mesh-wire.is-live {
  stroke: var(--accent); stroke-dasharray: 4 6;
  animation: wireFlow 1.6s linear infinite;
}
.mesh-wire.is-omo { stroke: var(--omo); }
.mesh-node { cursor: pointer; transition: opacity var(--dur) var(--ease); }
.mesh-box {
  fill: var(--surface); stroke: var(--line-strong); stroke-width: 1;
  transition: stroke var(--dur) var(--ease), fill var(--dur) var(--ease);
}
.mesh-node:hover .mesh-box, .mesh-node.is-active .mesh-box {
  stroke: var(--accent); fill: var(--bg-raised);
}
.mesh-label { fill: var(--ink); font: 500 11px var(--mono); }
.mesh-sub { fill: var(--ink-3); font: 400 10px var(--mono); }
.term-frame {
  display: flex; flex-direction: column;
  background: var(--term-bg); color: var(--term-fg);
  border: 1px solid var(--line-strong); border-radius: var(--radius);
  box-shadow: var(--shadow-frame); overflow: hidden;
}
.term-head {
  display: flex; align-items: center; justify-content: space-between; gap: 10px;
  padding: 11px 14px; border-bottom: 1px solid var(--line);
  font: 500 11px/1.2 var(--mono); color: var(--term-dim);
}
.term-head strong, .term-head h2 {
  margin: 0; font: 560 12px/1.2 var(--mono); color: var(--term-fg);
}
.term-body {
  flex: 1; padding: 12px 14px; max-height: 220px; overflow-y: auto;
  font: 400 11.5px/1.6 var(--mono); font-variant-numeric: tabular-nums;
  display: flex; flex-direction: column; gap: 4px;
}
.term-line { display: flex; align-items: baseline; gap: 8px; word-break: break-word; }
.term-ts { color: var(--term-dim); flex: none; }
.term-tag { color: var(--accent); flex: none; }
.term-ok { color: var(--ok); }
.term-warn { color: var(--wait); }
.term-err { color: var(--danger); }
.caret {
  display: inline-block; width: 7px; height: 12px;
  background: var(--accent); vertical-align: -2px;
  animation: caretBlink 1.1s steps(2, start) infinite;
}
.meter-wrap { display: inline-flex; align-items: center; gap: 8px; justify-content: flex-end; }
.meter {
  width: 54px; height: 6px; background: var(--surface-2);
  border: 1px solid var(--line); overflow: hidden; flex: none;
}
.meter-fill {
  display: block; height: 100%; background: var(--ok);
  transition: width var(--dur) var(--ease);
}
.meter-fill.is-warn { background: var(--wait); }
.meter-fill.is-err { background: var(--danger); }
.meter-fill.is-accent { background: var(--accent); }
.drawer-backdrop {
  position: fixed; inset: 0; z-index: 70;
  background: rgb(0 0 0 / 0.45);
  backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  opacity: 0; pointer-events: none; transition: opacity var(--dur) var(--ease);
}
.drawer-backdrop.open { opacity: 1; pointer-events: auto; }
.drawer {
  position: fixed; top: 0; right: 0; bottom: 0; z-index: 71;
  width: min(520px, 100vw); background: var(--bg);
  border-left: 1px solid var(--line-strong); box-shadow: var(--shadow-frame);
  transform: translateX(100%); transition: transform 280ms var(--ease);
  display: flex; flex-direction: column;
}
.drawer.open { transform: translateX(0); }
.drawer-head {
  display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 14px 18px; background: var(--bg-raised); border-bottom: 1px solid var(--line);
}
.drawer-head h3, .drawer-title {
  margin: 0; font: 560 13.5px/1.2 var(--mono); color: var(--ink);
  overflow: hidden; text-overflow: ellipsis; white-space: nowrap;
}
.drawer-body {
  flex: 1; overflow-y: auto; padding: 18px;
  display: flex; flex-direction: column; gap: 16px;
}
.kv-grid {
  display: grid; grid-template-columns: 112px minmax(0, 1fr); gap: 8px 12px;
  padding: 12px 14px; background: var(--surface); border: 1px solid var(--line);
}
.kv-k { font: 500 11px/1.4 var(--mono); color: var(--ink-3); }
.kv-v { font: 400 12px/1.4 var(--mono); color: var(--ink); overflow-wrap: anywhere; }
.kv-copy { cursor: pointer; border-bottom: 1px dashed var(--line-strong); }
.kv-copy:hover { color: var(--accent); border-bottom-color: var(--accent); }
.drawer-log {
  margin: 0; padding: 12px 14px; max-height: 220px; overflow-y: auto;
  background: var(--term-bg); color: var(--term-fg);
  border: 1px solid var(--line-strong);
  font: 400 11.5px/1.55 var(--mono); white-space: pre-wrap; word-break: break-word;
}
.cmdk-backdrop {
  position: fixed; inset: 0; z-index: 80;
  background: rgb(0 0 0 / 0.45);
  backdrop-filter: blur(4px); -webkit-backdrop-filter: blur(4px);
  opacity: 0; pointer-events: none; transition: opacity var(--dur) var(--ease);
}
.cmdk-backdrop.open { opacity: 1; pointer-events: auto; }
.cmdk {
  position: fixed; top: min(16vh, 110px); left: 50%; z-index: 81;
  width: min(560px, calc(100vw - 32px));
  background: var(--surface); border: 1px solid var(--line-strong);
  box-shadow: var(--shadow-frame);
  transform: translate(-50%, -8px); opacity: 0; pointer-events: none;
  transition: opacity var(--dur) var(--ease), transform var(--dur) var(--ease);
}
.cmdk.open { opacity: 1; pointer-events: auto; transform: translate(-50%, 0); }
.cmdk-input, #cmdk-input {
  width: 100%; border: 0; border-bottom: 1px solid var(--line-strong);
  background: var(--bg-raised); color: var(--ink);
  padding: 13px 16px; font: 400 13px/1.3 var(--mono); outline: none;
}
.cmdk-input::placeholder, #cmdk-input::placeholder { color: var(--ink-3); }
.cmdk-list {
  max-height: 320px; overflow-y: auto; padding: 6px;
  display: flex; flex-direction: column; gap: 2px;
}
.cmdk-item {
  width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 12px;
  padding: 9px 11px; background: transparent; border: 1px solid transparent;
  color: var(--ink); font: 400 12.5px/1.2 var(--sans); text-align: left; cursor: pointer;
  transition: background var(--dur) var(--ease), border-color var(--dur) var(--ease);
}
.cmdk-item:hover, .cmdk-item.is-active {
  background: var(--accent-wash); border-color: var(--line);
}
.cmdk-hint {
  font: 500 10.5px/1 var(--mono); color: var(--ink-3);
  padding: 2px 6px; background: var(--bg-raised);
  border: 1px solid var(--line); border-radius: var(--radius-control);
}
.toasts {
  position: fixed; right: 20px; bottom: 20px; z-index: 90;
  display: flex; flex-direction: column; gap: 8px;
  max-width: min(360px, calc(100vw - 32px)); pointer-events: none;
}
.toast {
  pointer-events: auto; padding: 10px 14px;
  background: var(--surface); color: var(--ink);
  border: 1px solid var(--line-strong); border-left: 3px solid var(--accent);
  box-shadow: var(--shadow-frame); font: 400 12px/1.35 var(--mono);
  animation: revealUp 240ms var(--ease-reverb) both;
}
.toast.err { border-left-color: var(--danger); color: var(--danger); }
.skeleton {
  height: 12px; width: 100%; border-radius: var(--radius-control);
  background-size: 200% 100%;
  background-image: linear-gradient(90deg, var(--surface-2) 25%, var(--bg-raised) 50%, var(--surface-2) 75%);
  animation: shimmer 1.4s var(--ease) infinite;
}
@keyframes shimmer { 0% { background-position: 200% 0; } 100% { background-position: -200% 0; } }
@keyframes wireFlow { to { stroke-dashoffset: -20; } }
@keyframes caretBlink { 0%, 49% { opacity: 1; } 50%, 100% { opacity: 0; } }
@media (max-width: 960px) {
  .topo-grid { grid-template-columns: 1fr; }
  .kpi-grid { grid-template-columns: repeat(3, minmax(0, 1fr)); }
  .two-col { grid-template-columns: 1fr; }
  .nav-links { display: none; }
  form.note-form { grid-template-columns: 1fr 1fr; }
  form.note-form #note-body, form.note-form button { grid-column: 1 / -1; }
}
@media (max-width: 600px) {
  .kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
  .nav-inner { flex-wrap: wrap; }
  .msg { margin-left: 0; }
  .kv-grid { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
`;
