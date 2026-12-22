import { afterEach, describe, expect, test } from "bun:test";
import { rmSync } from "node:fs";
import { addMachine } from "../src/fleet.ts";
import type { Deps } from "../src/harness.ts";
import { addNote, listNotes, retireNote } from "../src/memory-notes.ts";
import { activeCooldowns, addModel, recordCooldown } from "../src/models.ts";
import type { Exec } from "../src/runtime/exec.ts";
import { HerdrRuntime } from "../src/runtime/herdr/index.ts";
import { Runtimes } from "../src/runtime/registry.ts";
import type { Lane } from "../src/store-types.ts";
import { startUiServer, type UiServerHandle } from "../src/ui-server.ts";
import { appendAudit, listSecrets, setSecret } from "../src/vault-store.ts";
import { World, href } from "./fake.ts";

const SECRET = "sk-live-never-leak-ui-987654321";
const TOKEN = "a".repeat(64);
const ORIGIN = "https://a.test";
const temps: string[] = [];
const handles: UiServerHandle[] = [];

const track = (d: Deps, opts?: { readonly token?: string }): UiServerHandle => {
  temps.push(d.store.root);
  const h = startUiServer(d, opts);
  handles.push(h);
  return h;
};

afterEach(() => {
  while (handles.length > 0) handles.pop()?.stop();
  while (temps.length > 0) rmSync(temps.pop()!, { recursive: true, force: true });
});

const lane = (key: string, paneId: string, o: Partial<Lane> = {}): Lane => ({
  key,
  sessionRef: href(paneId),
  paneId,
  tabId: "",
  brief: `/tmp/${key}.md`,
  cwd: "/work",
  status: "working",
  createdAt: 1_000_000,
  lastActivityAt: 1_000_000,
  nudges: 0,
  log: [],
  ...o,
});
const postJson = (url: string, path: string, body: unknown, headers: Record<string, string>) =>
  fetch(`${url}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body),
  });
type LaneRes = {
  key: string;
  machine?: string;
  model?: string;
  inbox: { state: string }[];
  live?: { status?: string; error?: string };
};
type OverviewRes = {
  now: number;
  live: boolean;
  status: { roles: { lead?: { inbox: { from: string }[] } }; lanes: LaneRes[]; stopped: { duty?: { reason: string } } };
  fleet: { name: string; online?: boolean; eligible?: boolean }[];
  models: { cooldowns: { sourceId: string }[] };
  notes: { id: string; active: boolean }[];
  vault: { items: { id: string; last4: string }[]; audit: { itemId: string }[] };
};

describe("ui-server", () => {
  test("enforces token on GET /, GET /api/*, and X-Dori-Ui-Token CSRF header on POST /api/*", async () => {
    const h = track(new World().deps(), { token: TOKEN });
    expect([h.url.startsWith("http://127.0.0.1:"), h.token]).toEqual([true, TOKEN]);

    const noTok = await fetch(`${h.url}/`);
    expect(noTok.status).toBe(401);
    expect(await noTok.text()).toContain("Unauthorized: open the URL with ?token=");
    expect((await fetch(`${h.url}/?token=${"b".repeat(64)}`)).status).toBe(401);

    const rootOk = await fetch(`${h.url}/?token=${TOKEN}`);
    const sc = rootOk.headers.get("set-cookie") ?? "";
    expect([rootOk.status, rootOk.headers.get("cache-control")]).toEqual([200, "no-store"]);
    expect(rootOk.headers.get("content-type")).toContain("text/html");
    expect(sc).toContain(`dori_ui_token=${TOKEN}`);
    expect([sc.includes("HttpOnly"), sc.includes("SameSite=Strict")]).toEqual([true, true]);
    expect(await rootOk.text()).toContain('meta name="dori-token"');

    const cookieHdr = { Cookie: `dori_ui_token=${TOKEN}` };
    const rootCookie = await fetch(`${h.url}/`, { headers: cookieHdr });
    expect([rootCookie.status, rootCookie.headers.get("set-cookie")]).toEqual([200, null]);

    const hdr = { "X-Dori-Ui-Token": TOKEN };
    const authHdr = { Authorization: `Bearer ${TOKEN}` };
    const getRes = await Promise.all([
      fetch(`${h.url}/api/overview`),
      fetch(`${h.url}/api/overview`, { headers: { Authorization: "Bearer wrong" } }),
      fetch(`${h.url}/api/overview`, { headers: cookieHdr }),
      fetch(`${h.url}/api/overview`, { headers: authHdr }),
      fetch(`${h.url}/api/overview`, { headers: hdr }),
    ]);
    expect(getRes.map((r) => r.status)).toEqual([401, 401, 200, 200, 200]);

    const stopBody = { target: "duty", action: "stop" };
    const csrfRes = await Promise.all([
      postJson(h.url, "/api/stop", stopBody, cookieHdr),
      postJson(h.url, "/api/stop", stopBody, authHdr),
    ]);
    expect(csrfRes.map((r) => r.status)).toEqual([401, 401]);

    const badJson = await fetch(`${h.url}/api/stop`, { method: "POST", headers: hdr, body: "{bad" });
    expect([
      badJson.status,
      (await fetch(`${h.url}/api/unknown`, { headers: hdr })).status,
      (await postJson(h.url, "/api/unknown", {}, hdr)).status,
      (await fetch(`${h.url}/nope`)).status,
    ]).toEqual([400, 404, 404, 404]);
  });

  test("GET /api/overview and ?live=1 return full state without leaking raw vault secrets", async () => {
    const w = new World();
    w.clock = 1_600_000;
    w.addPane("w1:p1", "idle").agent = "omo";
    w.addPane("w1:p2", "working").agent = "pi";
    w.addPane("w1:p3", "idle").agent = "omo";
    w.addPane("w1:p4", "working");
    w.addPane("w1:p5", "idle");

    const base = w.deps();
    const exec: Exec = async (cmd, argv, opts) => {
      if (cmd === "herdr" && argv[0] === "pane" && argv[1] === "get" && argv[2] === "w1:p4")
        return { code: 1, stdout: "", stderr: "pane socket closed" };
      if (cmd === "hc" && argv[0] === "exec")
        return { code: 0, stdout: '{"load1":0.5,"cores":4,"memFreePct":65,"activeLanes":1}\n', stderr: "" };
      return w.exec(cmd, argv, opts);
    };
    const quiet = { env: {}, sleep: async () => {} };
    const d: Deps = { ...base, exec, runtimes: new Runtimes("herdr", () => new HerdrRuntime(exec, "", quiet)) };

    d.store.setRole("lead", href("w1:p1"));
    d.store.setRole("duty", href("w1:p2"));
    d.store.enqueue(href("w1:p1"), { at: 1_590_000, from: "cli", text: "lead msg" });
    const held = { at: 1_596_000, state: "ambiguous" as const, detail: "timeout" };
    d.store.enqueue(href("w1:p3"), { at: 1_595_000, from: "lead", text: "held msg", attempt: held });
    d.store.saveLane(lane("lane-ok", "w1:p3", { machine: "mini-2", model: "claude-main" }));
    d.store.saveLane(lane("lane-err", "w1:p4", { createdAt: 1_000_001 }));
    d.store.saveLane(lane("lane-done", "w1:p5", { status: "done", createdAt: 1_000_002 }));
    d.store.setStop(1_550_000, "maint", "duty");
    addMachine(d.store.root, { name: "local", kind: "local", maxLanes: 4, tags: ["mac"] });
    addMachine(d.store.root, { name: "mini-2", kind: "hc", maxLanes: 3, tags: ["arm"] });
    addModel(d.store.root, { id: "claude-main", provider: "claude-sub", model: "claude-opus-4-6", profiles: ["deep"] });
    recordCooldown(d.store.root, "claude-main", w.clock + 60_000, "429 limit", w.clock);
    addNote(d.store.root, { id: "keep-note", body: "remember tests", tags: ["qa"] }, w.clock);
    addNote(d.store.root, { id: "old-note", body: "legacy" }, w.clock);
    retireNote(d.store.root, "old-note", w.clock);
    setSecret(d.store.root, { id: "k1", value: SECRET, origins: [ORIGIN] }, { now: w.clock });
    const at = new Date(w.clock).toISOString();
    appendAudit(d.store.root, { at, itemId: "k1", origin: ORIGIN, path: "/v1", method: "GET", outcome: "allowed" });

    const h = track(d);
    const hdr = { "X-Dori-Ui-Token": h.token };
    const plainText = await (await fetch(`${h.url}/api/overview`, { headers: hdr })).text();
    expect([plainText.includes(SECRET), w.calls.length]).toEqual([false, 0]);
    const plain = JSON.parse(plainText) as OverviewRes;
    const laneOk = plain.status.lanes.find((l) => l.key === "lane-ok");
    expect([plain.now, plain.live, plain.status.roles.lead?.inbox.length]).toEqual([w.clock, false, 1]);
    expect(laneOk).toMatchObject({ machine: "mini-2", model: "claude-main" });
    expect([laneOk?.inbox[0]?.state, plain.status.stopped.duty?.reason]).toEqual(["held", "maint"]);
    expect(plain.fleet.map((m) => m.name)).toEqual(["local", "mini-2"]);
    expect(plain.models.cooldowns[0]?.sourceId).toBe("claude-main");
    expect(plain.notes.map((n) => [n.id, n.active])).toEqual([
      ["keep-note", true],
      ["old-note", false],
    ]);
    expect(plain.vault.items[0]).toMatchObject({ id: "k1", last4: "4321" });
    expect(plain.vault.audit[0]?.itemId).toBe("k1");

    const liveText = await (await fetch(`${h.url}/api/overview?live=1`, { headers: hdr })).text();
    expect(liveText).not.toContain(SECRET);
    const live = JSON.parse(liveText) as OverviewRes;
    expect(live.live).toBe(true);
    expect(live.status.lanes.find((l) => l.key === "lane-ok")?.live?.status).toBe("idle");
    expect(live.status.lanes.find((l) => l.key === "lane-err")?.live?.error).toContain("pane socket closed");
    expect(live.status.lanes.find((l) => l.key === "lane-done")?.live).toBeUndefined();
    expect(live.fleet.every((m) => m.online && m.eligible)).toBe(true);
  });

  test("persists inbox, cooldown, notes, vault revoke, and stop mutations and maps Refusal to 400", async () => {
    const w = new World();
    w.clock = 2_000_000;
    const d = w.deps();
    d.store.setRole("lead", href("w1:p1"));
    const held = { at: 1_991_000, state: "ambiguous" as const, detail: "err" };
    d.store.enqueue(href("w1:p1"), { at: 1_990_000, from: "cli", text: "held-1", attempt: held });
    d.store.enqueue(href("w1:p1"), { at: 1_992_000, from: "cli", text: "held-2", attempt: held });
    d.store.enqueue(href("w1:p1"), { at: 1_994_000, from: "cli", text: "queued-3" });
    addModel(d.store.root, { id: "m1", provider: "openai", model: "gpt-5" });
    recordCooldown(d.store.root, "m1", w.clock + 60_000, "quota", w.clock);
    setSecret(d.store.root, { id: "sec-1", value: SECRET, origins: [ORIGIN] }, { now: w.clock });

    const h = track(d);
    const post = (p: string, b: unknown) => postJson(h.url, p, b, { "X-Dori-Ui-Token": h.token });
    const st = async (p: string, b: unknown) => (await post(p, b)).status;

    expect(await st("/api/inbox/action", { target: "lead", action: "resend", index: 1 })).toBe(200);
    expect(d.store.queued(href("w1:p1"))[0]?.attempt).toBeUndefined();
    expect(await st("/api/inbox/action", { target: "lead", action: "ack", index: 2 })).toBe(200);
    expect(d.store.queued(href("w1:p1"))).toHaveLength(2);
    expect(await st("/api/inbox/action", { target: "lead", action: "drop", all: true })).toBe(200);
    expect(d.store.queued(href("w1:p1"))).toHaveLength(0);

    expect(await st("/api/models/cooldown-clear", { id: "m1" })).toBe(200);
    expect(activeCooldowns(d.store.root, w.clock)).toEqual([]);

    expect(await st("/api/notes/add", { id: "ui-note", body: "keep", scope: "global", tags: ["ci"] })).toBe(200);
    expect(listNotes(d.store.root).map((n) => n.id)).toEqual(["ui-note"]);
    expect([await st("/api/notes/retire", { id: "ui-note" }), listNotes(d.store.root).length]).toEqual([200, 0]);

    const rev = await post("/api/vault/revoke", { id: "sec-1" });
    expect([rev.status, (await rev.text()).includes(SECRET)]).toEqual([200, false]);
    expect(listSecrets(d.store.root, { includeRevoked: true })[0]?.revoked).toBe(true);

    expect(await st("/api/stop", { target: "loop", action: "stop", reason: "pause" })).toBe(200);
    expect(d.store.stop("loop")).toEqual({ at: w.clock, reason: "pause" });
    expect(await st("/api/stop", { target: "loop", action: "resume" })).toBe(200);
    expect(d.store.stop("loop")).toBeUndefined();

    // Every Refusal maps to HTTP 400.
    const refusals = await Promise.all([
      st("/api/inbox/action", { target: "lead", action: "ack", index: 1 }),
      st("/api/models/cooldown-clear", { id: "missing-model" }),
      st("/api/notes/add", { id: "BAD ID!", body: "x" }),
      st("/api/vault/revoke", { id: "missing-sec" }),
      st("/api/stop", { target: "other", action: "stop" }),
    ]);
    expect(refusals).toEqual([400, 400, 400, 400, 400]);
  });
});
