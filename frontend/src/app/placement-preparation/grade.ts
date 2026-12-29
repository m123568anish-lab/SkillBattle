"use server";
import { solutions } from "./papers";

export async function grade(set: number, picks: number[]) {
  if (
    !Number.isInteger(set) ||
    set < 0 ||
    set > 6 ||
    !Array.isArray(picks) ||
    picks.length !== 3 ||
    picks.some((p) => !Number.isInteger(p) || p < 0 || p > 3)
  )
    throw new Error("Invalid selections");
  return solutions(set).map((solution, i) => ({
    ...solution,
    correct: solution.answer === picks[i],
  }));
}
