"use client";

// The plan on a page: Why, Who, Should Statement, three messages each with
// story, statistic and soundbite, and the Watchout. It fills in as the
// participant works, shows unfinished parts as gaps, and carries the review's
// notes pinned to the part they refer to.

import type { ReactNode } from "react";
import type { AppState } from "@/lib/types";
import { cn } from "@/lib/utils";
import { PIP, getPart, isDone, partLabel, type PartKey } from "./parts";

export interface ReviewNote {
  part: PartKey;
  issue: string;
  rewrite: string;
}

interface Props {
  state: AppState;
  /** The part being edited right now, highlighted on the page. */
  active?: PartKey | null;
  onOpen?: (key: PartKey) => void;
  notes?: ReviewNote[];
  onApply?: (note: ReviewNote) => void;
  onDismiss?: (note: ReviewNote) => void;
  /** A plain version for printing: no buttons, no notes. */
  print?: boolean;
}

export function PlanPage({ state, active, onOpen, notes = [], onApply, onDismiss, print }: Props) {
  const origin = (key: PartKey) => state.origins?.[key];

  const Part = ({ k, label, big, quote, children }: { k: PartKey; label: string; big?: boolean; quote?: boolean; children?: ReactNode }) => {
    const text = getPart(state, k);
    const done = isDone(state, k);
    const mine = notes.filter((n) => n.part === k);
    const body = (
      <>
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold text-navy">{label}</span>
          {!print && done && origin(k) === "ai" && <span className="text-sm text-navy/80 shrink-0">AI draft</span>}
        </span>
        {children ??
          (text.trim() ? (
            <span className={cn("block text-navy whitespace-pre-wrap mt-0.5", big ? "font-head font-extrabold tracking-wide text-lg leading-snug" : "text-base leading-relaxed", !done && "text-navy/80")}>
              {quote && done ? `“${text}”` : text}
            </span>
          ) : (
            <span className="block text-base text-navy/80 mt-0.5">{print ? "Not written yet." : "Not written yet. Tap to write it."}</span>
          ))}
      </>
    );
    return (
      <div>
        {print || !onOpen ? (
          <div className={cn("block w-full text-left rounded-md px-3 py-2", !done && "border border-dashed border-navy/40")}>{body}</div>
        ) : (
          <button
            type="button"
            onClick={() => onOpen(k)}
            aria-label={`${label}: open to edit`}
            className={cn(
              "block w-full text-left rounded-md px-3 py-2 transition-colors hover:bg-ep3-light",
              !done && "border border-dashed border-navy/40",
              active === k && "bg-ep3-light ring-2 ring-navy"
            )}
          >
            {body}
          </button>
        )}
        {!print &&
          mine.map((n, i) => (
            <div key={i} className="mt-1.5 ml-3 rounded-md border-l-4 border-navy bg-ep3-light px-3 py-2.5 space-y-2">
              <p className="text-sm font-semibold text-navy">Review note</p>
              <p className="text-base text-navy leading-relaxed">{n.issue}</p>
              {n.rewrite && <p className="text-base text-navy leading-relaxed">Try: {n.rewrite}</p>}
              <div className="flex gap-2 flex-wrap">
                {n.rewrite && onApply && (
                  <button type="button" onClick={() => onApply(n)} className="min-h-10 px-3 rounded-md bg-navy text-white text-sm font-semibold">
                    Apply this suggestion
                  </button>
                )}
                {onDismiss && (
                  <button type="button" onClick={() => onDismiss(n)} className="min-h-10 px-3 rounded-md border border-navy/25 bg-white text-navy text-sm font-medium">
                    Dismiss
                  </button>
                )}
              </div>
            </div>
          ))}
      </div>
    );
  };

  const a = state.audience;
  const whoLines = [
    a.who && ["In the room", a.who],
    a.think && ["They think", a.think],
    a.care && ["They care about", a.care],
    a.barriers && ["Barriers", a.barriers],
  ].filter(Boolean) as [string, string][];
  const watchouts = state.watchouts.filter((w) => w.trim());

  return (
    <div className="space-y-2">
      <Part k="why" label="Why: the change you want" />
      <Part k="who" label="Who: your audience">
        {whoLines.length > 0 ? (
          <span className="block mt-0.5 space-y-1">
            {whoLines.map(([l, t]) => (
              <span key={l} className="block text-base text-navy leading-relaxed">
                <strong className="font-semibold">{l}:</strong> {t}
              </span>
            ))}
          </span>
        ) : undefined}
      </Part>
      <Part k="should" label="Should Statement" big quote />

      {[0, 1, 2].map((i) => (
        <div key={i} className="rounded-lg border border-navy/15 p-2 space-y-1">
          <Part k={`message${i}` as PartKey} label={`Message ${i + 1}: ${PIP[i]}`} />
          <div className={cn("grid gap-1", print ? "grid-cols-3" : "sm:grid-cols-1")}>
            <Part k={`story${i}` as PartKey} label="Story" />
            <Part k={`statistic${i}` as PartKey} label="Statistic" />
            <Part k={`soundbite${i}` as PartKey} label="Soundbite" quote />
          </div>
        </div>
      ))}

      <Part k="watchout" label="Watchout">
        {watchouts.length > 0 ? (
          <span className="block mt-0.5 space-y-1">
            {watchouts.map((w, i) => (
              <span key={i} className="block text-base text-navy leading-relaxed">
                {w}
              </span>
            ))}
          </span>
        ) : undefined}
      </Part>

      {(state.keptLines || []).length > 0 && (
        <div className="rounded-md px-3 py-2">
          <p className="text-sm font-semibold text-navy">Lines to use</p>
          {(state.keptLines || []).map((l, i) => (
            <p key={i} className="text-base text-navy leading-relaxed mt-0.5">
              {l}
            </p>
          ))}
        </div>
      )}
    </div>
  );
}

export { partLabel };
