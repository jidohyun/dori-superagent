import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { main } from "../src/cli.ts";
import type { ExecResult } from "../src/runtime/exec.ts";
import { World } from "./fake.ts";

const SHA = "3e29270aa1b2c3d4e5f60718293a4b5c6d7e8f90";
const OTHER = "0d5e191ff1e2d3c4b5a69788796a5b4c3d2e1f00";
const FILE_SHA = "a".repeat(64);
const URL_ = "https://builds.example/dori-0.2.16-mac.zip?sig=x";
const MAC = "pukubas-macbook-pro";
const FILE = "Downloads/dori-0.2.16-mac.zip";
const PART = `${FILE}.part`;
const on = (timeout: number, ...argv: string[]) => ["exec", "--on", MAC, "--timeout", String(timeout), "--", ...argv];
const CURL = on(600, "curl", "-fsSL", "--proto", "=https", "-o", PART, "--", URL_);
const RM_PART = on(60, "rm", "-f", PART);

function rig() {
  const w = new World();
  const hc: string[][] = [];
  let sum = FILE_SHA;
  let curlCode = 0;
  const exec = async (cmd: string, argv: readonly string[]): Promise<ExecResult> => {
    if (cmd !== "hc") return w.exec(cmd, argv);
    hc.push([...argv]);
    if (argv.includes("curl") && curlCode) return { code: curlCode, stdout: "", stderr: "curl: (22) 403" };
    const stdout = argv.includes("shasum") ? `${sum}  ${PART}\n` : "";
    return { code: 0, stdout, stderr: "" };
  };
  const d = { ...w.deps(), exec };
  const evidence = join(d.store.root, "notes.md");
  writeFileSync(evidence, "install ok, service ok, first answer ok\n");
  const out: string[] = [];
  spyOn(console, "log").mockImplementation((...m: unknown[]) => void out.push(m.join(" ")));
  const pass = (commit: string, platform: string, passed = "install,service,new-dori,first-answer") =>
    main(
      ["build", "pass", "0.2.16", "--commit", commit, "--platform", platform, "--machine", "pukubaui-imac"]
        .concat(["--passed", passed, "--service-path", "/Applications/Dori.app/Contents/MacOS/dori-service"])
        .concat(["--evidence", evidence]),
      d,
    );
  const handoff = (commit: string, ...extra: string[]) =>
    main(["build", "handoff", "0.2.16", "--commit", commit, "--platform", "mac", "--url", URL_, ...extra], d);
  return { d, hc, out, pass, handoff, setSum: (s: string) => (sum = s), failCurl: () => (curlCode = 22) };
}

afterEach(() => {
  (console.log as unknown as { mockRestore?: () => void }).mockRestore?.();
});

describe("build handoff gate (#313)", () => {
  test("refuses a build with no real-machine pass and says how to record one", async () => {
    const { hc, out, handoff } = rig();
    await expect(handoff(SHA, "--to", "pukubas-macbook-pro", "--sha256", FILE_SHA)).rejects.toThrow(
      `no real-machine pass for build 0.2.16 (${SHA}, mac)`,
    );
    await expect(handoff(SHA)).rejects.toThrow("dori build pass 0.2.16 --commit");
    expect(hc).toEqual([]);
    expect(out).toEqual([]);
  });

  test("refuses when the only pass is for another commit or another platform of the same version", async () => {
    const { hc, out, pass, handoff } = rig();
    await pass(OTHER, "mac");
    await pass(SHA, "linux");
    out.length = 0;
    const refused = handoff(SHA, "--to", "pukubas-macbook-pro", "--sha256", FILE_SHA);
    await expect(refused).rejects.toThrow("Passes on record for 0.2.16 are for other builds");
    await expect(handoff(SHA)).rejects.toThrow(`${OTHER} mac on pukubaui-imac`);
    await expect(handoff(SHA)).rejects.toThrow(`${SHA} linux on pukubaui-imac`);
    expect(hc).toEqual([]);
    expect(out).toEqual([]);
  });

  test("refuses an incomplete pass of the same build and names what is missing", async () => {
    const { out, pass, handoff } = rig();
    await pass(SHA, "mac", "install,service");
    expect(out.at(-1)).toContain("incomplete, missing: new-dori, first-answer");
    await expect(handoff(SHA)).rejects.toThrow("pukubaui-imac: new-dori, first-answer");
  });

  test("hands over the link when a complete pass of the same build exists (short sha matches full)", async () => {
    const { out, pass, handoff } = rig();
    expect(await pass(SHA.slice(0, 7), "mac")).toBe(0);
    expect(await handoff(SHA)).toBe(0);
    expect(out.at(-1)).toContain(`HANDOFF 0.2.16 ${SHA} mac passed on pukubaui-imac`);
    expect(out.at(-1)).toContain(`link: ${URL_}`);
  });

  test("with --to downloads to a .part file, checks its sha256, and only then moves it into Downloads", async () => {
    const { hc, out, pass, handoff } = rig();
    await pass(SHA, "mac");
    expect(await handoff(SHA, "--to", MAC, "--sha256", FILE_SHA.toUpperCase())).toBe(0);
    expect(hc).toEqual([CURL, on(60, "shasum", "-a", "256", PART), on(60, "mv", "-f", PART, FILE)]);
    expect(out.at(-1)).toContain(`downloaded to ${MAC}:~/${FILE} (sha256 ok)`);
  });

  test("a sha256 mismatch deletes the .part and never moves anything into place", async () => {
    const { hc, pass, handoff, setSum } = rig();
    await pass(SHA, "mac");
    setSum("b".repeat(64));
    await expect(handoff(SHA, "--to", MAC, "--sha256", FILE_SHA)).rejects.toThrow(
      `removed ${PART}, nothing handed over`,
    );
    expect(hc.at(-1)).toEqual(RM_PART);
    expect(hc.some((c) => c.includes("mv"))).toBe(false);
  });

  test("a failed curl deletes the .part, hands nothing over, and does not echo the link", async () => {
    const { hc, pass, handoff, failCurl } = rig();
    await pass(SHA, "mac");
    failCurl();
    const refused = handoff(SHA, "--to", MAC, "--sha256", FILE_SHA);
    await expect(refused).rejects.toThrow(`curl on ${MAC} failed (22): curl: (22) 403; removed ${PART}`);
    await expect(handoff(SHA, "--to", MAC, "--sha256", FILE_SHA)).rejects.not.toThrow("sig=x");
    expect(hc.filter((c) => !c.includes("curl"))).toEqual([RM_PART, RM_PART]);
  });

  test.each([
    ["file://", "file:///etc/passwd", "--url must be https:, got file:"],
    ["http://", "http://builds.example/d.zip", "--url must be https:, got http:"],
    ["not a URL", "-K", "--url is not a URL"],
  ])("refuses a %s --url with a refusal, before any download or link", async (_, url, why) => {
    const { hc, out, pass, handoff } = rig();
    await pass(SHA, "mac");
    out.length = 0;
    await expect(handoff(SHA, "--url", url)).rejects.toThrow(why);
    await expect(handoff(SHA, "--url", url, "--to", MAC, "--sha256", FILE_SHA)).rejects.toThrow(why);
    expect(hc).toEqual([]);
    expect(out).toEqual([]);
  });

  test("pass refuses a service check with no process path", async () => {
    const { d } = rig();
    const base = ["build", "pass", "0.2.16", "--commit", SHA, "--platform", "mac", "--machine", "m"];
    await expect(main([...base, "--passed", "service", "--evidence", "/nope"], d)).rejects.toThrow(
      "service passed needs --service-path",
    );
  });

  test.each([
    ["a missing file", "missing.md"],
    ["an empty file", "empty.md"],
    ["a directory", "a-dir"],
  ])("pass refuses %s as --evidence and records nothing", async (_, name) => {
    const { d } = rig();
    writeFileSync(join(d.store.root, "empty.md"), "");
    mkdirSync(join(d.store.root, "a-dir"));
    const evidence = join(d.store.root, name);
    const args = ["build", "pass", "0.2.16", "--commit", SHA, "--platform", "mac", "--machine", "m"];
    await expect(main([...args, "--passed", "install", "--evidence", evidence], d)).rejects.toThrow(
      `--evidence ${evidence} must be a non-empty regular file`,
    );
    expect(existsSync(join(d.store.root, "builds"))).toBe(false);
  });
});
