// Shared pieces for every AI job: the job shape, input clean-up and the
// Content Tool plan summary.

import type { Tier } from "../models";

export type Params = Record<string, unknown>;

export interface ToolDef {
  tier: Tier;
  /** Deep tier only: "low" thinks briefly so the answer starts sooner. Default "medium". */
  effort?: "low" | "medium";
  build: (p: Params) => string;
  /** Pull the part of the parsed JSON the screen needs. Defaults to all of it. */
  pick?: (parsed: Record<string, unknown>) => unknown;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

export const str = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max).trim() : "");
export const list = (v: unknown) =>
  Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => (x as string).trim()) : [];

/** Everything the participant has decided so far in the Content Tool. */
export interface PlanContext {
  documents?: string;
  summary?: string;
  behaviourChange?: string;
  audience?: { who?: string; think?: string; care?: string; barriers?: string };
  shouldStatement?: string;
  messages?: string[];
  stories?: string[];
  statistics?: string[];
  soundbites?: string[];
  watchouts?: string[];
}

export const PIP = ["Problem", "Inspiration", "Payoff"];

/** A plain-text block describing the plan so far, or "" if there is none. */
export function planBlock(raw: unknown, opts: { includeDocuments?: boolean } = {}): string {
  if (!raw || typeof raw !== "object") return "";
  const p = raw as PlanContext;
  const lines: string[] = [];
  if (opts.includeDocuments !== false && str(p.documents)) lines.push(`Their project, in their words:\n${str(p.documents, 6000)}`);
  if (str(p.behaviourChange)) lines.push(`The change they want (their Why): ${str(p.behaviourChange)}`);
  const a = p.audience || {};
  const aud = [
    str(a.who) && `Who is in the room: ${str(a.who)}`,
    str(a.think) && `What this audience already thinks or knows: ${str(a.think)}`,
    str(a.care) && `What this audience cares about: ${str(a.care)}`,
    str(a.barriers) && `Barriers they expect: ${str(a.barriers)}`,
  ].filter(Boolean);
  if (aud.length) lines.push(`Their audience (Who):\n${aud.join("\n")}`);
  if (str(p.shouldStatement)) lines.push(`Their Should Statement: "${str(p.shouldStatement)}"`);
  // Index by position, not by filtered list, so Message 2's story stays with Message 2.
  const at = (arr: unknown, i: number) => (Array.isArray(arr) ? str(arr[i]) : "");
  const msgs = Array.isArray(p.messages) ? p.messages : [];
  msgs.forEach((raw, i) => {
    const m = str(raw);
    if (!m) return;
    const parts = [`Message ${i + 1} (${PIP[i] || "Message"}): ${m}`];
    const s = at(p.stories, i);
    const st = at(p.statistics, i);
    const sb = at(p.soundbites, i);
    if (s) parts.push(`  Story: ${s}`);
    if (st) parts.push(`  Statistic: ${st}`);
    if (sb) parts.push(`  Soundbite: "${sb}"`);
    lines.push(parts.join("\n"));
  });
  const w = list(p.watchouts);
  if (w.length) lines.push(`Watchouts they have noted:\n- ${w.join("\n- ")}`);
  if (!lines.length) return "";
  return `THE PARTICIPANT'S PLAN SO FAR (use it; do not contradict their choices):\n${lines.join("\n\n")}\n\n`;
}

export const AUDIENCE_HINTS: Record<string, string> = {
  public: "a general public audience with no specialist knowledge",
  children: "children of about ten, or adults who want the simplest possible picture",
  decision: "decision-makers such as a hospital board, funders or policymakers, who are busy and care about outcomes, cost and risk",
  specialists: "specialists in a neighbouring field, who know the basics but not this work",
};
