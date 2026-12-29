import { useState } from "react";
export function read<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? initial;
  } catch {
    return initial;
  }
}
export function useSaved<T>(key: string, initial: T) {
  const [value, set] = useState<T>(() => read(key, initial));
  const [error, fail] = useState(false);
  function save(next: T) {
    set(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
      fail(false);
    } catch {
      fail(true);
    }
  }
  return [value, save, error] as const;
}
