import { expect, test } from "bun:test";
import { main } from "../src/cli.ts";
import { parse, USAGE } from "../src/cli-args.ts";
import { renderUiPage } from "../src/ui-page.ts";
import { setup } from "./harness-setup.ts";

test("renderUiPage renders high-density dark dashboard with brand color and skeleton loaders", () => {
  const html = renderUiPage("tok-abc-123");
  expect(html).toContain("#0f1115");
  expect(html).toContain("#161920");
  expect(html).toContain("#252a34");
  expect(html).toContain("#ff5b16");
  expect(html).toContain("tabular-nums");
  expect(html).toContain('class="skeleton"');
  expect(html).toContain(".skeleton{");
  expect(html).toContain('<meta name="dori-token" content="tok-abc-123">');
  expect(html).toContain("Lanes &amp; Inbox");
  expect(html).toContain("Fleet Machines");
  expect(html).toContain("BYOM Models &amp; Cooldowns");
  expect(html).toContain("Memory Notes");
  expect(html).toContain("Vault Secrets");
  expect(html).toContain("Vault Access Audit");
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
  expect(html).toContain("/api/overview");
  expect(html).toContain("/api/inbox/action");
  expect(html).toContain("/api/models/cooldown-clear");
  expect(html).toContain("/api/notes/add");
  expect(html).toContain("/api/notes/retire");
  expect(html).toContain("/api/vault/revoke");
  expect(html).toContain("/api/stop");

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
