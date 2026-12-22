import Link from "next/link";
import type { ReactNode } from "react";
import { IconCake, IconHeart, IconLink, IconLock, IconSparkles, IconTree } from "@/components/icons";
import { m } from "@/lib/messages";
import { UPCOMING_OCCASIONS } from "@/lib/occasions";

const CARD = "relative flex min-h-40 flex-col justify-between gap-5 overflow-hidden rounded-card border p-4";
const OPEN_CARD = `${CARD} transition-[border-color,transform] duration-300 ease-spring active:scale-[0.98]`;

const UPCOMING_ICONS = { birthday: IconCake, newYear: IconSparkles, valentines: IconHeart };

function Words({ title, hint }: { title: string; hint: ReactNode }) {
  return (
    <span className="relative flex flex-col gap-1">
      <span className="text-[16px] font-semibold text-fg">{title}</span>
      <span className="text-[13px] leading-snug text-fg-muted">{hint}</span>
    </span>
  );
}

/** The first step of /create: what kind of gift. Locked kinds are pictures, not controls. */
export function OccasionPicker() {
  return (
    <div className="flex max-w-2xl flex-col gap-8">
      <header className="arrive flex flex-col gap-2">
        <h1 className="text-[34px] font-semibold leading-tight tracking-[-0.03em]">{m.create.heading}</h1>
        <p className="text-[16px] text-fg-muted">{m.picker.intro}</p>
      </header>

      <ul className="arrive grid grid-cols-2 gap-3 sm:grid-cols-3" style={{ ["--d" as string]: "80ms" }}>
        <li className="grid">
          <Link href="/create?for=link" className={`${OPEN_CARD} border-line bg-surface hover:border-line-strong`}>
            <IconLink className="size-7 text-accent" />
            <Words title={m.picker.link.title} hint={m.picker.link.hint} />
          </Link>
        </li>
        <li className="flex flex-col">
          <Link href="/create?for=christmas" className={`${OPEN_CARD} xmas-tile flex-1`}>
            <IconTree className="size-7 text-accent" />
            <Words title={m.picker.christmas.title} hint={m.picker.christmas.hint} />
          </Link>
          <Link
            href="/demo/christmas"
            className="flex min-h-11 items-center justify-center text-[13px] text-fg-muted underline underline-offset-4 hover:text-fg"
          >
            {m.picker.seeSample}
          </Link>
        </li>
        {UPCOMING_OCCASIONS.map((key) => {
          const Icon = UPCOMING_ICONS[key];
          return (
            <li key={key} className={`${CARD} border-line bg-surface`}>
              <span aria-hidden="true" className="locked-art" data-occasion={key}>
                <Icon className="size-16" />
              </span>
              <IconLock className="relative size-5 text-fg-muted" />
              <Words title={m.picker.upcoming[key]} hint={m.picker.comingSoon} />
            </li>
          );
        })}
      </ul>
    </div>
  );
}
