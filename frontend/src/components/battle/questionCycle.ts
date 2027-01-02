import type { Track } from "./PlacementRounds";

// Server checkpoints store a shuffled permutation of 50 slots per set.
// Each successive set takes the next column of the interleaved bank.
export const totals = { MCQ: 450, Interview: 250, Coding: 250, Aptitude: 750 };
export function questionIndex(t: Track, rounds: number, slot: number) {
  const sets = totals[t] / 50;
  const set = Math.floor(rounds * (t === "Coding" ? 2 : 5) / 50) % sets;
  return slot * sets + set;
}
export function covered(t: Track, rounds: number) {
  const count = rounds * (t === "Coding" ? 2 : 5);
  return count ? (count - 1) % totals[t] + 1 : 0;
}
