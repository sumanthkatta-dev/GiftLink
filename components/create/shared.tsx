"use client";

/** What the link form and the Christmas form have in common. */
import { useCallback, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import { createGiftAction, type CreateErrors, type CreateField, type CreateGiftInput } from "@/app/actions";
import { CopyLink } from "@/components/CopyLink";
import { IconCheck, IconLock } from "@/components/icons";
import { m } from "@/lib/messages";

export const delay = (ms: number) => ({ ["--d" as string]: `${ms}ms` });

const neverChanges = () => () => {};

/** False in the server's HTML and while the page hydrates, true once React is in charge. */
export function useHydrated() {
  return useSyncExternalStore(neverChanges, () => true, () => false);
}

/** The fields someone can type into before the page has loaded. */
const TYPED_FIELDS = ["url", "receiverName", "senderName", "opening", "note", "signOff", "secretQuestion", "secretAnswer"] as const;

export type FormValues = Omit<CreateGiftInput, "photos">;

export function useGiftForm(empty: FormValues) {
  // `unlockAt` holds a local "YYYY-MM-DDTHH:mm" value from UnlockPicker; it becomes UTC on submit.
  const [values, setValues] = useState<FormValues>(empty);
  const [errors, setErrors] = useState<CreateErrors>({});
  const [result, setResult] = useState<{ id: string; key: string } | null>(null);
  const [pending, startTransition] = useTransition();
  const hydrated = useHydrated();

  // Text typed before React took over is only in the page. This runs as React attaches to the form,
  // before a re-render can write the starting state over it. Comparing with the default also keeps
  // a field that was emptied.
  const keepTyped = useCallback((form: HTMLFormElement | null) => {
    if (!form) return;
    const typed: Partial<FormValues> = {};
    for (const field of TYPED_FIELDS) {
      const input = form.elements.namedItem(field) as HTMLInputElement | HTMLTextAreaElement | null;
      if (input && input.value !== input.defaultValue) typed[field] = input.value;
    }
    setValues((current) => ({ ...current, ...typed }));
  }, []);

  /** Removes one field's error; other fields keep theirs. */
  const clearError = useCallback((field: CreateField) => {
    setErrors((current) => {
      if (!current[field]) return current;
      const rest = { ...current };
      delete rest[field];
      return rest;
    });
  }, []);

  function set(field: keyof FormValues, value: string) {
    if (values[field] === value) return;
    setValues((current) => ({ ...current, [field]: value }));
    clearError(field);
  }

  const errorFor = (field: CreateField): string | undefined => {
    const key = errors[field];
    return key ? m.errors[key] : undefined;
  };

  function submit(event: FormEvent, extra?: Partial<CreateGiftInput>, onCreated?: () => void) {
    event.preventDefault();

    // The picker gives local wall-clock time. Convert to UTC before it leaves the browser.
    let unlockAt = "";
    if (values.unlockAt) {
      const local = new Date(values.unlockAt);
      if (Number.isNaN(local.getTime())) {
        setErrors({ unlockAt: "dateInvalid" });
        return;
      }
      unlockAt = local.toISOString();
    }

    startTransition(async () => {
      try {
        const response = await createGiftAction({ ...values, ...extra, unlockAt });
        if (response.ok) {
          setErrors({});
          setResult({ id: response.id, key: response.key });
          onCreated?.();
          window.scrollTo({ top: 0 });
        } else {
          setErrors(response.errors);
        }
      } catch {
        setErrors({ form: "generic" });
      }
    });
  }

  function reset() {
    setResult(null);
    setValues(empty);
  }

  /** Puts in the receiver's name brought from elsewhere. `fresh` clears a form already used. */
  const arrive = useCallback(
    (receiverName: string, fresh: boolean) => {
      if (fresh) {
        setResult(null);
        setErrors({});
        setValues({ ...empty, receiverName });
      } else {
        // Anything typed while the page was loading wins.
        setValues((current) => ({ ...current, receiverName: current.receiverName || receiverName }));
      }
    },
    [empty],
  );

  const fail = useCallback((field: CreateField, key: NonNullable<CreateErrors[CreateField]>) => {
    setErrors((current) => ({ ...current, [field]: key }));
  }, []);

  return { values, set, errors, errorFor, clearError, result, pending, hydrated, keepTyped, submit, reset, arrive, fail };
}

export function Field({
  name,
  label,
  optional,
  hint,
  error,
  children,
}: {
  name: CreateField;
  label: string;
  optional?: boolean;
  hint?: ReactNode;
  error?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-w-0 flex-col gap-2">
      <label htmlFor={name} className="text-[14px] font-medium text-fg">
        {label}
        {optional && <span className="ms-2 font-normal text-fg-muted">{m.create.optional}</span>}
      </label>
      {children}
      {hint && !error && (
        <p id={`${name}-hint`} className="text-[13px] text-fg-muted">
          {hint}
        </p>
      )}
      {error && (
        <p id={`${name}-error`} role="alert" className="text-[13px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}

/** The submit button. Disabled until the page has loaded, which also stops Enter submitting. */
export function SubmitButton({ hydrated, busy, children }: { hydrated: boolean; busy: boolean; children: ReactNode }) {
  return (
    <button
      type="submit"
      // It isn't dimmed while the page loads, so nothing flickers.
      className={`ui-button ui-button-primary min-h-14 w-full text-[16px] ${hydrated ? "" : "disabled:opacity-100"}`}
      disabled={!hydrated || busy}
    >
      {children}
    </button>
  );
}

/** "Your gift is wrapped": the two links, and the closed wrap beside them. */
export function Created({
  result,
  receiverName,
  onAnother,
  preview,
}: {
  result: { id: string; key: string };
  receiverName: string;
  onAnother: () => void;
  preview: ReactNode;
}) {
  const managePath = `/m/${result.id}?key=${result.key}`;
  const sharePath = `/g/${result.id}`;
  // This only shows after a submit in the browser, so there is always a window.
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(m.created.whatsappText(window.location.origin + sharePath))}`;
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-14">
      <section className="flex max-w-xl flex-col gap-5">
        <div className="arrive mb-3 flex flex-col gap-4">
          <span className="pop-in grid size-12 place-items-center rounded-full bg-accent text-accent-ink" style={delay(120)}>
            <IconCheck className="size-6" />
          </span>
          <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em]">{m.created.heading}</h1>
          <p className="text-[16px] leading-relaxed text-fg-muted [overflow-wrap:anywhere]">{m.created.lead(receiverName)}</p>
        </div>
        <div className="arrive ui-card flex flex-col gap-4 p-5" style={delay(120)}>
          <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="ui-button ui-button-primary min-h-14 w-full text-[16px]">
            {m.created.whatsapp}
          </a>
          <CopyLink label={m.created.shareLabel} hint={m.created.shareHint} path={sharePath} />
        </div>
        <div className="arrive ui-card p-5" style={delay(200)}>
          <CopyLink
            label={m.created.manageLabel}
            hint={m.created.manageHint}
            path={managePath}
            hintIcon={<IconLock className="mt-px size-4 shrink-0" />}
          />
        </div>
        <div className="arrive mt-2 flex flex-col gap-2 sm:flex-row" style={delay(280)}>
          <a href={managePath} className="ui-button ui-button-secondary sm:flex-1">
            {m.created.openManage}
          </a>
          <button type="button" className="ui-button ui-button-quiet sm:flex-1" onClick={onAnother}>
            {m.created.another}
          </button>
        </div>
      </section>
      {preview}
    </div>
  );
}
