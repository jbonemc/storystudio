"use client";

// Where an answer is given: out loud (the browser turns speech into text) or
// typed. A ring counts down the time for the format while they speak. When an
// answer is typed there is no clock, so the ring fills by word count instead.

import { useCallback, useEffect, useRef, useState } from "react";
import { Mic, RotateCcw, Square } from "lucide-react";
import { PrimaryButton, QuietButton, useDictation } from "@/components/tool/kit";
import { cn } from "@/lib/utils";
import { WORDS_PER_SECOND, splitWords } from "./shared";

export interface Captured {
  a: string;
  words: number;
  spokenSeconds: number | null;
  overAt: number | null;
}

// ── The ring ────────────────────────────────────────────────────────────────

interface RingProps {
  /** 0 to 1: how much of the allowance has been used. May go past 1. */
  used: number;
  big: string;
  small: string;
  label: string;
}

function Ring({ used, big, small, label }: RingProps) {
  const r = 42;
  const c = 2 * Math.PI * r;
  const over = used > 1;
  const left = Math.max(0, 1 - Math.min(used, 1));
  return (
    <div className="relative w-24 h-24 sm:w-28 sm:h-28 shrink-0" role="timer" aria-label={label}>
      <svg viewBox="0 0 100 100" className="w-full h-full -rotate-90" aria-hidden>
        <circle cx="50" cy="50" r={r} fill="none" strokeWidth="9" className={over ? "stroke-red-700" : "stroke-ep3"} />
        {!over && (
          <circle
            cx="50"
            cy="50"
            r={r}
            fill="none"
            strokeWidth="9"
            strokeLinecap="butt"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - left)}
            className="stroke-navy transition-[stroke-dashoffset] duration-200 ease-linear"
          />
        )}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center leading-none">
        <span className={cn("font-head font-extrabold text-2xl sm:text-3xl", over ? "text-red-800" : "text-navy")}>{big}</span>
        <span className={cn("text-sm mt-1", over ? "text-red-800 font-semibold" : "text-navy")}>{small}</span>
      </div>
    </div>
  );
}

// ── The answer box ──────────────────────────────────────────────────────────

interface Props {
  /** Seconds allowed for one answer in this setting. */
  limitSeconds: number;
  /** Said under the ring, e.g. "live radio". */
  setting: string;
  onSubmit: (answer: Captured) => void;
  /** Shown instead of the submit button's usual text. */
  submitLabel?: string;
}

export function AnswerBox({ limitSeconds, setting, onSubmit, submitLabel = "That's my answer" }: Props) {
  const [text, setText] = useState("");
  const [interim, setInterim] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const [sending, setSending] = useState(false);
  // How many words have a spoken timing, kept in step with `times` for the screen.
  const [stamped, setStamped] = useState(0);

  const textRef = useRef("");
  // The speaking clock: seconds spent with the microphone open.
  const clock = useRef({ banked: 0, since: 0, running: false });
  // The moment each spoken word arrived, in seconds on that clock.
  const times = useRef<number[]>([]);

  const now = () => clock.current.banked + (clock.current.running ? (performance.now() - clock.current.since) / 1000 : 0);

  const stamp = (count: number, final: boolean) => {
    const t = now();
    while (times.current.length < count) times.current.push(t);
    // A finished phrase can be shorter than the guess that came before it.
    if (final && times.current.length > count) times.current.length = count;
    setStamped(times.current.length);
  };

  const write = (next: string) => {
    textRef.current = next;
    setText(next);
  };

  const onPhrase = useCallback((phrase: string) => {
    if (!phrase) return;
    const next = textRef.current ? `${textRef.current.replace(/\s+$/, "")} ${phrase}` : phrase;
    write(next);
    stamp(splitWords(next).length, true);
  }, []);

  const onPartial = useCallback((partial: string) => {
    setInterim(partial);
    if (partial) stamp(splitWords(textRef.current).length + splitWords(partial).length, false);
  }, []);

  const { supported, listening, problem, start, stop } = useDictation(onPhrase, onPartial);

  // Run the speaking clock only while the microphone is open.
  useEffect(() => {
    if (!listening) return;
    clock.current.since = performance.now();
    clock.current.running = true;
    const tick = setInterval(() => setElapsed(now()), 200);
    return () => {
      clearInterval(tick);
      clock.current.banked = now();
      clock.current.running = false;
      setElapsed(clock.current.banked);
    };
  }, [listening]);

  const wordList = splitWords(text);
  const count = wordList.length;
  const interimCount = splitWords(interim).length;
  // The spoken timings still describe the text if it has only been tidied, not rewritten.
  const spoken = stamped > 0 && Math.abs(count - stamped) <= Math.max(2, Math.round(count * 0.15));
  const targetWords = Math.round(limitSeconds * WORDS_PER_SECOND);

  const finish = () => {
    const a = textRef.current.trim();
    const words = splitWords(a).length;
    if (!words) {
      setSending(false);
      return;
    }
    const wasSpoken = times.current.length > 0 && Math.abs(words - times.current.length) <= Math.max(2, Math.round(words * 0.15));
    let overAt: number | null = null;
    if (wasSpoken) {
      const i = times.current.findIndex((t) => t > limitSeconds);
      if (i !== -1 && i < words) overAt = i;
    } else if (words > targetWords * 1.1) {
      overAt = targetWords;
    }
    onSubmit({ a, words, spokenSeconds: wasSpoken ? Math.round(clock.current.banked) : null, overAt });
  };

  // If they submit while still speaking, wait for the last phrase to arrive first.
  useEffect(() => {
    if (sending && !listening) finish();
    // `finish` reads refs only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sending, listening]);

  const submit = () => {
    if (sending) return;
    setSending(true);
    if (listening) stop();
  };

  const startOver = () => {
    if (listening) stop();
    write("");
    setInterim("");
    times.current = [];
    setStamped(0);
    clock.current = { banked: 0, since: 0, running: false };
    setElapsed(0);
  };

  // What the ring shows.
  const idle = !listening && count === 0;
  let ring: RingProps;
  if (idle) {
    ring = { used: 0, big: String(limitSeconds), small: "seconds", label: `${limitSeconds} seconds for an answer` };
  } else if (listening || spoken) {
    const left = Math.ceil(limitSeconds - elapsed);
    ring =
      left >= 0
        ? { used: elapsed / limitSeconds, big: String(left), small: "seconds left", label: `${left} seconds left` }
        : { used: elapsed / limitSeconds, big: `+${-left}`, small: "over", label: `${-left} seconds over` };
  } else {
    ring =
      count <= targetWords
        ? { used: count / targetWords, big: String(count), small: `of ${targetWords} words`, label: `${count} of about ${targetWords} words` }
        : { used: count / targetWords, big: `+${count - targetWords}`, small: "words over", label: `${count - targetWords} words over` };
  }
  const over = ring.used > 1;

  return (
    <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-6 space-y-4">
      <div className="flex items-center gap-4 sm:gap-6">
        <Ring {...ring} />
        <div className="min-w-0 space-y-3">
          <p className="text-base text-navy leading-relaxed" aria-live="polite">
            {over
              ? "You are over. Finish on your message and stop."
              : listening
                ? "Listening. Speak as you would on the day."
                : idle
                  ? `An answer for ${setting} is about ${limitSeconds} seconds. The ring runs while you speak.`
                  : spoken
                    ? "Paused. Carry on speaking, or send your answer."
                    : `Typed answers have no clock, so the ring counts words: about ${targetWords} is ${limitSeconds} seconds' worth.`}
          </p>
          {supported && (
            <button
              type="button"
              onClick={listening ? stop : start}
              aria-pressed={listening}
              disabled={sending}
              title="Your browser turns your speech into text; in Chrome that is done by Google."
              className={cn(
                "inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-md text-base font-semibold border-2 border-navy transition-colors disabled:opacity-50",
                listening ? "bg-navy text-white" : "bg-ep3 text-navy hover:bg-ep3-light"
              )}
            >
              {listening ? <Square className="w-4 h-4 fill-current" /> : <Mic className="w-5 h-5" />}
              {listening ? "Stop" : count ? "Carry on speaking" : "Answer out loud"}
            </button>
          )}
        </div>
      </div>

      {problem && <p className="text-sm text-red-800">{problem}</p>}

      <div>
        <label htmlFor="practice-answer" className="block text-sm font-semibold text-navy">
          {supported ? "Your words appear here. You can also type, or tidy what was heard." : "Type your answer as you would say it out loud"}
        </label>
        {!supported && <p className="text-sm text-muted-ink mt-0.5">This browser cannot take dictation, so answers are typed here.</p>}
        <textarea
          id="practice-answer"
          value={text}
          onChange={(e) => write(e.target.value)}
          rows={5}
          maxLength={3000}
          disabled={sending}
          placeholder={supported ? "Press “Answer out loud”, or start typing." : "Start typing."}
          className="mt-2 w-full rounded-md border border-navy/25 bg-white px-3 py-2.5 text-lg text-navy leading-relaxed placeholder:text-muted-ink/70 focus-visible:outline-2 focus-visible:outline-navy resize-y"
        />
        {interim && (
          <p className="text-base text-muted-ink mt-1" aria-hidden>
            {interim}...
          </p>
        )}
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <PrimaryButton onClick={submit} disabled={count === 0 && interimCount === 0} busy={sending}>
          {submitLabel}
        </PrimaryButton>
        {(count > 0 || elapsed > 0) && (
          <QuietButton onClick={startOver} disabled={sending}>
            <RotateCcw className="w-4 h-4" /> Clear and start over
          </QuietButton>
        )}
      </div>
    </div>
  );
}
