import { afterEach, describe, expect, spyOn, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { main } from "../src/cli.ts";
import type { ExecResult } from "../src/runtime/exec.ts";
import { World } from "./fake.ts";

const SHA = "3e29270aa1b2c3d4e5f60718293a4b5c6d7e8f90";
const OTHER = "0d5e191ff1e2d3c4b5a69788796a5b4c3d2e1f00";
const FILE_SHA = "a".repeat(64);
const URL_ = "https://builds.example/dori-0.2.16-mac.zip?sig=x";

function rig() {
  const w = new World();
  const hc: string[][] = [];
  let sum = FILE_SHA;
  const exec = async (cmd: string, argv: readonly string[]): Promise<ExecResult> => {
    if (cmd !== "hc") return w.exec(cmd, argv);
    hc.push([...argv]);
    const stdout = argv.includes("shasum") ? `${sum}  Downloads/dori-0.2.16-mac.zip\n` : "";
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
  return { d, hc, out, pass, handoff, setSum: (s: string) => (sum = s) };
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

  test("with --to downloads into that machine's Downloads and checks sha256", async () => {
    const { hc, out, pass, handoff } = rig();
    await pass(SHA, "mac");
    expect(await handoff(SHA, "--to", "pukubas-macbook-pro", "--sha256", FILE_SHA.toUpperCase())).toBe(0);
    expect(hc).toEqual([
      ["exec", "--on", "pukubas-macbook-pro", "--timeout", "600", "--", "curl", "-fsSL", "-o"].concat([
        "Downloads/dori-0.2.16-mac.zip",
        URL_,
      ]),
      ["exec", "--on", "pukubas-macbook-pro", "--timeout", "60", "--", "shasum", "-a", "256"].concat([
        "Downloads/dori-0.2.16-mac.zip",
      ]),
    ]);
    expect(out.at(-1)).toContain("downloaded to pukubas-macbook-pro:~/Downloads/dori-0.2.16-mac.zip (sha256 ok)");
  });

  test("removes a download whose sha256 does not match and hands nothing over", async () => {
    const { hc, pass, handoff, setSum } = rig();
    await pass(SHA, "mac");
    setSum("b".repeat(64));
    await expect(handoff(SHA, "--to", "pukubas-macbook-pro", "--sha256", FILE_SHA)).rejects.toThrow(
      "removed it, nothing handed over",
    );
    expect(hc.at(-1)).toEqual(
      ["exec", "--on", "pukubas-macbook-pro", "--timeout", "60", "--"].concat(
        ["rm", "-f"],
        ["Downloads/dori-0.2.16-mac.zip"],
      ),
    );
  });

  test("pass refuses a service check with no process path and evidence that does not exist", async () => {
    const { d } = rig();
    const base = ["build", "pass", "0.2.16", "--commit", SHA, "--platform", "mac", "--machine", "m"];
    await expect(main([...base, "--passed", "service", "--evidence", "/nope"], d)).rejects.toThrow(
      "service passed needs --service-path",
    );
    await expect(main([...base, "--passed", "install", "--evidence", "/nope/x"], d)).rejects.toThrow(
      "no evidence at /nope/x",
    );
  });
});
