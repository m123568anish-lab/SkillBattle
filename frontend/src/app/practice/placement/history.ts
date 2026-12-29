import type { ReviewItem } from "@/components/assessment/AnswerReview";
import { read } from "./saved";
export type Card = ReviewItem & {
  options: string[];
  step: number;
  due: number;
  stamp: number;
};
export const historyKey = (account: string) => account + ":history";
export function record(
  account: string,
  items: (ReviewItem & { options: string[] })[],
  stamp: number,
) {
  const key = historyKey(account);
  const history = read<Card[]>(key, []);
  const rows = items.filter(
    (item) => item.answer && item.options.includes(item.answer),
  );
  const fresh = rows.filter(
    (item) =>
      !history.some((h) => h.prompt === item.prompt && h.stamp >= stamp),
  );
  const next = [
    ...fresh.map((item) => ({ ...item, stamp, step: 0, due: Date.now() })),
    ...history.filter((h) => !fresh.some((item) => item.prompt === h.prompt)),
  ].slice(0, 120);
  try {
    localStorage.setItem(key, JSON.stringify(next));
    return true;
  } catch {
    return false;
  }
}
