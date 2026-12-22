"use client";

import Link from "next/link";
import { useEffect, useState, useTransition, type FormEvent } from "react";
import { checkAnswerAction, revealGiftAction } from "@/app/actions";
import { XmasCard } from "@/components/christmas/Card";
import { Opening, type OpeningContent } from "@/components/christmas/Opening";
import { EmptyState } from "@/components/EmptyState";
import { Countdown, ReportGift } from "@/components/GiftExperience";
import { IconGift, IconLock } from "@/components/icons";
import { m } from "@/lib/messages";
import type { SongId } from "@/lib/songs";

type Stage = "locked" | "question" | "wrapped" | "taken_down";

// --------------------------------------------------------------- Experience

export function ChristmasGift({
  id,
  senderName,
  receiverName,
  song,
  unlockAt,
  secretQuestion,
  lockedAtRender,
  serverNow,
}: {
  id: string;
  senderName: string;
  receiverName: string;
  song: SongId;
  unlockAt: string | null;
  secretQuestion: string | null;
  lockedAtRender: boolean;
  serverNow: number;
}) {
  const afterLock: Stage = secretQuestion ? "question" : "wrapped";
  const [stage, setStage] = useState<Stage>(lockedAtRender ? "locked" : afterLock);
  const [answer, setAnswer] = useState("");
  const [wrongAnswer, setWrongAnswer] = useState(false);
  const [limited, setLimited] = useState(false);
  const [failed, setFailed] = useState(false);
  const [checking, startChecking] = useTransition();
  const [skew, setSkew] = useState<number | null>(null);

  useEffect(() => {
    const timer = setTimeout(() => setSkew(serverNow - Date.now()));
    return () => clearTimeout(timer);
  }, [serverNow]);

  function submitAnswer(event: FormEvent) {
    event.preventDefault();
    setFailed(false);
    startChecking(async () => {
      try {
        const { status } = await checkAnswerAction(id, answer);
        setWrongAnswer(status === "wrong");
        setLimited(status === "limited");
        if (status === "correct") setStage("wrapped");
        else if (status === "taken_down") setStage("taken_down");
        else if (status === "not_found") setFailed(true);
      } catch {
        setFailed(true);
      }
    });
  }

  async function reveal(): Promise<OpeningContent | null> {
    setFailed(false);
    try {
      const result = await revealGiftAction(id, answer);
      if (result.status === "ok") {
        const { opening, note, signOff, photoCount, photos } = result.gift;
        return { opening, message: note ?? "", signOff, photoCount, photos };
      }
      if (result.status === "locked") {
        setSkew(result.serverNow - Date.now());
        setStage("locked");
      } else if (result.status === "wrong_answer" || result.status === "limited") {
        setWrongAnswer(result.status === "wrong_answer");
        setLimited(result.status === "limited");
        setStage("question");
      } else if (result.status === "taken_down") {
        setStage("taken_down");
      } else {
        setFailed(true);
      }
    } catch {
      setFailed(true);
    }
    return null;
  }

  const errorLine = failed && (
    <p role="alert" className="text-[15px] font-medium text-danger">
      {m.gift.error}
    </p>
  );

  let gate = null;

  if (stage === "taken_down") {
    gate = (
      <EmptyState
        icon={<IconGift className="size-6" />}
        heading={m.gift.takenDownHeading}
        body={m.gift.takenDownBody}
        action={{ href: "/create", label: m.gift.notFoundCta }}
      />
    );
  } else if (stage === "locked" && unlockAt) {
    gate = (
      <section className="arrive flex w-full flex-col items-center gap-8 text-center">
        <div className="w-[190px]">
          <XmasCard receiverName={receiverName} senderName={senderName} />
        </div>
        <div className="flex flex-col gap-2">
          <h1 className="font-serif text-[34px] leading-tight [overflow-wrap:anywhere]">{m.gift.lockedHeading(senderName)}</h1>
          <p className="text-[17px] text-fg-muted">{m.gift.lockedBody}</p>
        </div>
        <Countdown unlockAt={unlockAt} skew={skew} onDone={() => setStage(afterLock)} />
        <p className="text-[13px] text-fg-muted">{m.gift.lockedHint}</p>
      </section>
    );
  } else if (stage === "question" && secretQuestion) {
    gate = (
      <form method="dialog" onSubmit={submitAnswer} className="arrive flex w-full flex-col gap-7">
        <div className="flex flex-col items-center gap-4 text-center">
          <span className="grid size-12 place-items-center rounded-full border border-line bg-surface text-fg-muted">
            <IconLock />
          </span>
          <p className="text-[15px] text-fg-muted [overflow-wrap:anywhere]">{m.gift.questionHeading(senderName)}</p>
          <h1 className="font-serif text-[32px] leading-[1.15] tracking-normal [overflow-wrap:anywhere]">{secretQuestion}</h1>
        </div>
        <div className="flex flex-col gap-2">
          <label htmlFor="answer" className="text-[14px] font-medium">
            {m.gift.answerLabel}
          </label>
          <input
            id="answer"
            className="ui-input"
            value={answer}
            autoComplete="off"
            aria-invalid={wrongAnswer || limited || undefined}
            aria-describedby={wrongAnswer || limited ? "answer-error" : undefined}
            onChange={(event) => {
              setAnswer(event.target.value);
              setWrongAnswer(false);
              setLimited(false);
            }}
          />
          {(wrongAnswer || limited) && (
            <p id="answer-error" role="alert" className="text-[14px] font-medium text-danger">
              {limited ? m.gift.answerLimited : m.gift.answerWrong}
            </p>
          )}
        </div>
        {errorLine}
        <button type="submit" className="ui-button ui-button-primary" disabled={checking || !answer.trim()}>
          {checking ? m.gift.answerChecking : m.gift.answerSubmit}
        </button>
      </form>
    );
  }

  return (
    <Opening
      receiverName={receiverName}
      senderName={senderName}
      heading={m.gift.wrappedHeading(receiverName)}
      song={song}
      reveal={reveal}
      gate={gate}
      error={errorLine}
      after={
        <>
          <Link href="/create?for=christmas" className="ui-button ui-button-primary mt-3 w-full">
            {m.gift.makeOne}
          </Link>
          <p className="text-[14px] text-fg-muted">{m.gift.wrappedWith}</p>
          <ReportGift id={id} />
        </>
      }
    />
  );
}
