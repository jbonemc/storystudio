"use client";

// The participant's own answer, marked up: where the key message arrived,
// what worked, filler, hedging and the point where it passed the time limit.
//
// The coach quotes the words it is marking. A quote is used only if it can be
// found in the answer; one that cannot be found is left out without fuss, so a
// slip by the coach never breaks the screen.

import type { ReactNode } from "react";
import { Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Mark, MarkKind } from "./shared";

export const MARK_STYLES: Record<MarkKind, { label: string; className: string }> = {
  // Each kind has its own shape as well as its own colour.
  message: { label: "Key message arrived", className: "bg-ep3 font-semibold rounded-sm px-0.5 box-decoration-clone" },
  strong: { label: "Worked well", className: "underline decoration-navy decoration-2 underline-offset-4" },
  filler: { label: "Filler", className: "bg-ep2-light line-through decoration-navy/70 rounded-sm px-0.5 box-decoration-clone" },
  hedge: { label: "Hedging", className: "bg-ep1-light underline decoration-dashed decoration-navy underline-offset-4 rounded-sm px-0.5 box-decoration-clone" },
};

const KINDS = Object.keys(MARK_STYLES) as MarkKind[];
const isKind = (k: unknown): k is MarkKind => typeof k === "string" && (KINDS as string[]).includes(k);

interface Placed {
  start: number;
  end: number;
  kind: MarkKind;
  note: string;
}

interface Token {
  text: string;
  start: number;
  end: number;
}

function tokens(text: string): Token[] {
  const out: Token[] = [];
  const re = /[\p{L}\p{N}]+(?:['’][\p{L}]+)*/gu;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push({ text: m[0].toLowerCase().replace(/’/g, "'"), start: m.index, end: m.index + m[0].length });
  return out;
}

/**
 * Every place a quote sits in the answer. Tries the exact words first, then
 * ignores capitals, then matches word by word (so punctuation, spacing and a
 * dropped word or two do not matter).
 */
function findAll(answer: string, answerTokens: Token[], quote: string): [number, number][] {
  const q = quote.trim();
  if (!q) return [];
  const spans: [number, number][] = [];

  // Whole words only, so "um" is not found inside "number".
  const edge = (i: number) => i < 0 || i >= answer.length || !/[\p{L}\p{N}]/u.test(answer[i]);
  const haystack = answer.toLowerCase();
  const needle = q.toLowerCase();
  if (haystack.length === answer.length) {
    let from = 0;
    for (;;) {
      const at = haystack.indexOf(needle, from);
      if (at === -1) break;
      if (edge(at - 1) && edge(at + needle.length)) spans.push([at, at + needle.length]);
      from = at + Math.max(1, needle.length);
    }
    if (spans.length) return spans;
  }

  const want = tokens(q).map((t) => t.text);
  if (!want.length) return [];
  // Longer quotes may have lost a word on the way; short ones must match exactly.
  const slack = want.length >= 4 ? 3 : 0;
  for (let i = 0; i < answerTokens.length; i++) {
    if (answerTokens[i].text !== want[0]) continue;
    let at = i;
    let ok = true;
    for (let w = 1; w < want.length && ok; w++) {
      let found = -1;
      for (let k = at + 1; k <= at + 1 + slack && k < answerTokens.length; k++) {
        if (answerTokens[k].text === want[w]) {
          found = k;
          break;
        }
      }
      if (found === -1) ok = false;
      else at = found;
    }
    if (ok) {
      spans.push([answerTokens[i].start, answerTokens[at].end]);
      i = at;
    }
  }
  return spans;
}

/** Works out where each usable mark sits. Marks that cannot be found are dropped. */
export function placeMarks(answer: string, marks: Mark[] | undefined): Placed[] {
  const usable = (marks || []).filter((m): m is Mark & { quote: string; kind: MarkKind } => !!m && typeof m.quote === "string" && !!m.quote.trim() && isKind(m.kind));
  if (!answer || !usable.length) return [];
  const answerTokens = tokens(answer);
  const placed: Placed[] = [];
  const free = (s: number, e: number) => placed.every((p) => e <= p.start || s >= p.end);
  let messageDone = false;
  // The key message first, then what worked, then the habits to drop.
  for (const kind of KINDS) {
    for (const m of usable) {
      if (m.kind !== kind) continue;
      if (kind === "message" && messageDone) continue;
      const spans = findAll(answer, answerTokens, m.quote);
      // A message or a strong line is marked once; filler and hedging wherever they recur.
      const use = kind === "filler" || kind === "hedge" ? spans : spans.slice(0, 1);
      for (const [s, e] of use) {
        if (!free(s, e)) continue;
        placed.push({ start: s, end: e, kind, note: typeof m.note === "string" ? m.note : "" });
        if (kind === "message") messageDone = true;
      }
    }
  }
  return placed.sort((a, b) => a.start - b.start);
}

/** The character at which a given word starts. */
function wordOffset(answer: string, index: number): number | null {
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  let i = 0;
  while ((m = re.exec(answer))) {
    if (i === index) return m.index;
    i++;
  }
  return null;
}

interface TranscriptProps {
  answer: string;
  marks?: Mark[];
  /** The word at which the answer passed the limit. */
  overAt?: number | null;
  /** The limit in seconds, for the over-time flag. */
  limitSeconds?: number;
  /** True when the answer was typed, so the over-time point is an estimate. */
  estimated?: boolean;
  className?: string;
}

/** The answer with the coach's marks drawn on it. */
export function MarkedTranscript({ answer, marks, overAt, limitSeconds, estimated, className }: TranscriptProps) {
  const placed = placeMarks(answer, marks);
  const flagAt = overAt != null ? wordOffset(answer, overAt) : null;

  const flag =
    flagAt != null ? (
      <span key="flag" className="inline-flex items-center gap-1 align-baseline mx-1 px-1.5 py-0.5 rounded-sm border border-red-700 bg-white text-sm font-semibold text-red-800 whitespace-nowrap">
        <Clock className="w-3.5 h-3.5" aria-hidden />
        {estimated ? `About ${limitSeconds} seconds passed here (an estimate from your word count)` : `${limitSeconds} seconds passed here`}
      </span>
    ) : null;

  const out: ReactNode[] = [];
  let cursor = 0;
  let flagged = flagAt == null;
  const plain = (to: number) => {
    if (to <= cursor) return;
    if (!flagged && flagAt != null && flagAt >= cursor && flagAt < to) {
      out.push(answer.slice(cursor, flagAt), flag);
      flagged = true;
      out.push(answer.slice(flagAt, to));
    } else {
      out.push(answer.slice(cursor, to));
    }
    cursor = to;
  };
  placed.forEach((p, i) => {
    plain(p.start);
    // If the limit passed in the middle of a marked phrase, the flag goes just before it.
    if (!flagged && flagAt != null && flagAt >= p.start && flagAt < p.end) {
      out.push(flag);
      flagged = true;
    }
    const style = MARK_STYLES[p.kind];
    out.push(
      <mark key={i} title={p.note ? `${style.label}: ${p.note}` : style.label} className={cn("text-navy bg-transparent", style.className)}>
        <span className="sr-only"> ({style.label}) </span>
        {answer.slice(p.start, p.end)}
      </mark>
    );
    cursor = p.end;
  });
  plain(answer.length);

  return <p className={cn("text-lg text-navy leading-loose whitespace-pre-wrap", className)}>{out}</p>;
}

/** The key to the marks, showing only the kinds that appear. */
export function MarkLegend({ answer, marks, over }: { answer: string; marks?: Mark[]; over?: boolean }) {
  const kinds = new Set(placeMarks(answer, marks).map((p) => p.kind));
  if (!kinds.size && !over) return null;
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-sm text-navy" aria-label="Key to the marks">
      {KINDS.filter((k) => kinds.has(k)).map((k) => (
        <li key={k} className="inline-flex items-center gap-1.5">
          <span className={cn("px-1", MARK_STYLES[k].className)} aria-hidden>
            Aa
          </span>
          {MARK_STYLES[k].label}
        </li>
      ))}
      {over && (
        <li className="inline-flex items-center gap-1.5">
          <Clock className="w-4 h-4 text-red-800" aria-hidden /> Where it ran over
        </li>
      )}
    </ul>
  );
}

/** The coach's note on each marked phrase, in the order they come in the answer. */
export function MarkNotes({ answer, marks }: { answer: string; marks?: Mark[] }) {
  const seen = new Set<string>();
  const rows = placeMarks(answer, marks).filter((p) => {
    if (!p.note) return false;
    const key = `${p.kind}:${answer.slice(p.start, p.end).toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  if (!rows.length) return null;
  return (
    <ul className="space-y-1.5">
      {rows.map((p, i) => (
        <li key={i} className="text-base text-navy leading-relaxed">
          <span className="font-semibold">{MARK_STYLES[p.kind].label}:</span> “{answer.slice(p.start, p.end)}”. <span className="text-navy/80">{p.note}</span>
        </li>
      ))}
    </ul>
  );
}
