/**
 * The only file that touches gift storage.
 *
 * Gifts live in Cloud Firestore when the Firebase env vars are set
 * (see lib/firestore-store.ts), and in a local JSON file (data/gifts.json)
 * otherwise, which is handy for local development.
 */
import "server-only";
import { randomBytes } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import type { WrapStyle } from "@/lib/wraps";
import { firestoreConfigured, firestoreStore } from "@/lib/firestore-store";
import { withDefaults } from "@/lib/gift-defaults";
import type { Occasion } from "@/lib/occasions";
import type { SongId } from "@/lib/songs";
import type { ReportReason } from "@/lib/reports";

export type { WrapStyle };

export interface Gift {
  id: string;
  /** Secret that unlocks the sender's manage page. */
  manageKey: string;
  /** null only for occasion gifts, which are a message on its own. */
  url: string | null;
  /** null for an ordinary link gift, and on gifts saved before occasions existed. */
  occasion: Occasion | null;
  receiverName: string;
  senderName: string;
  note: string;
  wrapStyle: WrapStyle;
  /** ISO 8601 in UTC, or null when the gift opens straight away. */
  unlockAt: string | null;
  secretQuestion: string | null;
  /** Salted hash of the answer. The plain answer is never stored. */
  secretAnswerHash: string | null;
  ogTitle: string | null;
  ogImage: string | null;
  /** ISO 8601 in UTC. */
  createdAt: string;
  /** ISO 8601 in UTC, or null until the receiver reaches the reveal. */
  openedAt: string | null;
  /** The opening line and sign-off of a Christmas card. null when there is none. */
  opening: string | null;
  signOff: string | null;
  /** The song a Christmas card opens with. null on link gifts. */
  song: SongId | null;
  /** How many photos are stored beside the gift. They are read separately. */
  photoCount: number;
  /** How many different visitors reported the gift. Missing on older gifts, meaning 0. */
  reportCount?: number;
}

export type NewGift = Omit<Gift, "id" | "createdAt" | "openedAt" | "reportCount" | "photoCount">;

export interface Photo {
  /** JPEG bytes. */
  data: Buffer;
  text: string;
}

/** Gifts with this many reports stop opening. */
export const TAKEDOWN_REPORTS = 3;

export function isTakenDown(gift: Pick<Gift, "reportCount">): boolean {
  return (gift.reportCount ?? 0) >= TAKEDOWN_REPORTS;
}

export interface Report {
  giftId: string;
  reason: ReportReason;
  /** ISO 8601 in UTC. */
  createdAt: string;
  /** Salted hash of the reporter's IP, so one visitor counts once. */
  reporter: string;
}

export type ReportOutcome = "added" | "duplicate" | "not_found";

export interface GiftStore {
  /** Saves the gift and its photos together: a gift never exists with photos missing. */
  createGift(input: NewGift, photos: Photo[]): Promise<Gift>;
  /** In the order the sender chose. */
  getPhotos(id: string): Promise<Photo[]>;
  /** Removes the gift and all its photos. */
  deleteGift(id: string): Promise<void>;
  getGift(id: string): Promise<Gift | null>;
  /** Sets openedAt the first time it is called. Later calls change nothing. */
  markOpened(id: string): Promise<Gift | null>;
  /** Saves a report and counts it on the gift, once per reporter per gift. */
  addReport(report: Report): Promise<ReportOutcome>;
}

// ---------------------------------------------------------------------------
// Local JSON file implementation
// ---------------------------------------------------------------------------

const DATA_FILE = path.join(process.cwd(), "data", "gifts.json");
const REPORTS_FILE = path.join(process.cwd(), "data", "reports.json");
const ID_PATTERN = /^[A-Za-z0-9_-]{6,32}$/;
/** data/photos/<gift id>/<index>.jpg, with the texts in texts.json beside them. */
const PHOTOS_DIR = path.join(process.cwd(), "data", "photos");

type GiftMap = Record<string, Gift>;

async function readAll(): Promise<GiftMap> {
  try {
    return JSON.parse(await readFile(DATA_FILE, "utf8")) as GiftMap;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return {};
    throw error;
  }
}

async function writeAll(gifts: GiftMap): Promise<void> {
  await mkdir(path.dirname(DATA_FILE), { recursive: true });
  // Written beside the real file and swapped in, so a crash can't leave half a file.
  await writeFile(`${DATA_FILE}.tmp`, JSON.stringify(gifts, null, 2), "utf8");
  await rename(`${DATA_FILE}.tmp`, DATA_FILE);
}

async function readReports(): Promise<Report[]> {
  try {
    return JSON.parse(await readFile(REPORTS_FILE, "utf8")) as Report[];
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
    throw error;
  }
}

// Writes run one at a time so two requests cannot overwrite each other.
let queue: Promise<unknown> = Promise.resolve();
function exclusive<T>(task: () => Promise<T>): Promise<T> {
  const run = queue.then(task, task);
  queue = run.catch(() => undefined);
  return run;
}

const fileStore: GiftStore = {
  createGift(input, photos) {
    return exclusive(async () => {
      const gifts = await readAll();
      let id = randomBytes(8).toString("base64url");
      while (Object.hasOwn(gifts, id)) id = randomBytes(8).toString("base64url");
      const gift: Gift = {
        ...input,
        id,
        createdAt: new Date().toISOString(),
        openedAt: null,
        photoCount: photos.length,
      };
      gifts[id] = gift;
      const folder = path.join(PHOTOS_DIR, id);
      try {
        // Photos first, the gift last: it becomes visible only once they are all there.
        if (photos.length) {
          await mkdir(folder, { recursive: true });
          await Promise.all(photos.map((photo, i) => writeFile(path.join(folder, `${i}.jpg`), photo.data)));
          await writeFile(path.join(folder, "texts.json"), JSON.stringify(photos.map((photo) => photo.text)), "utf8");
        }
        await writeAll(gifts);
      } catch (error) {
        await rm(folder, { recursive: true, force: true });
        throw error;
      }
      return gift;
    });
  },

  async getGift(id) {
    if (!ID_PATTERN.test(id)) return null;
    await queue;
    const gifts = await readAll();
    return Object.hasOwn(gifts, id) ? withDefaults(gifts[id]) : null;
  },

  async getPhotos(id) {
    if (!ID_PATTERN.test(id)) return [];
    await queue;
    const folder = path.join(PHOTOS_DIR, id);
    let texts: string[];
    try {
      texts = JSON.parse(await readFile(path.join(folder, "texts.json"), "utf8")) as string[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") return [];
      throw error;
    }
    return Promise.all(texts.map(async (text, i) => ({ data: await readFile(path.join(folder, `${i}.jpg`)), text })));
  },

  deleteGift(id) {
    return exclusive(async () => {
      if (!ID_PATTERN.test(id)) return;
      const gifts = await readAll();
      if (!Object.hasOwn(gifts, id)) return;
      delete gifts[id];
      await writeAll(gifts);
      await rm(path.join(PHOTOS_DIR, id), { recursive: true, force: true });
    });
  },

  markOpened(id) {
    return exclusive(async () => {
      if (!ID_PATTERN.test(id)) return null;
      const gifts = await readAll();
      if (!Object.hasOwn(gifts, id)) return null;
      const gift = gifts[id];
      if (!gift.openedAt) {
        gift.openedAt = new Date().toISOString();
        await writeAll(gifts);
      }
      return withDefaults(gift);
    });
  },

  addReport(report) {
    return exclusive(async () => {
      if (!ID_PATTERN.test(report.giftId)) return "not_found";
      const gifts = await readAll();
      if (!Object.hasOwn(gifts, report.giftId)) return "not_found";
      const reports = await readReports();
      if (reports.some((r) => r.giftId === report.giftId && r.reporter === report.reporter)) return "duplicate";
      reports.push(report);
      await mkdir(path.dirname(REPORTS_FILE), { recursive: true });
      await writeFile(REPORTS_FILE, JSON.stringify(reports, null, 2), "utf8");
      const gift = gifts[report.giftId];
      gift.reportCount = (gift.reportCount ?? 0) + 1;
      await writeAll(gifts);
      return "added";
    });
  },
};

// ---------------------------------------------------------------------------
// Which store is used
// ---------------------------------------------------------------------------

// Firestore when its env vars are set (production), the local file otherwise (development).
// On Vercel the disk is read-only, so the file store can only fail there: say why in the logs.
if (!firestoreConfigured() && process.env.VERCEL) {
  console.error(
    "GiftLink: FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL and FIREBASE_PRIVATE_KEY are not set. " +
      "Gifts cannot be saved on Vercel without them.",
  );
}

const store: GiftStore = firestoreConfigured() ? firestoreStore : fileStore;

export const createGift = store.createGift;
export const getPhotos = store.getPhotos;
export const deleteGift = store.deleteGift;
export const getGift = store.getGift;
export const markOpened = store.markOpened;
export const addReport = store.addReport;
