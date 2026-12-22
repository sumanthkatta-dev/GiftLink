/** Carries the name typed on the sample to the create form, without ever putting it in an address. */
import { LIMITS } from "@/lib/limits";

const KEY = "giftlink:for";

export function saveName(name: string): void {
  try {
    // Saved even when empty: it still says someone has come to make a gift.
    sessionStorage.setItem(KEY, name.trim());
  } catch {
    // Storage blocked: the form just starts empty.
  }
}

/** The saved name, once: reading it removes it. null when nobody came from the sample. */
export function takeName(): string | null {
  try {
    const value = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    return value === null ? null : value.trim().slice(0, LIMITS.name);
  } catch {
    return null;
  }
}
