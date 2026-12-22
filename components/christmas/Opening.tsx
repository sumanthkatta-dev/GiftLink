"use client";

/**
 * The opening of a Christmas card: closed card, breaking seal, message and photos, with snow and
 * sound. Real gifts, the sample and the sender's preview all use this. It knows nothing about
 * the server: whoever uses it supplies what is inside.
 */
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { haptic } from "@/components/celebration/Celebration";
import { XmasCard } from "@/components/christmas/Card";
import { playMusic, prepare, setMuted, stopMusic } from "@/components/christmas/music";
import { Scene, type SceneHandle } from "@/components/christmas/Scene";
import { SoundToggle } from "@/components/SoundToggle";
import { m } from "@/lib/messages";
import type { SongId } from "@/lib/songs";

export interface OpeningPhoto {
  src: string;
  text: string;
}

export interface OpeningContent {
  opening: string | null;
  message: string;
  signOff: string | null;
  photoCount: number;
  photos: Promise<OpeningPhoto[]>;
}

/** The cover waits at least this long, so the seal and band are gone before it turns. */
const COVER_AT_MS = 1100;
/** Shared with link gifts: a viewer who turned sound off stays muted. */
const SOUND_KEY = "giftlink:sound";

const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));
const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// ------------------------------------------------------------------ Photos

function Chevron({ d }: { d: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
      <path d={d} />
    </svg>
  );
}

function Carousel({ photos, onShow }: { photos: OpeningPhoto[]; onShow: (index: number) => void }) {
  const reel = useRef<HTMLDivElement>(null);
  const [at, setAt] = useState(0);

  useEffect(() => onShow(at), [at, onShow]);

  function onScroll() {
    const el = reel.current!;
    const middle = el.getBoundingClientRect().left + el.clientWidth / 2;
    let best = 0;
    let distance = Infinity;
    [...el.children].forEach((child, i) => {
      const box = child.getBoundingClientRect();
      const d = Math.abs(box.left + box.width / 2 - middle);
      if (d < distance) {
        distance = d;
        best = i;
      }
    });
    setAt(best);
  }

  function slide(step: number) {
    const el = reel.current!;
    const target = el.children[at + step] as HTMLElement | undefined;
    if (!target) return;
    const box = target.getBoundingClientRect();
    const own = el.getBoundingClientRect();
    el.scrollBy({
      left: box.left + box.width / 2 - (own.left + own.width / 2),
      behavior: prefersReducedMotion() ? "auto" : "smooth",
    });
  }

  function onKeyDown(event: KeyboardEvent) {
    const step = event.key === "ArrowLeft" ? -1 : event.key === "ArrowRight" ? 1 : 0;
    if (!step) return;
    event.preventDefault();
    slide(step);
  }

  return (
    <>
      <div ref={reel} className="xm-reel" tabIndex={0} role="region" aria-label={m.christmas.photosRegion} onScroll={onScroll} onKeyDown={onKeyDown}>
        {photos.map((photo, i) => (
          <figure key={i} className="xm-print">
            {/* The photo is already in the browser, so there is nothing for next/image to fetch. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photo.src} alt={m.christmas.photoAlt(i + 1)} />
            <figcaption>{photo.text}</figcaption>
          </figure>
        ))}
      </div>
      {photos.length > 1 && (
        <div className="flex items-center gap-3.5">
          <button type="button" className="xm-nav" aria-label={m.christmas.previous} disabled={at === 0} onClick={() => slide(-1)}>
            <Chevron d="M15 5l-7 7 7 7" />
          </button>
          <span className="min-w-16 text-center text-fg-muted" aria-live="polite">
            {m.christmas.position(at + 1, photos.length)}
          </span>
          <button type="button" className="xm-nav" aria-label={m.christmas.next} disabled={at === photos.length - 1} onClick={() => slide(1)}>
            <Chevron d="M9 5l7 7-7 7" />
          </button>
        </div>
      )}
    </>
  );
}

// ----------------------------------------------------------------- Opening

export function Opening({
  receiverName,
  senderName,
  heading,
  song,
  reveal,
  gate,
  corner,
  label,
  error,
  closedExtra,
  after,
}: {
  receiverName: string;
  senderName: string;
  heading: string;
  song: SongId;
  /** What is inside. null means it couldn't be opened, and the card closes again. */
  reveal: () => Promise<OpeningContent | null>;
  /** Shown instead of the card, such as a countdown or a question. */
  gate?: ReactNode;
  /** A control for the top left corner. */
  corner?: ReactNode;
  /** A small label above the heading. */
  label?: string;
  error?: ReactNode;
  /** Under the closed card. */
  closedExtra?: ReactNode;
  /** Under the opened card and photos. */
  after: ReactNode;
}) {
  const [phase, setPhase] = useState<"closed" | "breaking" | "open">("closed");
  const [content, setContent] = useState<OpeningContent | null>(null);
  // null while they are on their way.
  const [photos, setPhotos] = useState<OpeningPhoto[] | "failed" | null>(null);
  const [backdrop, setBackdrop] = useState<string | null>(null);
  const [sound, setSound] = useState(true);
  const scene = useRef<SceneHandle>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const burst = useRef<ReturnType<typeof setTimeout>>(undefined);
  /** False once the card has left the screen, so a late answer does nothing. */
  const live = useRef(true);
  const gated = Boolean(gate);

  // On for Christmas unless this viewer saved "off".
  useEffect(() => {
    live.current = true;
    const timer = setTimeout(() => {
      let on = true;
      try {
        on = localStorage.getItem(SOUND_KEY) !== "off";
      } catch {
        // Storage blocked: keep the default.
      }
      setSound(on);
      setMuted(!on);
    });
    return () => {
      live.current = false;
      clearTimeout(timer);
      clearTimeout(burst.current);
      stopMusic(); // Leaving the page.
    };
  }, []);

  function changeSound(on: boolean) {
    setSound(on);
    setMuted(!on);
    try {
      localStorage.setItem(SOUND_KEY, on ? "on" : "off");
    } catch {
      // Not remembered, but still applies to this visit.
    }
  }

  // Start mixing once the closed card is on screen, so the tap only has to press play.
  useEffect(() => {
    if (gated || phase !== "closed") return;
    const timer = setTimeout(() => void prepare(song).catch(() => {}), 300);
    return () => clearTimeout(timer);
  }, [gated, phase, song]);

  const showPhoto = useCallback(
    (index: number) => setBackdrop(Array.isArray(photos) ? (photos[index]?.src ?? null) : null),
    [photos],
  );

  function closeAgain() {
    stopMusic();
    setPhase("closed");
  }

  async function open() {
    if (phase !== "closed") return;
    setPhase("breaking");
    haptic([18, 60, 10]);
    // Inside the tap: browsers only let audio begin from one.
    void playMusic(song, "open");
    try {
      const coverDue = wait(prefersReducedMotion() ? 0 : COVER_AT_MS);
      const inside = await reveal();
      // A refusal or a failure closes the card at once, without waiting for the cover.
      if (!inside) return closeAgain();
      await coverDue;
      // Left while the cover was waiting: the card is closed again for when they come back.
      if (!live.current) return setPhase("closed");
      setContent(inside);
      setPhase("open");
      // An empty list for a gift that has photos means they couldn't be read.
      inside.photos.then(
        (list) => setPhotos(list.length || !inside.photoCount ? list : "failed"),
        () => setPhotos("failed"),
      );
      burst.current = setTimeout(() => stageRef.current && scene.current?.sparks(stageRef.current), 250);
    } catch {
      closeAgain();
    }
  }

  const count = content?.photoCount ?? 0;

  return (
    <Scene ref={scene} reading={phase === "open"} photo={backdrop}>
      {/* The card screens start from the top: centred, the card would jump upwards when the
          message and photos appear under it. */}
      <main className={`mx-auto flex min-h-dvh w-full max-w-[440px] flex-col items-center px-5 pb-12 pt-16 ${gated ? "justify-center" : ""}`}>
        {corner}
        {gated ? (
          gate
        ) : (
          <>
            <SoundToggle on={sound} onChange={changeSound} />
            <section className="flex w-full flex-col items-center gap-7 text-center">
              <header className="flex flex-col items-center gap-2">
                {label && <p className="rounded-full border border-line-strong px-3 py-1 text-[12px] font-medium text-fg-muted">{label}</p>}
                {/* Where a name is typed under the card, two lines are held for the heading, so the
                    card doesn't move as the name grows. */}
                <h1 className={`font-serif text-[36px] leading-[1.05] [overflow-wrap:anywhere] ${closedExtra ? "flex min-h-[2.1em] items-end" : ""}`}>{heading}</h1>
                <p className="text-[17px] text-fg-muted [overflow-wrap:anywhere]">{m.gift.wrappedFrom(senderName)}</p>
              </header>
              <div ref={stageRef} className="xm-stage" data-phase={phase}>
                <div className="xm-glow" aria-hidden="true" />
                <div className={phase === "closed" ? "xm-idle" : undefined}>
                  <XmasCard
                    receiverName={receiverName}
                    senderName={senderName}
                    phase={phase}
                    inside={content && { opening: content.opening, message: content.message, signOff: content.signOff }}
                  />
                </div>
                {phase !== "open" && (
                  <button type="button" className="xm-hit" aria-label={m.christmas.openLabel} disabled={phase !== "closed"} onClick={open} />
                )}
              </div>

              {phase === "open" ? (
                <div className="xm-after flex w-full flex-col items-center gap-5">
                  {count > 0 && (
                    <>
                      <h2 className="font-serif text-[30px] leading-tight [overflow-wrap:anywhere]">{m.christmas.photosHeading(senderName, count)}</h2>
                      {Array.isArray(photos) ? (
                        <Carousel photos={photos} onShow={showPhoto} />
                      ) : (
                        <p role="status" className="text-fg-muted">
                          {photos === "failed" ? m.christmas.photosFailed : m.christmas.photosLoading}
                        </p>
                      )}
                    </>
                  )}
                  {after}
                </div>
              ) : (
                <div className="flex min-h-14 w-full flex-col items-center gap-3">
                  {phase === "closed" && <p className="xm-hint">{m.christmas.tap}</p>}
                  {error}
                  {phase === "closed" && closedExtra}
                </div>
              )}
            </section>
          </>
        )}
      </main>
    </Scene>
  );
}
