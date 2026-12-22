import { randomBytes, timingSafeEqual } from "node:crypto";
import { DEFAULT_CONCURRENCY, mapConcurrent } from "./concurrency.ts";
import { listMachines, probeFleet } from "./fleet.ts";
import type { Deps } from "./harness.ts";
import { dropQueued, inboxList, releaseHeld, type InboxEntry } from "./inbox-held.ts";
import { addNote, listNotes, retireNote } from "./memory-notes.ts";
import { activeCooldowns, clearCooldown, listModels } from "./models.ts";
import { refText } from "./refs.ts";
import { Refusal } from "./refusal.ts";
import { RuntimeChoiceError } from "./runtime/select.ts";
import type { AgentStatus, SessionRef } from "./runtime/types.ts";
import type { Lane, LaneStatus, Role } from "./store-types.ts";
import { renderUiPage } from "./ui-page.ts";
import { listSecrets, readAudit, revokeSecret } from "./vault-store.ts";

export type UiServerHandle = { readonly url: string; readonly token: string; stop(): void };

type LiveProbe = { status: AgentStatus; shellInFront: boolean; agent?: string } | { error: string };
type RoleSnap = { ref: string; queued: number; inbox: InboxEntry[]; live?: LiveProbe };
type JsonBody = Record<string, unknown>;

const COOKIE_NAME = "dori_ui_token";
const NO_STORE = { "Cache-Control": "no-store" } as const;
const isOpenLane = (s: LaneStatus): boolean => s !== "done" && s !== "lost";
const json = (data: unknown, status = 200): Response => Response.json(data, { status, headers: NO_STORE });
const bearerToken = (req: Request): string | undefined =>
  /^Bearer\s+(\S+)$/i.exec(req.headers.get("authorization")?.trim() ?? "")?.[1];

function tokenMatch(given: string | null | undefined, expected: string): boolean {
  if (!given || !expected) return false;
  const a = Buffer.from(given, "utf8");
  const b = Buffer.from(expected, "utf8");
  return a.byteLength === b.byteLength && timingSafeEqual(a, b);
}

function cookieValue(req: Request, name: string): string | undefined {
  for (const part of (req.headers.get("cookie") ?? "").split(";")) {
    const eq = part.indexOf("=");
    if (eq > 0 && part.slice(0, eq).trim() === name) return part.slice(eq + 1).trim();
  }
  return undefined;
}

function runtimeInfo(d: Deps) {
  try {
    const c = d.choice();
    return { kind: c.kind, source: c.source };
  } catch (e) {
    if (e instanceof RuntimeChoiceError) return { error: e.message };
    throw e;
  }
}

async function probeOne(d: Deps, ref: SessionRef): Promise<LiveProbe> {
  try {
    const p = await d.runtimes.for(ref).probe(ref);
    return { status: p.status, shellInFront: p.shellInFront, ...(p.agent !== undefined ? { agent: p.agent } : {}) };
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
}

async function probeLive(d: Deps, roles: Partial<Record<Role, SessionRef>>, lanes: readonly Lane[]) {
  const rTargets = Object.entries(roles).filter((e): e is [Role, SessionRef] => e[1] !== undefined);
  const lTargets = lanes.filter((l) => isOpenLane(l.status));
  const refs = [...rTargets.map(([, ref]) => ref), ...lTargets.map((l) => l.sessionRef)];
  const results = await mapConcurrent(refs, DEFAULT_CONCURRENCY, (ref) => probeOne(d, ref));
  return {
    roleLive: new Map<Role, LiveProbe>(rTargets.map(([role], i) => [role, results[i]!])),
    laneLive: new Map<string, LiveProbe>(lTargets.map((l, i) => [l.key, results[rTargets.length + i]!])),
  };
}

async function buildOverview(d: Deps, live: boolean) {
  const now = d.now();
  const roles = d.store.roles();
  const lanes = d.store.lanes();
  const empty = { roleLive: new Map<Role, LiveProbe>(), laneLive: new Map<string, LiveProbe>() };
  const [probed, fleet] = live
    ? await Promise.all([probeLive(d, roles, lanes), probeFleet(d)])
    : [empty, listMachines(d.store.root)];
  const rolesSnap: Partial<Record<Role, RoleSnap>> = {};
  for (const [role, ref] of Object.entries(roles)) {
    if (!ref) continue;
    const key = role as Role;
    const inbox = inboxList(d, key).entries;
    const lp = probed.roleLive.get(key);
    rolesSnap[key] = { ref: refText(ref), queued: inbox.length, inbox, ...(lp ? { live: lp } : {}) };
  }
  const lanesSnap = lanes.map((l) => {
    const open = isOpenLane(l.status);
    const inbox = open ? inboxList(d, l.key).entries : [];
    const last = l.log.at(-1);
    const lp = probed.laneLive.get(l.key);
    return {
      key: l.key,
      status: l.status,
      runtime: l.sessionRef.runtime,
      ref: refText(l.sessionRef),
      cwd: l.cwd,
      ...(l.machine !== undefined ? { machine: l.machine } : {}),
      ...(l.model !== undefined ? { model: l.model } : {}),
      ageMinutes: Math.round((now - l.lastActivityAt) / 60_000),
      nudges: l.nudges,
      queued: open ? inbox.length : d.store.queued(l.sessionRef).length,
      inbox,
      ...(last ? { lastLog: { kind: last.kind, text: last.text, at: last.at } } : {}),
      ...(lp ? { live: lp } : {}),
    };
  });
  const backlog = { open: 0, decide: 0, running: 0, done: 0, dropped: 0 };
  for (const item of d.store.items()) {
    backlog[item.status] += 1;
    if (item.status === "open" && item.decision) backlog.decide += 1;
  }
  const dutyStop = d.store.stop("duty");
  const loopStop = d.store.stop("loop");
  const stopped = { ...(dutyStop ? { duty: dutyStop } : {}), ...(loopStop ? { loop: loopStop } : {}) };
  return {
    now,
    live,
    status: { home: d.store.root, runtime: runtimeInfo(d), roles: rolesSnap, lanes: lanesSnap, backlog, stopped },
    fleet,
    models: { sources: listModels(d.store.root), cooldowns: activeCooldowns(d.store.root, now) },
    notes: listNotes(d.store.root, { includeRetired: true }),
    vault: { items: listSecrets(d.store.root, { includeRevoked: true }), audit: readAudit(d.store.root, 30) },
  };
}

async function readJsonBody(req: Request): Promise<JsonBody> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    throw new Refusal("invalid JSON body");
  }
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) throw new Refusal("JSON body must be an object");
  return raw as JsonBody;
}

const reqStr = (body: JsonBody, field: string): string => {
  const val = body[field];
  if (typeof val !== "string" || !val.trim()) throw new Refusal(`${field} must be a non-empty string`);
  return val.trim();
};

const reqPosInt = (val: unknown, msg: string): number => {
  if (typeof val !== "number" || !Number.isInteger(val) || val < 1) throw new Refusal(msg);
  return val;
};

function handlePost(d: Deps, path: string, body: JsonBody): Response {
  if (path === "/api/inbox/action") {
    const target = reqStr(body, "target");
    const action = body["action"];
    if (action === "ack" || action === "resend") {
      const index = reqPosInt(body["index"], "index must be a positive integer");
      return json({ ok: true, paneId: releaseHeld(d, target, index, action), action, index });
    }
    if (action === "drop") {
      const all = body["all"] === true;
      const index = all ? 0 : reqPosInt(body["index"], "index must be a positive integer unless all is true");
      return json({ ok: true, ...dropQueued(d, target, index, all) });
    }
    throw new Refusal('action must be "ack", "resend", or "drop"');
  }
  if (path === "/api/models/cooldown-clear") {
    const id = reqStr(body, "id");
    return json({ ok: true, id, cleared: clearCooldown(d.store.root, id) });
  }
  if (path === "/api/notes/add") {
    const rawScope = body["scope"];
    if (rawScope !== undefined && typeof rawScope !== "string") throw new Refusal("scope must be a string");
    const rawTags = body["tags"];
    if (rawTags !== undefined && (!Array.isArray(rawTags) || !rawTags.every((t) => typeof t === "string")))
      throw new Refusal("tags must be an array of strings");
    const scope = rawScope?.trim();
    const input = { id: reqStr(body, "id"), body: reqStr(body, "body"), ...(scope ? { scope } : {}) };
    return json({ ok: true, note: addNote(d.store.root, rawTags ? { ...input, tags: rawTags } : input, d.now()) });
  }
  if (path === "/api/notes/retire")
    return json({ ok: true, note: retireNote(d.store.root, reqStr(body, "id"), d.now()) });
  if (path === "/api/vault/revoke")
    return json({ ok: true, item: revokeSecret(d.store.root, reqStr(body, "id"), d.now()) });
  if (path === "/api/stop") {
    const target = body["target"];
    if (target !== "duty" && target !== "loop") throw new Refusal('target must be "duty" or "loop"');
    const action = body["action"];
    if (action !== "stop" && action !== "resume") throw new Refusal('action must be "stop" or "resume"');
    if (action === "stop") {
      const raw = body["reason"];
      d.store.setStop(d.now(), typeof raw === "string" && raw.trim() ? raw.trim() : "stopped from ui", target);
      return json({ ok: true, target, stopped: d.store.stop(target) ?? null });
    }
    d.store.clearStop(target);
    return json({ ok: true, target, stopped: null });
  }
  return json({ error: "not found" }, 404);
}

export function startUiServer(d: Deps, opts?: { readonly port?: number; readonly token?: string }): UiServerHandle {
  const token = opts?.token ?? randomBytes(32).toString("hex");
  const server = Bun.serve({
    hostname: "127.0.0.1",
    port: opts?.port ?? 0,
    async fetch(req: Request): Promise<Response> {
      const url = new URL(req.url);
      if (req.method === "GET" && url.pathname === "/") {
        const qOk = tokenMatch(url.searchParams.get("token"), token);
        if (!qOk && !tokenMatch(cookieValue(req, COOKIE_NAME), token)) {
          return new Response("Unauthorized: open the URL with ?token=...", {
            status: 401,
            headers: { "Content-Type": "text/plain; charset=utf-8", ...NO_STORE },
          });
        }
        const headers: Record<string, string> = { "Content-Type": "text/html; charset=utf-8", ...NO_STORE };
        if (qOk) headers["Set-Cookie"] = `${COOKIE_NAME}=${token}; HttpOnly; SameSite=Strict; Path=/`;
        return new Response(renderUiPage(token), { status: 200, headers });
      }
      if (!url.pathname.startsWith("/api/")) return json({ error: "not found" }, 404);
      try {
        if (req.method === "GET") {
          const ok =
            tokenMatch(cookieValue(req, COOKIE_NAME), token) ||
            tokenMatch(bearerToken(req), token) ||
            tokenMatch(req.headers.get("x-dori-ui-token"), token);
          if (!ok) return json({ error: "unauthorized" }, 401);
          return url.pathname === "/api/overview"
            ? json(await buildOverview(d, url.searchParams.get("live") === "1"))
            : json({ error: "not found" }, 404);
        }
        if (req.method === "POST") {
          if (!tokenMatch(req.headers.get("x-dori-ui-token"), token)) return json({ error: "unauthorized" }, 401);
          return handlePost(d, url.pathname, await readJsonBody(req));
        }
        return json({ error: "not found" }, 404);
      } catch (e) {
        return json({ error: e instanceof Error ? e.message : String(e) }, e instanceof Refusal ? 400 : 500);
      }
    },
  });
  return { url: server.url.origin, token, stop: () => void server.stop(true) };
}
