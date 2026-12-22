/** The songs a Christmas gift can open with. Safe to import from client and server code. */
export const SONG_IDS = ["jingle", "wish", "silent", "none"] as const;

export type SongId = (typeof SONG_IDS)[number];

/** Also what gifts saved before songs existed get. */
export const DEFAULT_SONG: SongId = "jingle";

export function isSongId(value: unknown): value is SongId {
  return typeof value === "string" && (SONG_IDS as readonly string[]).includes(value);
}

export function normalizeSong(value: unknown): SongId {
  return isSongId(value) ? value : DEFAULT_SONG;
}
