// Renders the single-page `dori ui` HTML shell with Phosphor Ledger CSS and XSS-safe token embedding.
import { UI_SCRIPT } from "./ui-script.ts";
import { UI_STYLE } from "./ui-style.ts";

const ESC_HTML: Readonly<Record<string, string>> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const escapeHtml = (raw: string): string => raw.replace(/[&<>"']/g, (ch) => ESC_HTML[ch] ?? ch);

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
<style>${UI_STYLE}</style>
</head>
<body>
<div class="top-band">
  <div class="dot-field" aria-hidden="true"></div>
  <div class="wrap top-inner">
    <header class="masthead">
      <div class="head-row">
        <h1>Dori</h1>
        <div class="controls">
          <div class="theme-switch" role="group" aria-label="Theme">
            <button type="button" data-theme-choice="system" aria-pressed="true">Auto</button>
            <button type="button" data-theme-choice="light" aria-pressed="false">Light</button>
            <button type="button" data-theme-choice="dark" aria-pressed="false">Dark</button>
          </div>
          <button type="button" id="btn-refresh" class="btn">Refresh</button>
          <button type="button" id="btn-probe" class="btn btn-primary">Live probe</button>
          <label class="chk"><input type="checkbox" id="auto-refresh" checked><span>Auto 15s</span></label>
        </div>
      </div>
    </header>
    <div class="meta-bar">
      <span class="meta-item"><span class="meta-k">Home</span><span id="home" class="mono">-</span></span>
      <span class="meta-item"><span class="meta-k">Runtime</span><span id="runtime" class="mono">-</span></span>
      <span class="meta-item" id="duty-ctl"><span class="meta-k">Duty</span><span class="st t-muted">-</span></span>
      <span class="meta-item" id="loop-ctl"><span class="meta-k">Loop</span><span class="st t-muted">-</span></span>
      <span id="msg" class="msg mono">Loading...</span>
    </div>
    <nav class="kpi-grid" aria-label="Summary">
      <a class="kpi-cell" href="#sec-lanes">
        <span class="kpi-label">Open lanes</span><b id="kpi-lanes" class="kpi-val">-</b>
      </a>
      <a class="kpi-cell" href="#sec-lanes">
        <span class="kpi-label">Queued inbox</span><b id="kpi-inbox" class="kpi-val">-</b>
      </a>
      <a class="kpi-cell" href="#sec-fleet">
        <span class="kpi-label">Fleet online</span><b id="kpi-fleet" class="kpi-val">-</b>
      </a>
      <a class="kpi-cell" href="#sec-models">
        <span class="kpi-label">Active models</span><b id="kpi-models" class="kpi-val">-</b>
      </a>
      <a class="kpi-cell" href="#sec-notes">
        <span class="kpi-label">Active notes</span><b id="kpi-notes" class="kpi-val">-</b>
      </a>
      <a class="kpi-cell" href="#sec-vault">
        <span class="kpi-label">Vault secrets</span><b id="kpi-vault" class="kpi-val">-</b>
      </a>
    </nav>
  </div>
</div>
<main class="wrap">
  <section id="sec-lanes" class="panel">
    <div class="panel-head">
      <h2>Lanes &amp; Inbox</h2>
      <span id="cnt-lanes" class="panel-cnt mono">0</span>
    </div>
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
  <section id="sec-fleet" class="panel">
    <div class="panel-head">
      <h2>Fleet Machines</h2>
      <span id="cnt-fleet" class="panel-cnt mono">0</span>
    </div>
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
  <section id="sec-models" class="panel">
    <div class="panel-head">
      <h2>BYOM Models &amp; Cooldowns</h2>
      <span id="cnt-models" class="panel-cnt mono">0</span>
    </div>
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
  <section id="sec-notes" class="panel">
    <div class="panel-head">
      <h2>Memory Notes</h2>
      <span id="cnt-notes" class="panel-cnt mono">0</span>
    </div>
    <form id="note-form" class="note-form">
      <input id="note-id" placeholder="id (e.g. deploy-rule)" required>
      <input id="note-scope" placeholder="scope (global)" value="global">
      <input id="note-tags" placeholder="tags (a,b)">
      <input id="note-body" placeholder="note body" required>
      <button type="submit" class="btn">Add note</button>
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
    <section class="panel">
      <div class="panel-head">
        <h2>Vault Secrets</h2>
        <span id="cnt-vault" class="panel-cnt mono">0</span>
      </div>
      <div class="scroll">
        <table>
          <thead><tr>
            <th>ID</th><th>Kind</th><th>Last4</th><th>Origins</th><th>State</th><th>Action</th>
          </tr></thead>
          <tbody id="tb-vault">${skelRow(6)}</tbody>
        </table>
      </div>
    </section>
    <section class="panel">
      <div class="panel-head">
        <h2>Vault Access Audit</h2>
        <span id="cnt-audit" class="panel-cnt mono">0</span>
      </div>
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
