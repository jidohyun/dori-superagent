import { existsSync, readFileSync } from "node:fs";
import { Refusal } from "./refusal.ts";

const PLACEMENTS = ["web", "app:vault", "app:bridge", "app:confirm", "none"] as const;
const ALLOWED = "web | app:vault | app:bridge | app:confirm | none";

/**
 * `dori start` and `dori backlog add` take a brief only if it says where the change lives: a `Placement:` line with one
 * of PLACEMENTS, and for an app:* placement a non-empty `Why app:` line. A missing brief file is left to the caller.
 */
export function requirePlacement(briefFile: string): void {
  if (!existsSync(briefFile)) return;
  const text = readFileSync(briefFile, "utf8");
  const placement = /^Placement:[ \t]*(.*)$/m.exec(text)?.[1]?.trim();
  if (!placement)
    throw new Refusal(
      `브리프에 'Placement:' 줄이 없어요. 바뀌는 곳을 한 줄로 적어 주세요.\n` +
        `Placement: ${ALLOWED}\n(none은 제품 코드를 안 바꾸는 일이에요. 예: QA, 조사)`,
    );
  if (!(PLACEMENTS as readonly string[]).includes(placement))
    throw new Refusal(`'Placement: ${placement}'는 쓸 수 없는 값이에요. 이 중 하나만 적어 주세요: ${ALLOWED}`);
  if (placement.startsWith("app:") && !/^Why app:[ \t]*\S/m.test(text))
    throw new Refusal(
      `Placement가 ${placement}이면 'Why app:' 줄이 꼭 있어야 해요. 왜 웹이 아니라 앱에서 바꿔야 하는지 한 줄로 적어 주세요.`,
    );
}
