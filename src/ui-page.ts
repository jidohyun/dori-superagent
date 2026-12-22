// Renders the single-page `dori ui` HTML shell with inline dark CSS and XSS-safe token embedding.
import { UI_SCRIPT } from "./ui-script.ts";

const ESC_HTML: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (raw: string): string => raw.replace(/[&<>"']/g, (ch) => ESC_HTML[ch] ?? ch);

const UI_CSS = `
:root{
  --bg:#0f1115;--surf:#161920;--line:#252a34;--fg:#e6e8ec;
  --muted:#8a93a6;--accent:#ff5b16;--ok:#4ade80;--warn:#f59e0b;--err:#f87171
}
*{box-sizing:border-box}
body{
  margin:0;background:var(--bg);color:var(--fg);
  font:12px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif
}
.mono,.num{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-variant-numeric:tabular-nums}
.num{text-align:right;white-space:nowrap}
.strong{font-weight:600;color:#fff}
.muted{color:var(--muted)}
.ok{color:var(--ok)}
.warn{color:var(--warn)}
.err{color:var(--err)}
header{
  display:flex;flex-wrap:wrap;align-items:center;gap:12px;
  padding:8px 14px;background:var(--surf);border-bottom:1px solid var(--line)
}
header h1{margin:0;font-size:14px;font-weight:700;letter-spacing:.02em;color:var(--accent)}
.meta{display:flex;flex-wrap:wrap;align-items:center;gap:12px;flex:1;min-width:240px}
.controls{display:flex;flex-wrap:wrap;align-items:center;gap:8px}
.msg{font-size:11px;color:var(--muted);max-width:340px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
button{background:var(--bg);color:var(--fg);border:1px solid var(--line);padding:3px 8px;font:inherit;cursor:pointer}
button:hover{border-color:var(--accent);color:#fff}
button.accent{border-color:var(--accent);color:var(--accent)}
button.act{padding:1px 6px;font-size:11px}
label.chk{display:inline-flex;align-items:center;gap:4px;color:var(--muted);cursor:pointer;user-select:none}
.kpi{display:flex;flex-wrap:wrap;gap:18px;padding:7px 14px;background:var(--surf);border-bottom:1px solid var(--line)}
.kpi a{color:var(--muted);text-decoration:none;display:inline-flex;gap:6px;align-items:baseline}
.kpi a:hover{color:#fff}
.kpi b{color:#fff;font-size:13px}
main{padding:10px 14px;display:flex;flex-direction:column;gap:12px}
section{background:var(--surf);border:1px solid var(--line)}
section h2{
  margin:0;padding:6px 10px;font-size:11px;font-weight:600;
  text-transform:uppercase;letter-spacing:.06em;color:var(--muted);border-bottom:1px solid var(--line)
}
.scroll{overflow-x:auto}
table{width:100%;border-collapse:collapse}
th,td{padding:4px 8px;text-align:left;border-bottom:1px solid var(--line);vertical-align:top}
th{color:var(--muted);font-weight:600;font-size:11px;white-space:nowrap}
tr:last-child td{border-bottom:none}
tr.subrow td{background:#12151b;padding:4px 10px 6px 18px}
.inbox-list{display:flex;flex-direction:column;gap:3px}
.inbox-item{display:flex;flex-wrap:wrap;align-items:center;gap:8px;font-size:11px}
.inbox-item .preview{flex:1;min-width:160px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.inbox-item .actions{display:inline-flex;gap:4px}
.subhead{font-size:11px;margin-bottom:2px}
form.note-form{
  display:grid;grid-template-columns:150px 140px 160px 1fr auto;
  gap:6px;padding:7px 8px;border-bottom:1px solid var(--line)
}
input{background:var(--bg);color:var(--fg);border:1px solid var(--line);padding:4px 7px;font:inherit;min-width:0}
input:focus{outline:1px solid var(--accent);border-color:var(--accent)}
.two-col{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:1100px){.two-col{grid-template-columns:1fr}form.note-form{grid-template-columns:1fr 1fr}}
.skeleton{
  height:12px;width:100%;background-size:200% 100%;animation:shimmer 1.2s linear infinite;
  background-image:linear-gradient(90deg,#1d222c 25%,#282f3d 50%,#1d222c 75%)
}
@keyframes shimmer{0%{background-position:200% 0}100%{background-position:-200% 0}}
`;

const skelRow = (cols: number): string => `<tr><td colspan="${cols}"><div class="skeleton"></div></td></tr>`;

export function renderUiPage(token: string): string {
  const safeToken = escapeHtml(token);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="dori-token" content="${safeToken}">
<title>Dori</title>
<style>${UI_CSS}</style>
</head>
<body>
<header>
  <h1>Dori</h1>
  <div class="meta">
    <span class="muted">Home: <span id="home" class="mono">-</span></span>
    <span class="muted">Runtime: <span id="runtime" class="mono">-</span></span>
    <span id="duty-ctl">Duty: -</span>
    <span id="loop-ctl">Loop: -</span>
  </div>
  <div class="controls">
    <span id="msg" class="msg">Loading...</span>
    <button type="button" id="btn-refresh">Refresh</button>
    <button type="button" id="btn-probe" class="accent">Live probe</button>
    <label class="chk"><input type="checkbox" id="auto-refresh" checked> Auto 15s</label>
  </div>
</header>
<nav class="kpi">
  <a href="#sec-lanes">Open lanes <b id="kpi-lanes" class="mono">-</b></a>
  <a href="#sec-lanes">Queued inbox <b id="kpi-inbox" class="mono">-</b></a>
  <a href="#sec-fleet">Fleet online <b id="kpi-fleet" class="mono">-</b></a>
  <a href="#sec-models">Active models <b id="kpi-models" class="mono">-</b></a>
  <a href="#sec-notes">Active notes <b id="kpi-notes" class="mono">-</b></a>
  <a href="#sec-vault">Vault secrets <b id="kpi-vault" class="mono">-</b></a>
</nav>
<main>
  <section id="sec-lanes">
    <h2>Lanes &amp; Inbox</h2>
    <div class="scroll">
      <table>
        <thead><tr>
          <th>Key</th><th>Status</th><th>Runtime</th><th>Ref</th><th>Machine</th>
          <th>Model</th><th>Live</th><th class="num">Age</th><th class="num">Queued</th>
        </tr></thead>
        <tbody id="tb-lanes">${skelRow(9)}</tbody>
      </table>
    </div>
  </section>
  <section id="sec-fleet">
    <h2>Fleet Machines</h2>
    <div class="scroll">
      <table>
        <thead><tr>
          <th>Name</th><th>Kind</th><th>Status</th><th class="num">Load/Cores</th>
          <th class="num">Mem Free</th><th class="num">Lanes/Max</th><th>Tags</th>
        </tr></thead>
        <tbody id="tb-fleet">${skelRow(7)}</tbody>
      </table>
    </div>
  </section>
  <section id="sec-models">
    <h2>BYOM Models &amp; Cooldowns</h2>
    <div class="scroll">
      <table>
        <thead><tr>
          <th>ID</th><th>Provider</th><th>Model</th>
          <th>Effort</th><th>Profiles</th><th>State / Cooldown</th>
        </tr></thead>
        <tbody id="tb-models">${skelRow(6)}</tbody>
      </table>
    </div>
  </section>
  <section id="sec-notes">
    <h2>Memory Notes</h2>
    <form id="note-form" class="note-form">
      <input id="note-id" placeholder="id (e.g. deploy-rule)" required>
      <input id="note-scope" placeholder="scope (global)" value="global">
      <input id="note-tags" placeholder="tags (a,b)">
      <input id="note-body" placeholder="note body" required>
      <button type="submit" class="accent">Add note</button>
    </form>
    <div class="scroll">
      <table>
        <thead><tr>
          <th>ID</th><th>Scope</th><th>Tags</th><th>Body</th><th>State</th><th>Action</th>
        </tr></thead>
        <tbody id="tb-notes">${skelRow(6)}</tbody>
      </table>
    </div>
  </section>
  <div id="sec-vault" class="two-col">
    <section>
      <h2>Vault Secrets</h2>
      <div class="scroll">
        <table>
          <thead><tr>
            <th>ID</th><th>Kind</th><th>Last4</th><th>Origins</th><th>State</th><th>Action</th>
          </tr></thead>
          <tbody id="tb-vault">${skelRow(6)}</tbody>
        </table>
      </div>
    </section>
    <section>
      <h2>Vault Access Audit</h2>
      <div class="scroll">
        <table>
          <thead><tr>
            <th class="num">At</th><th>Item</th><th>Origin</th>
            <th>Path</th><th>Outcome</th><th>Reason</th>
          </tr></thead>
          <tbody id="tb-audit">${skelRow(6)}</tbody>
        </table>
      </div>
    </section>
  </div>
</main>
<script>${UI_SCRIPT}</script>
</body>
</html>`;
}
