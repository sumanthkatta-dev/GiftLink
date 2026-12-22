"use client";

/** The sample gift. It lives only in the browser: nothing is saved and nothing is sent. */
import Link from "next/link";
import { useCallback, useState } from "react";
import { Opening, type OpeningContent } from "@/components/christmas/Opening";
import { saveName } from "@/lib/arriving-name";
import { LIMITS } from "@/lib/limits";
import { m } from "@/lib/messages";
import { openingFor } from "@/lib/opening-line";
import { DEFAULT_SONG } from "@/lib/songs";

const PICTURES = ["winter-evening", "chai-for-two", "our-tree"];

export function Demo() {
  const [name, setName] = useState("");
  const [run, setRun] = useState(0);
  const receiver = name.trim();

  // Keeps a name typed before the page had loaded.
  const keepTyped = useCallback((input: HTMLInputElement | null) => {
    if (input?.value && input.value !== input.defaultValue) setName(input.value);
  }, []);

  async function reveal(): Promise<OpeningContent> {
    return {
      opening: openingFor(receiver),
      message: m.demo.message,
      signOff: m.christmas.signOffDefault,
      photoCount: PICTURES.length,
      photos: Promise.resolve(PICTURES.map((file, i) => ({ src: `/samples/${file}.svg`, text: m.demo.captions[i] }))),
    };
  }

  return (
    <Opening
      // A new key starts the card again from closed.
      key={run}
      label={m.demo.label}
      receiverName={receiver || m.christmas.previewName}
      senderName={m.demo.sender}
      heading={receiver ? m.gift.wrappedHeading(receiver) : m.christmas.headingNoName}
      song={DEFAULT_SONG}
      reveal={reveal}
      closedExtra={
        <div className="flex w-full max-w-xs flex-col gap-2 text-left">
          <label htmlFor="demo-name" className="text-center text-[14px] font-medium">
            {m.demo.nameLabel}
          </label>
          <input
            id="demo-name"
            ref={keepTyped}
            className="ui-input text-center"
            autoComplete="off"
            maxLength={LIMITS.name}
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
      }
      after={
        <div className="mt-3 flex w-full flex-col gap-2">
          <Link
            href="/create?for=christmas"
            onClick={() => saveName(receiver)}
            className="ui-button ui-button-primary h-auto w-full whitespace-normal py-3 text-center [overflow-wrap:anywhere]"
          >
            {receiver ? m.demo.makeFor(receiver) : m.gift.makeOne}
          </Link>
          <button
            type="button"
            className="ui-button ui-button-secondary w-full"
            onClick={() => {
              window.scrollTo({ top: 0 });
              setRun((n) => n + 1);
            }}
          >
            {m.demo.watchAgain}
          </button>
        </div>
      }
    />
  );
}
