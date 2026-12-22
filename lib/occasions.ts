/**
 * Occasion gifts: a message on its own, with no link to wrap.
 * Safe to import from client and server code. To add one, list it here,
 * then give it words in lib/messages.ts and a look in app/globals.css.
 */
export const OCCASIONS = ["christmas"] as const;

export type Occasion = (typeof OCCASIONS)[number];

/** Shown locked in the create picker until they are built. */
export const UPCOMING_OCCASIONS = ["birthday", "newYear", "valentines"] as const;

export function isOccasion(value: unknown): value is Occasion {
  return typeof value === "string" && (OCCASIONS as readonly string[]).includes(value);
}

/** Gifts saved before occasions existed have no value: they are link gifts. */
export function normalizeOccasion(value: unknown): Occasion | null {
  return isOccasion(value) ? value : null;
}
