/**
 * Kept apart from the two stores: store.ts imports the Firestore one, so anything
 * both need at run time must not live in either.
 */
import { normalizeOccasion } from "@/lib/occasions";
import { normalizeSong } from "@/lib/songs";
import type { Gift } from "@/lib/store";
import { normalizeWrap } from "@/lib/wraps";

/**
 * Older gifts may hold a retired wrap name, or lack newer fields. Reads fill in current values;
 * the file is not rewritten. Both stores read through this.
 */
export function withDefaults(gift: Gift): Gift {
  const occasion = normalizeOccasion(gift.occasion);
  return {
    ...gift,
    wrapStyle: normalizeWrap(gift.wrapStyle),
    occasion,
    opening: gift.opening ?? null,
    signOff: gift.signOff ?? null,
    song: occasion ? normalizeSong(gift.song) : null,
    photoCount: gift.photoCount ?? 0,
  };
}
