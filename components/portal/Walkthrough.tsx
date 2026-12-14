"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X } from "lucide-react";
import { episodes } from "@/lib/episodes/data";
import { TOOL_ICONS, FallbackToolIcon } from "@/lib/episodes/icons";
import { PrimaryButton, QuietButton, Slant } from "@/components/tool/kit";

// Remembers that this browser has seen the tour, so it only opens by itself once.
// It is a convenience only: if storage is blocked the tour simply shows again.
const SEEN_KEY = "ss-walkthrough-seen-v1";

const CARD_BG: Record<number, string> = { 1: "bg-ep1", 2: "bg-ep2", 3: "bg-ep3" };

// One plain-language explanation per episode. Tool names come from the episode data.
const COPY: Record<number, { headline: string; body: string }> = {
  1: {
    headline: "Find words that make people see, feel and believe.",
    body: "Turn a technical description into vivid everyday metaphors, check the balance of visual, emotional and logical language in anything you write, and find openings your audience won't expect.",
  },
  2: {
    headline: "Shape what you know into a story people remember.",
    body: "See your work through the eyes of the people it affects, and find the one sentence that says what your work is fighting for.",
  },
  3: {
    headline: "Get your story to the right people, in the right way.",
    body: "Build your full communication plan in the Content Tool, prepare for media interviews, plan a persuasive meeting and rehearse the questions you dread with an AI coach.",
  },
};

function readSeen(): boolean {
  try {
    return window.localStorage.getItem(SEEN_KEY) === "1";
  } catch {
    return false;
  }
}

function markSeen() {
  try {
    window.localStorage.setItem(SEEN_KEY, "1");
  } catch {
    /* storage blocked: nothing to do */
  }
}

export function useWalkthrough() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!readSeen()) setOpen(true);
  }, []);

  const close = useCallback(() => {
    markSeen();
    setOpen(false);
  }, []);

  return { open, show: () => setOpen(true), close };
}

export default function Walkthrough({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [step, setStep] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const last = episodes.length - 1;

  useEffect(() => {
    if (open) setStep(0);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    nextRef.current?.focus();
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setStep((s) => Math.min(s + 1, last));
      if (e.key === "ArrowLeft") setStep((s) => Math.max(s - 1, 0));
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose, last]);

  const ep = episodes[step];
  const copy = COPY[ep.number];

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-navy/80 px-4" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkthrough-title"
        className="relative w-full max-w-md overflow-hidden rounded-lg bg-white"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the tour"
          className="absolute right-2 top-2 z-10 inline-flex items-center justify-center w-10 h-10 rounded-md text-navy hover:bg-white/50"
        >
          <X className="h-5 w-5" />
        </button>

        <div className={`${CARD_BG[ep.number]} px-6 pb-6 pt-6`}>
          <p className="text-sm font-semibold text-navy">
            Episode {ep.number} of {episodes.length}
          </p>
          <h2 id="walkthrough-title" className="mt-1 text-3xl text-navy">
            {ep.title}
          </h2>
          <p className="mt-2 text-base font-medium leading-snug text-navy">{copy.headline}</p>
        </div>

        <div className="px-6 pt-5">
          <p className="text-base leading-relaxed text-navy">{copy.body}</p>
          <ul className="mt-4 space-y-2">
            {ep.tools.map((tool) => {
              const Icon = TOOL_ICONS[tool.icon] || FallbackToolIcon;
              return (
                <li key={tool.id} className="flex items-center gap-3 text-base font-medium text-navy">
                  <Slant className={`${CARD_BG[ep.number]} w-8 h-8 shrink-0`}>
                    <Icon className="h-4 w-4 text-navy" />
                  </Slant>
                  {tool.title}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="flex items-center justify-between gap-3 px-6 pb-6 pt-6">
          <div className="flex gap-1.5" aria-hidden="true">
            {episodes.map((e, i) => (
              <span key={e.slug} className={`ss-skew block h-4 w-2.5 border border-navy ${i === step ? "bg-navy" : "bg-white"}`} />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <QuietButton onClick={step > 0 ? () => setStep(step - 1) : onClose}>{step > 0 ? "Back" : "Skip"}</QuietButton>
            <PrimaryButton ref={nextRef} onClick={() => (step === last ? onClose() : setStep(step + 1))}>
              {step === last ? "Get started" : "Next"}
            </PrimaryButton>
          </div>
        </div>
      </div>
    </div>
  );
}
