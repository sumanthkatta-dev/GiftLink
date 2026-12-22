"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import { Created, delay, Field, SubmitButton, useGiftForm, type FormValues } from "@/components/create/shared";
import { IconCheck } from "@/components/icons";
import { UnlockPicker } from "@/components/UnlockPicker";
import { Wrap } from "@/components/wraps/Wrap";
import { LIMITS } from "@/lib/limits";
import { m } from "@/lib/messages";
import { DEFAULT_WRAP, normalizeWrap, WRAP_STYLES } from "@/lib/wraps";

const EMPTY: FormValues = {
  occasion: "",
  url: "",
  receiverName: "",
  senderName: "",
  note: "",
  wrapStyle: DEFAULT_WRAP,
  unlockAt: "",
  secretQuestion: "",
  secretAnswer: "",
};

function Group({ id, title, hint, children, i }: { id: string; title: string; hint?: string; children: ReactNode; i: number }) {
  return (
    <section aria-labelledby={id} className="arrive flex flex-col gap-5" style={delay(80 + i * 60)}>
      <div className="flex flex-col gap-1 border-b border-line pb-3">
        <h2 id={id} className="text-[17px] font-semibold">
          {title}
        </h2>
        {hint && <p className="text-[14px] text-fg-muted">{hint}</p>}
      </div>
      {children}
    </section>
  );
}

/** The form for a link gift. Christmas has its own, in christmas/ChristmasForm.tsx. */
export function CreateForm() {
  const { values, set, errors, errorFor, result, pending, hydrated, keepTyped, submit, reset } = useGiftForm(EMPTY);
  const [writingNote, setWritingNote] = useState(false);
  const [showInside, setShowInside] = useState(false);

  const wrap = normalizeWrap(values.wrapStyle);
  const previewOpen = showInside || writingNote;
  const receiver = values.receiverName.trim() || m.create.previewReceiver;
  const sender = values.senderName.trim() || m.create.previewSender;

  function inputProps(field: "url" | "receiverName" | "senderName" | "note" | "secretQuestion" | "secretAnswer") {
    return {
      id: field,
      name: field,
      className: "ui-input",
      value: values[field],
      "aria-invalid": errors[field] ? true : undefined,
      "aria-describedby": errors[field] ? `${field}-error` : `${field}-hint`,
    };
  }

  const preview = (size: "preview" | "small", open: boolean) => (
    <Wrap
      kind={wrap}
      size={size}
      state={open ? "open" : "closed"}
      idle
      receiverName={receiver}
      senderName={sender}
      note={values.note.trim() ? values.note : null}
      notePlaceholder={m.create.previewNote}
      seed="preview"
    />
  );

  if (result) {
    return (
      <Created
        result={result}
        receiverName={values.receiverName.trim()}
        onAnother={() => {
          reset();
          setShowInside(false);
        }}
        preview={
          <aside className="arrive hidden lg:block" style={delay(160)} aria-hidden="true">
            <div className="ui-card stage-light preview-stage grid place-items-center">{preview("preview", false)}</div>
          </aside>
        }
      />
    );
  }

  return (
    <div className="flex flex-col gap-8">
      <header className="arrive flex max-w-xl flex-col gap-2">
        <Link href="/create" className="self-start text-[13px] text-fg-muted underline-offset-4 hover:text-fg hover:underline">
          {m.create.changeKind}
        </Link>
        <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em]">
          {m.create.heading}
        </h1>
        <p className="text-[16px] text-fg-muted">{m.create.intro}</p>
      </header>

      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
        <aside className="arrive lg:order-2" style={delay(60)}>
          <div className="ui-card overflow-hidden lg:sticky lg:top-6">
            <div className="flex items-center justify-between gap-3 border-b border-line py-2 pl-4 pr-2">
              <span className="text-[13px] font-medium text-fg-muted">{m.create.preview}</span>
              <button
                type="button"
                className="ui-button ui-button-sm ui-button-quiet"
                aria-pressed={showInside}
                onClick={() => setShowInside((v) => !v)}
              >
                {previewOpen ? m.create.previewOutside : m.create.previewInside}
              </button>
            </div>
            <div className="stage-light preview-stage grid place-items-center" aria-hidden="true">
              {preview("preview", previewOpen)}
            </div>
          </div>
        </aside>

        {/* method="dialog" outside a dialog makes a native submit do nothing, so before
            React takes over, values can't reach the URL and the page can't reload. */}
        <form ref={keepTyped} method="dialog" onSubmit={submit} noValidate className="flex min-w-0 max-w-xl flex-col gap-12 lg:order-1">
          <Group id="g-gift" title={m.create.sectionGift} i={0}>
            <Field name="url" label={m.create.url} hint={m.create.urlHint} error={errorFor("url")}>
              <input
                {...inputProps("url")}
                type="url"
                inputMode="url"
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                placeholder={m.create.urlPlaceholder}
                maxLength={LIMITS.url}
                onChange={(event) => set("url", event.target.value)}
              />
            </Field>
          </Group>

          <Group id="g-people" title={m.create.sectionPeople} i={1}>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field name="receiverName" label={m.create.receiverName} error={errorFor("receiverName")}>
                <input
                  {...inputProps("receiverName")}
                  autoComplete="off"
                  maxLength={LIMITS.name}
                  onChange={(event) => set("receiverName", event.target.value)}
                />
              </Field>
              <Field name="senderName" label={m.create.senderName} error={errorFor("senderName")}>
                <input
                  {...inputProps("senderName")}
                  autoComplete="given-name"
                  maxLength={LIMITS.name}
                  onChange={(event) => set("senderName", event.target.value)}
                />
              </Field>
            </div>
            <Field name="note" label={m.create.note} optional hint={m.create.noteHint} error={errorFor("note")}>
              <textarea
                {...inputProps("note")}
                rows={3}
                maxLength={LIMITS.note}
                onFocus={() => setWritingNote(true)}
                onBlur={() => setWritingNote(false)}
                onChange={(event) => set("note", event.target.value)}
              />
            </Field>
          </Group>

          <section className="arrive flex flex-col gap-5" style={delay(200)}>
            <fieldset className="flex flex-col gap-5">
              <legend className="mb-5 w-full border-b border-line pb-3 text-[17px] font-semibold">{m.create.sectionWrap}</legend>
              <div className="grid grid-cols-3 gap-2.5">
                {WRAP_STYLES.map((kind) => (
                  <label
                    key={kind}
                    className="group relative flex cursor-pointer flex-col items-center gap-1 rounded-card border border-line bg-canvas px-1.5 pb-3 pt-2 text-center transition-[border-color,background-color,transform] duration-300 ease-spring hover:border-line-strong active:scale-[0.98] has-checked:border-accent has-checked:bg-surface has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-accent"
                  >
                    <input
                      type="radio"
                      name="wrapStyle"
                      value={kind}
                      checked={wrap === kind}
                      onChange={() => set("wrapStyle", kind)}
                      className="sr-only"
                    />
                    <span className="grid h-[116px] place-items-center" aria-hidden="true">
                      <Wrap kind={kind} size="mini" state="closed" receiverName={receiver} senderName={sender} note={null} />
                    </span>
                    <span className="text-[14px] font-medium text-fg">{m.create.wraps[kind].label}</span>
                    <span className="text-[12px] leading-snug text-fg-muted">{m.create.wraps[kind].hint}</span>
                    <span
                      aria-hidden="true"
                      className="absolute right-2 top-2 grid size-5 scale-50 place-items-center rounded-full bg-accent text-accent-ink opacity-0 transition-[opacity,transform] duration-300 ease-spring group-has-checked:scale-100 group-has-checked:opacity-100"
                    >
                      <IconCheck className="size-3.5" />
                    </span>
                  </label>
                ))}
              </div>
              {errors.wrapStyle && (
                <p role="alert" className="text-[13px] font-medium text-danger">
                  {m.errors[errors.wrapStyle]}
                </p>
              )}
            </fieldset>
          </section>

          <Group id="g-extras" title={m.create.sectionExtras} hint={m.create.extrasHint} i={3}>
            <UnlockPicker
              errorId="unlockAt-error"
              error={errorFor("unlockAt")}
              onChange={(value) => set("unlockAt", value)}
            />
            <Field
              name="secretQuestion"
              label={m.create.secretQuestion}
              optional
              hint={m.create.secretHint}
              error={errorFor("secretQuestion")}
            >
              <input
                {...inputProps("secretQuestion")}
                autoComplete="off"
                placeholder={m.create.secretQuestionPlaceholder}
                maxLength={LIMITS.question}
                onChange={(event) => set("secretQuestion", event.target.value)}
              />
            </Field>
            <Field name="secretAnswer" label={m.create.secretAnswer} optional error={errorFor("secretAnswer")}>
              <input
                {...inputProps("secretAnswer")}
                autoComplete="off"
                maxLength={LIMITS.answer}
                onChange={(event) => set("secretAnswer", event.target.value)}
              />
            </Field>
          </Group>

          <div className="arrive flex flex-col gap-3" style={delay(320)}>
            {errors.form && (
              <p role="alert" className="text-[14px] font-medium text-danger">
                {m.errors[errors.form]}
              </p>
            )}
            <SubmitButton hydrated={hydrated} busy={pending}>
              {pending ? m.create.submitting : m.create.submit}
            </SubmitButton>
          </div>
        </form>
      </div>
    </div>
  );
}
