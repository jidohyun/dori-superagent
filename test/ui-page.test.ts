import { expect, test } from "bun:test";
import { main } from "../src/cli.ts";
import { parse, USAGE } from "../src/cli-args.ts";
import { renderUiPage } from "../src/ui-page.ts";
import { setup } from "./harness-setup.ts";

test("renderUiPage renders Sisyphus Labs / dori.bot Operations Ledger design tokens and structure", () => {
  const html = renderUiPage("tok-abc-123");
  expect(html).toContain("#fbfaf7");
  expect(html).toContain("#0f0e0d");
  expect(html).toContain("#2f5fc4");
  expect(html).toContain("#9fb4e6");
  expect(html).toContain("data-theme");
  expect(html).toContain("radial-gradient");
  expect(html).toContain("tabular-nums");
  expect(html).toContain(".skeleton");
  expect(html).toContain('class="skeleton"');
  expect(html).toContain(".st");
  expect(html).toContain('<meta name="dori-token" content="tok-abc-123">');
  for (const choice of ["system", "light", "dark"]) {
    expect(html).toContain(`data-theme-choice="${choice}"`);
  }
  expect(html).toContain("dori_ui_theme");
  for (const id of ["cnt-lanes", "cnt-fleet", "cnt-models", "cnt-notes", "cnt-vault", "cnt-audit"]) {
    expect(html).toContain(id);
  }
  for (const id of ["tb-lanes", "tb-fleet", "tb-models", "tb-notes", "tb-vault", "tb-audit"]) {
    expect(html).toContain(`id="${id}"`);
  }
  expect(html).toContain("empty-cell");
  expect(html).toContain("empty-title");
  expect(html).toContain("empty-cmd");
});

test("renderUiPage enforces taste rules: zero spinners, zero emojis, zero pill badges, zero em dashes", () => {
  const html = renderUiPage("tok-clean");
  expect(html).not.toMatch(/spinner|@keyframes\s+spin/i);
  expect(html).not.toMatch(/\p{Extended_Pictographic}/u);
  expect(html).not.toMatch(/border-radius\s*:\s*999/i);
  expect(html).not.toContain("\u2014");
});

test("renderUiPage escapes HTML special characters in token and uses safe DOM rendering", () => {
  const payload = `"><script>alert(1)</script>'&`;
  const html = renderUiPage(payload);
  expect(html).not.toContain(payload);
  expect(html).toContain(
    '<meta name="dori-token" content="&quot;&gt;&lt;script&gt;alert(1)&lt;/script&gt;&#39;&amp;">',
  );
  expect(html).not.toMatch(/\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write)\b/);
  expect(html).toContain("X-Dori-Ui-Token");
  expect(html).toContain("history.replaceState");
  for (const endpoint of [
    "/api/overview",
    "/api/inbox/action",
    "/api/models/cooldown-clear",
    "/api/notes/add",
    "/api/notes/retire",
    "/api/vault/revoke",
    "/api/stop",
  ]) {
    expect(html).toContain(endpoint);
  }

  const match = html.match(/<script>([\s\S]*)<\/script>/);
  expect(match?.[1]).toBeDefined();
  expect(() => new Function(match![1]!)).not.toThrow();
});

test("CLI args parse `dori ui --port 4321 --no-open` and USAGE documents `dori ui`", () => {
  const parsed = parse(["ui", "--port", "4321", "--no-open"]);
  expect(parsed.pos).toEqual(["ui"]);
  expect(parsed.flags.get("port")).toEqual(["4321"]);
  expect(parsed.flags.get("no-open")).toEqual(["true"]);
  expect(() => parse(["ui", "--no-open=false"])).toThrow("--no-open takes no value");
  expect(USAGE).toContain("dori ui [--port N] [--no-open]");
});

test("`dori ui` refuses invalid --port values before starting a server", async () => {
  const { d } = setup();
  await expect(main(["ui", "--port", "-1"], d)).rejects.toThrow("--port");
  await expect(main(["ui", "--port", "65536"], d)).rejects.toThrow("--port");
  await expect(main(["ui", "--port", "abc"], d)).rejects.toThrow("--port");
  await expect(main(["ui", "--port", "12.5"], d)).rejects.toThrow("--port");
});
