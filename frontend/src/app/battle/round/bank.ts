import original from "./questions.json";
import Coding from "./coding-expansion.json";
import MCQ from "./mcq-expansion.json";
import Aptitude from "./aptitude-expansion.json";

// Retain each original 50-slot column. Spread four new columns across
// the rotation so a new student sees fresh material in their first set.
function expand<T>(existing: T[], additions: T[]): T[] {
  const columns = existing.length / 50;
  const result: T[] = [];
  for (let slot = 0; slot < 50; slot++) {
    let old = 0;
    for (let col = 0; col < columns + 4; col++) {
      const fresh = col - old;
      if (fresh < 4 && col === Math.floor(fresh * (columns + 4) / 4)) {
        result.push(additions[fresh * 50 + slot]);
      } else {
        result.push(existing[slot * columns + old++]);
      }
    }
  }
  return result;
}

export default {
  MCQ: expand(original.MCQ, MCQ),
  Aptitude: expand(original.Aptitude, Aptitude),
  Coding: expand(original.Coding, Coding),
  Interview: original.Interview,
};
