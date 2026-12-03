import { describe, expect, test } from "bun:test";
import { writeFileSync } from "node:fs";
import { main } from "../src/cli.ts";
import { setup } from "./harness-setup.ts";

const ALLOWED = "web | app:vault | app:bridge | app:confirm | none";

function withBrief(text: string) {
  const s = setup();
  writeFileSync(s.brief, text);
  const start = () => main(["start", "a-lane", "--brief", s.brief], s.d);
  const add = () => main(["backlog", "add", "an-item", "--brief", s.brief, "--cwd", s.d.store.root], s.d);
  return { ...s, start, add };
}

describe("brief placement gate", () => {
  const NO_LINE = "'Placement:' 줄이 없어요";
  const NO_WHY = "'Why app:' 줄이 꼭 있어야 해요";
  test.each([
    ["no Placement line", "Fix the login.\n", NO_LINE, ALLOWED],
    ["an empty Placement line", "Placement:   \nFix the login.\n", NO_LINE, ALLOWED],
    ["an unknown placement", "Placement: mobile\n", "'Placement: mobile'는 쓸 수 없는 값이에요", ALLOWED],
    ["an app part that is not listed", "Placement: app:chat\nWhy app: x\n", "'Placement: app:chat'는", ALLOWED],
    ["app:* with no Why app line", "Placement: app:vault\n", NO_WHY, "app:vault"],
    ["app:* with a blank Why app line", "Placement: app:bridge\nWhy app:  \n", NO_WHY, "app:bridge"],
  ])("start and backlog add refuse a brief with %s, before opening or saving anything", async (_, text, why, names) => {
    const { w, d, lead, start, add } = withBrief(text);
    for (const run of [start, add]) {
      await expect(run()).rejects.toThrow(why);
      await expect(run()).rejects.toThrow(names);
    }
    expect(d.store.lane("a-lane")).toBeUndefined();
    expect(d.store.item("an-item")).toBeUndefined();
    expect(w.calls).toEqual([]);
    expect(lead.received).toEqual([]);
  });

  test.each([
    ["web", "Placement: web\nFix the login.\n"],
    ["none", "Placement: none\nQA the release.\n"],
    ["app:* with a reason", "Goal: x\nPlacement: app:confirm\nWhy app: the prompt lives in the desktop app\n"],
  ])("start and backlog add take a brief with %s", async (_, text) => {
    const { d, start, add } = withBrief(text);
    expect(await start()).toBe(0);
    expect(d.store.lane("a-lane")!.status).toBe("working");
    expect(await add()).toBe(0);
    expect(d.store.item("an-item")!.status).toBe("open");
  });
});
