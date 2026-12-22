"use server";

import { headers } from "next/headers";
import { cleanJpeg } from "@/lib/jpeg";
import { LIMITS } from "@/lib/limits";
import type { ErrorKey } from "@/lib/messages";
import { checkHost } from "@/lib/network";
import { isOccasion } from "@/lib/occasions";
import { fetchOg } from "@/lib/og";
import { clientIpHash, consume } from "@/lib/rate-limit";
import { isReportReason } from "@/lib/reports";
import { checkSafeBrowsing, isOwnSite, ownHosts } from "@/lib/safety";
import { answerMatches, hashAnswer, keysMatch, newManageKey } from "@/lib/secret";
import { DEFAULT_SONG, isSongId, type SongId } from "@/lib/songs";
import {
  addReport,
  createGift,
  deleteGift,
  getGift,
  getPhotos,
  isTakenDown,
  markOpened,
  type Gift,
  type Photo,
} from "@/lib/store";
import { isWrapStyle } from "@/lib/wraps";

export interface CreateGiftInput {
  /** "" for a link gift, otherwise one of lib/occasions.ts. */
  occasion: string;
  url: string;
  receiverName: string;
  senderName: string;
  note: string;
  wrapStyle: string;
  /** ISO 8601 in UTC, or "" for no unlock time. */
  unlockAt: string;
  secretQuestion: string;
  secretAnswer: string;
  /** The next four are for Christmas gifts and ignored otherwise. */
  opening?: string;
  signOff?: string;
  song?: string;
  photos?: { file: Blob; text: string }[];
}

export type CreateField = keyof CreateGiftInput | "form";
export type CreateErrors = Partial<Record<CreateField, ErrorKey>>;

export type CreateGiftResult =
  | { ok: true; id: string; key: string }
  | { ok: false; errors: CreateErrors };

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

/** Checks every photo: how many, their size, that they are JPEGs, and their text. */
async function readPhotos(value: unknown): Promise<Photo[] | ErrorKey> {
  if (value === undefined) return [];
  if (!Array.isArray(value) || value.length > LIMITS.photos) return "photoCount";
  const photos: Photo[] = [];
  for (const item of value as { file?: unknown; text?: unknown }[]) {
    const file = item?.file;
    if (!(file instanceof Blob) || file.size > LIMITS.photoBytes) return "photoInvalid";
    if (typeof item.text !== "string") return "photoInvalid";
    const words = item.text.replace(/\r\n?/g, "\n").trim();
    if (words.length > LIMITS.photoText) return "photoTextLong";
    const data = cleanJpeg(Buffer.from(await file.arrayBuffer()));
    if (!data) return "photoInvalid";
    photos.push({ data, text: words });
  }
  return photos;
}

function parseHttpsUrl(value: string): URL | null {
  try {
    const url = new URL(value);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    // Names without a dot are refused, except IPv6 literals and local names,
    // which get the clearer "private address" message further on.
    const host = url.hostname.toLowerCase();
    if (!host.includes(".") && !host.startsWith("[") && host !== "localhost") return null;
    return url;
  } catch {
    return null;
  }
}

export async function createGiftAction(input: CreateGiftInput): Promise<CreateGiftResult> {
  const errors: CreateErrors = {};

  const occasionRaw = text(input?.occasion);
  if (occasionRaw && !isOccasion(occasionRaw)) return { ok: false, errors: { occasion: "occasionInvalid" } };
  const occasion = isOccasion(occasionRaw) ? occasionRaw : null;

  // An occasion gift is only a message: no link, and always the card.
  const rawUrl = occasion ? "" : text(input?.url);
  const receiverName = text(input?.receiverName);
  const senderName = text(input?.senderName);
  const note = text(input?.note).replace(/\r\n?/g, "\n");
  const opening = occasion ? text(input?.opening) : "";
  const signOff = occasion ? text(input?.signOff) : "";
  const songRaw = occasion ? text(input?.song) : "";
  const wrapStyle = occasion ? "card" : text(input?.wrapStyle);
  const unlockRaw = text(input?.unlockAt);
  const secretQuestion = text(input?.secretQuestion);
  const secretAnswer = text(input?.secretAnswer);

  const url = rawUrl.length <= LIMITS.url ? parseHttpsUrl(rawUrl) : null;
  if (!occasion && !rawUrl) errors.url = "required";
  else if (!occasion && !url) errors.url = "urlInvalid";

  if (!receiverName) errors.receiverName = "required";
  else if (receiverName.length > LIMITS.name) errors.receiverName = "tooLong";

  if (!senderName) errors.senderName = "required";
  else if (senderName.length > LIMITS.name) errors.senderName = "tooLong";

  if (occasion && !note) errors.note = "required";
  else if (note.length > (occasion ? LIMITS.message : LIMITS.note)) errors.note = "tooLong";

  if (opening.length > LIMITS.opening) errors.opening = "tooLong";
  if (signOff.length > LIMITS.signOff) errors.signOff = "tooLong";

  let song: SongId | null = null;
  if (occasion) {
    if (!songRaw) song = DEFAULT_SONG;
    else if (isSongId(songRaw)) song = songRaw;
    else errors.song = "songInvalid";
  }

  const photos = occasion ? await readPhotos(input?.photos) : [];
  if (typeof photos === "string") errors.photos = photos;

  if (!isWrapStyle(wrapStyle)) errors.wrapStyle = "wrapInvalid";

  let unlockAt: string | null = null;
  if (unlockRaw) {
    const time = Date.parse(unlockRaw);
    if (Number.isNaN(time)) errors.unlockAt = "dateInvalid";
    else unlockAt = new Date(time).toISOString();
  }

  if (Boolean(secretQuestion) !== Boolean(secretAnswer)) {
    errors[secretQuestion ? "secretAnswer" : "secretQuestion"] = "secretPair";
  } else if (secretQuestion.length > LIMITS.question) {
    errors.secretQuestion = "tooLong";
  } else if (secretAnswer.length > LIMITS.answer) {
    errors.secretAnswer = "tooLong";
  }

  if (!isWrapStyle(wrapStyle) || typeof photos === "string" || Object.keys(errors).length > 0) {
    return { ok: false, errors };
  }

  try {
    // Every attempt that gets this far counts, so the checks below can't be probed endlessly.
    const limit = await consume("create", await clientIpHash());
    if (!limit.allowed) return { ok: false, errors: { form: "rateLimited" } };

    // Only link gifts have anything to check or preview.
    if (url) {
      const requestHeaders = await headers();
      const requestHost = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host");
      if (isOwnSite(url, ownHosts(requestHost))) return { ok: false, errors: { url: "urlSelf" } };

      // A host that doesn't resolve is allowed: it may be a DNS hiccup, and nothing is fetched from it.
      if ((await checkHost(url.hostname)) === "private") return { ok: false, errors: { url: "urlPrivate" } };

      if ((await checkSafeBrowsing(url.toString())) === "unsafe") {
        console.warn(`GiftLink: refused a link flagged by Safe Browsing (${url.hostname})`);
        return { ok: false, errors: { url: "urlUnsafe" } };
      }
    }

    const og = url ? await fetchOg(url.toString()) : { title: null, image: null };
    const gift = await createGift(
      {
        manageKey: newManageKey(),
        url: url?.toString() ?? null,
        occasion,
        receiverName,
        senderName,
        note,
        wrapStyle,
        unlockAt,
        secretQuestion: secretQuestion || null,
        secretAnswerHash: secretAnswer ? hashAnswer(secretAnswer) : null,
        ogTitle: og.title,
        ogImage: og.image,
        opening: opening || null,
        signOff: signOff || null,
        song,
      },
      photos,
    );
    return { ok: true, id: gift.id, key: gift.manageKey };
  } catch (error) {
    console.error("createGift failed", error);
    return { ok: false, errors: { form: "generic" } };
  }
}

type AnswerVerdict = "correct" | "wrong" | "limited";

/**
 * Every attempt is counted before the answer is checked, so a burst of
 * guesses can't slip past the limit. A correct answer hands its attempt back:
 * only wrong answers use up the 10 per hour.
 */
async function verifyAnswer(gift: Gift, answer: string): Promise<AnswerVerdict> {
  if (!gift.secretAnswerHash) return "correct";
  const limit = await consume("answer", `${gift.id}_${await clientIpHash()}`);
  if (!limit.allowed) return "limited";
  if (answerMatches(text(answer).slice(0, 500), gift.secretAnswerHash)) {
    await limit.release();
    return "correct";
  }
  return "wrong";
}

export type AnswerResult = { status: AnswerVerdict | "not_found" | "taken_down" };

/** Checks the secret answer without revealing anything about the gift. */
export async function checkAnswerAction(id: string, answer: string): Promise<AnswerResult> {
  const gift = await getGift(text(id));
  if (!gift) return { status: "not_found" };
  if (isTakenDown(gift)) return { status: "taken_down" };
  return { status: await verifyAnswer(gift, answer) };
}

export interface RevealedGift {
  /** null for occasion gifts. */
  url: string | null;
  note: string;
  ogTitle: string | null;
  ogImage: string | null;
  opening: string | null;
  signOff: string | null;
  /** How many photos are on their way. */
  photoCount: number;
  /** Sent after the rest, so photos never hold up the message. */
  photos: Promise<RevealedPhoto[]>;
}

export interface RevealedPhoto {
  src: string;
  text: string;
}

export type RevealResult =
  | { status: "ok"; gift: RevealedGift }
  | { status: "locked"; serverNow: number }
  | { status: "wrong_answer" }
  | { status: "limited" }
  | { status: "taken_down" }
  | { status: "not_found" };

/**
 * The only way the wrapped URL and note reach the browser. The unlock time
 * and the secret answer are enforced here, on the server, so neither can be
 * skipped by reading the page source.
 */
export async function revealGiftAction(id: string, answer: string): Promise<RevealResult> {
  const gift = await getGift(text(id));
  if (!gift) return { status: "not_found" };
  if (isTakenDown(gift)) return { status: "taken_down" };

  if (gift.unlockAt && Date.parse(gift.unlockAt) > Date.now()) {
    return { status: "locked", serverNow: Date.now() };
  }

  const verdict = await verifyAnswer(gift, answer);
  if (verdict === "limited") return { status: "limited" };
  if (verdict === "wrong") return { status: "wrong_answer" };

  await markOpened(gift.id);
  const { url, note, ogTitle, ogImage, opening, signOff, photoCount } = gift;
  // Not awaited: the answer above goes out first and the photos stream in behind it.
  const photos = photoCount ? photosFor(gift.id) : Promise.resolve([]);
  return { status: "ok", gift: { url, note, ogTitle, ogImage, opening, signOff, photoCount, photos } };
}

/** Photos travel inside the response: they have no address of their own. */
async function photosFor(id: string): Promise<RevealedPhoto[]> {
  try {
    const photos = await getPhotos(id);
    return photos.map(({ data, text }) => ({ src: `data:image/jpeg;base64,${data.toString("base64")}`, text }));
  } catch (error) {
    console.error("getPhotos failed", error);
    return [];
  }
}

/** Removes a Christmas gift and its photos. Needs the manage key. */
export async function deleteGiftAction(id: string, key: string): Promise<{ ok: boolean }> {
  try {
    const gift = await getGift(text(id));
    if (!gift || !gift.occasion || !keysMatch(text(key), gift.manageKey)) return { ok: false };
    await deleteGift(gift.id);
    return { ok: true };
  } catch (error) {
    console.error("deleteGift failed", error);
    return { ok: false };
  }
}

export type ReportResult = { ok: boolean };

/** Saves a report. Each visitor counts once per gift; enough reports take the gift down. */
export async function reportGiftAction(id: string, reason: string): Promise<ReportResult> {
  const giftId = text(id);
  if (!isReportReason(reason)) return { ok: false };
  try {
    const reporter = await clientIpHash();
    const limit = await consume("report", reporter);
    if (!limit.allowed) return { ok: false };
    const outcome = await addReport({ giftId, reason, reporter, createdAt: new Date().toISOString() });
    // A repeat report from the same visitor still gets a thank-you: nothing to fix on their side.
    return { ok: outcome !== "not_found" };
  } catch (error) {
    console.error("reportGift failed", error);
    return { ok: false };
  }
}
