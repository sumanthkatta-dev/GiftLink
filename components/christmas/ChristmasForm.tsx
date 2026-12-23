"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { XmasCard } from "@/components/christmas/Card";
import { isMuted, playMusic, prepare, setMuted, stopMusic } from "@/components/christmas/music";
import { Opening, type OpeningContent } from "@/components/christmas/Opening";
import { Scene } from "@/components/christmas/Scene";
import { shrinkPhoto } from "@/components/christmas/photos";
import { Created, delay, Field, SubmitButton, useGiftForm, type FormValues } from "@/components/create/shared";
import { SoundToggle } from "@/components/SoundToggle";
import { UnlockPicker } from "@/components/UnlockPicker";
import { takeName } from "@/lib/arriving-name";
import { LIMITS } from "@/lib/limits";
import { m } from "@/lib/messages";
import { openingFor } from "@/lib/opening-line";
import { DEFAULT_SONG, SONG_IDS, type SongId } from "@/lib/songs";

const EMPTY: FormValues = {
  occasion: "christmas",
  url: "",
  receiverName: "",
  senderName: "",
  note: "",
  wrapStyle: "card",
  unlockAt: "",
  secretQuestion: "",
  secretAnswer: "",
  // undefined: the opening line follows the receiver's name until someone edits it.
  opening: undefined,
  signOff: m.christmas.signOffDefault,
  song: DEFAULT_SONG,
};

interface ChosenPhoto {
  key: number;
  blob: Blob;
  /** An address for showing it on this page only. */
  preview: string;
  text: string;
}

const CHIP =
  "min-h-11 cursor-pointer rounded-full border border-line-strong bg-white/5 px-4 text-[15px] aria-pressed:border-fg aria-pressed:bg-fg aria-pressed:font-semibold aria-pressed:text-(--xm-ink)";

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <fieldset className="flex min-w-0 flex-col gap-4">
      <legend className="mb-4 font-serif text-[26px] leading-tight">{title}</legend>
      {children}
    </fieldset>
  );
}

/** Grows the box to show all of its text, where CSS can't do it alone. */
function fitText(box: HTMLTextAreaElement | null) {
  if (!box || CSS.supports("field-sizing", "content")) return;
  box.style.height = "auto";
  box.style.height = `${box.scrollHeight + 2}px`;
}

export function ChristmasForm({ header }: { header: ReactNode }) {
  const { values, set, errors, errorFor, clearError, result, pending, hydrated, keepTyped, submit, reset, arrive, fail } =
    useGiftForm(EMPTY);
  const [photos, setPhotos] = useState<ChosenPhoto[]>([]);
  const [preparing, setPreparing] = useState(false);
  const [photoNote, setPhotoNote] = useState("");
  const [playing, setPlaying] = useState<SongId | null>(null);
  const [songNote, setSongNote] = useState<string>(m.christmas.songHint);
  const [sound, setSound] = useState(true);
  const nextKey = useRef(0);
  const [previewing, setPreviewing] = useState(false);
  const previewButton = useRef<HTMLButtonElement>(null);
  /** Where the form was scrolled to when the preview opened. */
  const leftAt = useRef<number | null>(null);
  /** True once this form has been on screen: the page is kept while other pages are visited. */
  const shown = useRef(false);
  /** True while "Your gift is wrapped" is showing. */
  const finished = useRef(false);
  /** The date picker keeps its own choice, so a fresh form needs a fresh picker. */
  const [formNumber, setFormNumber] = useState(0);
  useEffect(() => {
    finished.current = Boolean(result);
  }, [result]);

  const receiver = values.receiverName.trim() || m.christmas.previewName;
  const sender = values.senderName.trim() || m.christmas.sender;
  const opening = values.opening ?? openingFor(values.receiverName);
  const song = values.song as SongId;

  // Mix the default song ahead of time, and stop any sound on leaving the page.
  useEffect(() => {
    const timer = setTimeout(() => void prepare(DEFAULT_SONG).catch(() => {}), 600);
    return () => {
      clearTimeout(timer);
      stopMusic();
      setPlaying(null);
    };
  }, []);

  // A name brought from the sample starts a new card for that person.
  useEffect(() => {
    const timer = setTimeout(() => {
      const fresh = shown.current;
      shown.current = true;
      const name = takeName();
      // Without a name, only a finished gift is cleared away: an unfinished one stays.
      if (name === null || (!name && !(fresh && finished.current))) return;
      arrive(name, fresh);
      if (!fresh) return;
      setFormNumber((n) => n + 1);
      setPreviewing(false);
      setPhotos((current) => {
        for (const photo of current) URL.revokeObjectURL(photo.preview);
        return [];
      });
      setPhotoNote("");
      setSongNote(m.christmas.songHint);
    });
    return () => clearTimeout(timer);
  }, [arrive]);

  // Coming back from the preview: the same place, the same button, the true sound setting.
  useLayoutEffect(() => {
    if (previewing || leftAt.current === null) return;
    window.scrollTo(0, leftAt.current);
    previewButton.current?.focus({ preventScroll: true });
    leftAt.current = null;
  }, [previewing]);

  function openPreview() {
    if (!values.note.trim()) {
      fail("note", "required");
      document.getElementById("note")?.focus();
      return;
    }
    stopMusic();
    setPlaying(null);
    setSongNote(m.christmas.songHint);
    leftAt.current = window.scrollY;
    setPreviewing(true);
    window.scrollTo(0, 0);
  }

  function closePreview() {
    stopMusic();
    setPreviewing(false);
    // The preview keeps its own sound button.
    setSound(!isMuted());
  }

  async function revealPreview(): Promise<OpeningContent> {
    return {
      opening: opening.trim() || null,
      message: values.note.trim(),
      signOff: (values.signOff ?? "").trim() || null,
      photoCount: photos.length,
      photos: Promise.resolve(photos.map((p) => ({ src: p.preview, text: p.text.trim() }))),
    };
  }

  function changeSound(on: boolean) {
    setSound(on);
    setMuted(!on);
  }

  function chooseSong(id: SongId) {
    const stop = playing === id;
    set("song", id);
    stopMusic();
    if (id === "none") {
      setPlaying(null);
      setSongNote(m.christmas.songNone);
      return;
    }
    if (stop) {
      setPlaying(null);
      setSongNote(m.christmas.songStopped);
      return;
    }
    changeSound(true); // Asking to hear a song unmutes.
    void playMusic(id, "song");
    setPlaying(id);
    setSongNote(m.christmas.songPlaying);
  }

  async function addPhotos(event: ChangeEvent<HTMLInputElement>) {
    const files = [...(event.target.files ?? [])];
    event.target.value = ""; // So the same file can be chosen again.
    if (!files.length) return;
    const room = LIMITS.photos - photos.length;
    setPreparing(true);
    setPhotoNote("");
    clearError("photos");
    const added: ChosenPhoto[] = [];
    let unreadable = 0;
    let leftOver = 0;
    for (const file of files) {
      if (added.length >= room) {
        leftOver++;
        continue;
      }
      try {
        const blob = await shrinkPhoto(file);
        added.push({ key: nextKey.current++, blob, preview: URL.createObjectURL(blob), text: "" });
      } catch {
        unreadable++;
      }
    }
    setPhotos((current) => [...current, ...added]);
    setPreparing(false);
    setPhotoNote(
      [unreadable && m.christmas.photosUnreadable(unreadable), leftOver && m.christmas.photosTooMany(LIMITS.photos)]
        .filter(Boolean)
        .join(" "),
    );
  }

  function movePhoto(from: number, step: number) {
    setPhotos((current) => {
      const next = [...current];
      const [photo] = next.splice(from, 1);
      next.splice(from + step, 0, photo);
      return next;
    });
  }

  function removePhoto(photo: ChosenPhoto) {
    URL.revokeObjectURL(photo.preview);
    setPhotos((current) => current.filter((p) => p.key !== photo.key));
    setPhotoNote("");
    clearError("photos");
  }

  function onSubmit(event: FormEvent) {
    submit(event, { opening, photos: photos.map((p) => ({ file: p.blob, text: p.text })) }, () => {
      stopMusic();
      setPlaying(null);
    });
  }

  function another() {
    reset();
    for (const photo of photos) URL.revokeObjectURL(photo.preview);
    setPhotos([]);
    setPhotoNote("");
    setSongNote(m.christmas.songHint);
  }

  const card = (width: string) => (
    <div className={width}>
      <XmasCard receiverName={receiver} senderName={sender} />
    </div>
  );

  /** The form's page. It stays in place, hidden, during the preview, so nothing is lost. */
  const page = (children: ReactNode) => (
    <>
      <div hidden={previewing}>
        <Scene paused={previewing}>
          <div className="min-h-dvh">
            {header}
            <main className="mx-auto max-w-[1040px] px-5 pb-20 pt-10 sm:px-6">{children}</main>
          </div>
        </Scene>
      </div>
      {previewing && (
        <Opening
          receiverName={receiver}
          senderName={sender}
          heading={values.receiverName.trim() ? m.gift.wrappedHeading(values.receiverName.trim()) : m.christmas.headingNoName}
          song={song}
          reveal={revealPreview}
          corner={
            <button type="button" className="ui-button ui-button-sm ui-button-quiet fixed left-3 top-3 z-50 bg-canvas/80" onClick={closePreview}>
              {m.christmas.backToEditing}
            </button>
          }
          after={
            <button type="button" className="ui-button ui-button-primary mt-3 w-full" onClick={closePreview}>
              {m.christmas.backToEditing}
            </button>
          }
        />
      )}
    </>
  );

  if (result) {
    return page(
      <Created
        result={result}
        receiverName={values.receiverName.trim()}
        onAnother={another}
        preview={
          <aside className="arrive order-first flex justify-center lg:order-none lg:items-start" style={delay(160)} aria-hidden="true">
            {card("w-[190px] lg:w-[290px]")}
          </aside>
        }
      />,
    );
  }

  function inputProps(field: "receiverName" | "senderName" | "opening" | "note" | "signOff" | "secretQuestion" | "secretAnswer") {
    return {
      id: field,
      name: field,
      className: "ui-input",
      value: values[field] ?? "",
      "aria-invalid": errors[field] ? true : undefined,
      "aria-describedby": errors[field] ? `${field}-error` : `${field}-hint`,
    };
  }

  return page(
    <div className="grid gap-x-16 gap-y-8 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
      <SoundToggle on={sound} onChange={changeSound} />
      <header className="arrive flex flex-col gap-2 md:col-span-2">
        <Link href="/create" className="self-start text-[13px] text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          {m.create.changeKind}
        </Link>
        <h1 className="font-serif text-[40px] leading-[1.05]">{m.christmas.heading}</h1>
        <p className="max-w-[46ch] text-[17px] text-fg-muted">{m.christmas.intro}</p>
      </header>

      <aside className="arrive md:order-2" style={delay(60)}>
        <div className="flex flex-col items-center gap-4 md:sticky md:top-20">
          {card("w-[210px] md:w-[min(290px,100%)]")}
          <p className="text-[14px] text-fg-muted">{m.christmas.preview}</p>
        </div>
      </aside>

      {/* method="dialog" outside a dialog makes a native submit do nothing, so before
          React takes over, values can't reach the URL and the page can't reload. */}
      <form ref={keepTyped} method="dialog" onSubmit={onSubmit} noValidate className="flex min-w-0 max-w-xl flex-col gap-10 md:order-1">
        <div className="grid gap-4 min-[420px]:grid-cols-2">
          <Field name="receiverName" label={m.create.receiverName} error={errorFor("receiverName")}>
            <input {...inputProps("receiverName")} autoComplete="off" maxLength={LIMITS.name} onChange={(e) => set("receiverName", e.target.value)} />
          </Field>
          <Field name="senderName" label={m.create.senderName} error={errorFor("senderName")}>
            <input {...inputProps("senderName")} autoComplete="given-name" maxLength={LIMITS.name} onChange={(e) => set("senderName", e.target.value)} />
          </Field>
        </div>

        <Section title={m.christmas.sectionMessage}>
          <Field name="opening" label={m.christmas.opening} error={errorFor("opening")}>
            <input {...inputProps("opening")} value={opening} autoComplete="off" maxLength={LIMITS.opening} onChange={(e) => set("opening", e.target.value)} />
          </Field>
          <div role="group" aria-label={m.christmas.wishesLabel} className="flex flex-wrap gap-2">
            {m.christmas.wishes.map((wish) => (
              <button key={wish.label} type="button" className={CHIP} aria-pressed={values.note === wish.text} onClick={() => set("note", wish.text)}>
                {wish.label}
              </button>
            ))}
          </div>
          <Field
            name="note"
            label={m.christmas.message}
            error={errorFor("note")}
            hint={
              <span className="flex justify-between gap-3">
                <span>{m.christmas.messageHint}</span>
                <span className="whitespace-nowrap">{m.christmas.count(values.note.length, LIMITS.message)}</span>
              </span>
            }
          >
            <textarea {...inputProps("note")} className="ui-input !min-h-42" maxLength={LIMITS.message} onChange={(e) => set("note", e.target.value)} />
          </Field>
          <Field name="signOff" label={m.christmas.signOff} error={errorFor("signOff")}>
            <input {...inputProps("signOff")} autoComplete="off" maxLength={LIMITS.signOff} onChange={(e) => set("signOff", e.target.value)} />
          </Field>
        </Section>

        <Section title={m.christmas.sectionSong}>
          <div className="flex flex-wrap gap-2">
            {SONG_IDS.map((id) => (
              <button key={id} type="button" className={CHIP} aria-pressed={song === id} onClick={() => chooseSong(id)}>
                {m.christmas.songs[id]}
              </button>
            ))}
          </div>
          <p role="status" className="text-[14px] text-fg-muted">
            {songNote}
          </p>
          {errors.song && (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {m.errors[errors.song]}
            </p>
          )}
        </Section>

        <Section title={m.christmas.sectionPhotos}>
          <ul className="grid grid-cols-1 items-start gap-4 min-[420px]:grid-cols-2">
            {photos.map((photo, i) => (
              <li key={photo.key} className="xm-thumb mx-auto flex w-full max-w-[300px] flex-col gap-2">
                {/* A picture still on this device: there is nothing for next/image to fetch. */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.preview} alt={m.christmas.photoAlt(i + 1)} />
                <label htmlFor={`photo-${photo.key}`} className="text-[13px] font-medium">
                  {m.christmas.photoLabel}
                </label>
                <textarea
                  id={`photo-${photo.key}`}
                  ref={fitText}
                  rows={2}
                  maxLength={LIMITS.photoText}
                  value={photo.text}
                  onChange={(event) => {
                    const text = event.target.value;
                    setPhotos((current) => current.map((p) => (p.key === photo.key ? { ...p, text } : p)));
                    clearError("photos");
                    fitText(event.target);
                  }}
                />
                <div className="grid grid-cols-2 gap-1.5">
                  <button type="button" disabled={i === 0} onClick={() => movePhoto(i, -1)}>
                    {m.christmas.earlier}
                  </button>
                  <button type="button" disabled={i === photos.length - 1} onClick={() => movePhoto(i, 1)}>
                    {m.christmas.later}
                  </button>
                  <button type="button" className="col-span-2" onClick={() => removePhoto(photo)}>
                    {m.christmas.remove}
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {photos.length < LIMITS.photos && (
            <label className="grid min-h-32 cursor-pointer place-content-center justify-items-center gap-1 rounded-control border-[1.5px] border-dashed border-line-strong bg-white/5 p-3 text-center font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent">
              {m.christmas.addPhotos}
              <small className="text-[13px] font-normal text-fg-muted">{m.christmas.upTo(LIMITS.photos)}</small>
              <input type="file" name="photoFiles" accept="image/*" multiple className="sr-only" disabled={!hydrated || preparing} onChange={addPhotos} />
            </label>
          )}
          <p className="text-[14px] text-fg-muted">{m.christmas.photosPermission}</p>
          <p role="status" className="text-[14px] font-medium empty:hidden">
            {preparing ? m.christmas.photosBusy : photoNote}
          </p>
          {errors.photos && (
            <p role="alert" className="text-[13px] font-medium text-danger">
              {m.errors[errors.photos]}
            </p>
          )}
        </Section>

        <Section title={m.create.sectionExtras}>
          <p className="-mt-3 text-[14px] text-fg-muted">{m.create.extrasHint}</p>
          <UnlockPicker key={formNumber} christmas errorId="unlockAt-error" error={errorFor("unlockAt")} onChange={(value) => set("unlockAt", value)} />
          <Field name="secretQuestion" label={m.create.secretQuestion} optional hint={m.create.secretHint} error={errorFor("secretQuestion")}>
            <input
              {...inputProps("secretQuestion")}
              autoComplete="off"
              placeholder={m.create.secretQuestionPlaceholder}
              maxLength={LIMITS.question}
              onChange={(e) => set("secretQuestion", e.target.value)}
            />
          </Field>
          <Field name="secretAnswer" label={m.create.secretAnswer} optional error={errorFor("secretAnswer")}>
            <input {...inputProps("secretAnswer")} autoComplete="off" maxLength={LIMITS.answer} onChange={(e) => set("secretAnswer", e.target.value)} />
          </Field>
        </Section>

        <div className="flex flex-col gap-3">
          {(errors.form || errors.occasion) && (
            <p role="alert" className="text-[14px] font-medium text-danger">
              {errorFor("form") ?? errorFor("occasion")}
            </p>
          )}
          {Object.keys(errors).length > 0 && !errors.form && !errors.occasion && (
            <p role="alert" className="text-[14px] font-medium text-danger">
              {m.create.checkAbove}
            </p>
          )}
          <button
            ref={previewButton}
            type="button"
            className={`ui-button ui-button-secondary h-auto min-h-12 w-full whitespace-normal py-3 [overflow-wrap:anywhere] ${hydrated ? "" : "disabled:opacity-100"}`}
            disabled={!hydrated || pending || preparing}
            onClick={openPreview}
          >
            {m.christmas.previewAs(values.receiverName.trim())}
          </button>
          <SubmitButton hydrated={hydrated} busy={pending || preparing}>
            {pending ? (photos.length > 0 ? m.christmas.photosUploading : m.create.submitting) : m.create.submit}
          </SubmitButton>
        </div>
      </form>
    </div>,
  );
}
