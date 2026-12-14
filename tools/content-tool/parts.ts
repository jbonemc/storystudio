// The parts of a Content Tool plan: what they are called, where they live in
// the saved state, which stage edits them and how complete the plan is.

import type { AppState, MessageData } from "@/lib/types";

export const PIP = ["Problem", "Inspiration", "Payoff"] as const;

export type PartKey =
  | "why"
  | "who"
  | "should"
  | "watchout"
  | `message${0 | 1 | 2}`
  | `story${0 | 1 | 2}`
  | `statistic${0 | 1 | 2}`
  | `soundbite${0 | 1 | 2}`;

/** The four stages, after the start screen (stage 0). */
export const STAGES = [
  { n: 1, title: "Why and Who", short: "Why and Who" },
  { n: 2, title: "The Should Statement", short: "Should Statement" },
  { n: 3, title: "Three messages with their proof", short: "Messages" },
  { n: 4, title: "The Watchout", short: "Watchout" },
] as const;

export const initialMessage = (): MessageData => ({
  text: "", story: "", storyAdvice: "", statistic: "", statisticAdvice: "", soundbite: "", soundbiteAdvice: "",
});

export const freshState = (): AppState => ({
  step: 0, documents: "", documentSummary: "", behaviourChange: "",
  shouldStatements: [], selectedShouldStatement: "", customShouldStatement: "",
  suggestedMessages: [], selectedMessages: ["", "", ""], messageExplanations: [],
  messages: [initialMessage(), initialMessage(), initialMessage()],
  audience: { who: "", think: "", care: "", barriers: "" },
  watchouts: [],
  isLoading: false,
  version: 2,
  origins: {},
  keptLines: [],
});

/** Opens a saved plan, filling in anything added since it was saved. */
export function restore(data: unknown): AppState {
  const base = freshState();
  if (!data || typeof data !== "object") return base;
  const d = data as Partial<AppState>;
  // Plans saved by the ten-step tool numbered their steps 0 to 9.
  const oldToNew = [0, 1, 1, 2, 3, 3, 3, 3, 4, 4];
  const step = d.version === 2 ? Math.min(Math.max(Number(d.step) || 0, 0), 4) : oldToNew[Number(d.step) || 0] ?? 1;
  const should = d.customShouldStatement || d.selectedShouldStatement || "";
  return {
    ...base,
    ...d,
    step: d.version !== 2 && (d.documents || "").trim() ? Math.max(step, 1) : step,
    customShouldStatement: should,
    selectedShouldStatement: "",
    audience: { ...base.audience, ...(d.audience || {}) },
    selectedMessages: [0, 1, 2].map((i) => d.selectedMessages?.[i] || ""),
    messages: [0, 1, 2].map((i) => ({ ...initialMessage(), ...(d.messages?.[i] || {}) })),
    watchouts: Array.isArray(d.watchouts) ? d.watchouts : [],
    origins: d.origins || {},
    keptLines: Array.isArray(d.keptLines) ? d.keptLines : [],
    isLoading: false,
    version: 2,
  };
}

const idx = (key: string) => Number(key.slice(-1)) as 0 | 1 | 2;

export function getPart(s: AppState, key: PartKey): string {
  if (key === "why") return s.behaviourChange;
  if (key === "should") return s.customShouldStatement || s.selectedShouldStatement;
  if (key === "who") return [s.audience.who, s.audience.think, s.audience.care, s.audience.barriers].filter(Boolean).join("\n");
  if (key === "watchout") return s.watchouts.filter(Boolean).join("\n");
  if (key.startsWith("message")) return s.selectedMessages[idx(key)] || "";
  if (key.startsWith("story")) return s.messages[idx(key)].story;
  if (key.startsWith("statistic")) return s.messages[idx(key)].statistic;
  return s.messages[idx(key)].soundbite;
}

/** Returns the change to make to the state so that `key` holds `text`. */
export function setPart(s: AppState, key: PartKey, text: string, origin: "ai" | "mine"): Partial<AppState> {
  const origins = { ...(s.origins || {}), [key]: origin };
  if (key === "why") return { behaviourChange: text, origins };
  if (key === "should") return { customShouldStatement: text, selectedShouldStatement: "", origins };
  if (key === "who" || key === "watchout") return { origins };
  const i = idx(key);
  if (key.startsWith("message")) {
    const selectedMessages = [0, 1, 2].map((n) => (n === i ? text : s.selectedMessages[n] || ""));
    return { selectedMessages, origins };
  }
  const field = key.startsWith("story") ? "story" : key.startsWith("statistic") ? "statistic" : "soundbite";
  return { messages: s.messages.map((m, n) => (n === i ? { ...m, [field]: text } : m)), origins };
}

export function partLabel(key: PartKey): string {
  if (key === "why") return "Why";
  if (key === "who") return "Who";
  if (key === "should") return "Should Statement";
  if (key === "watchout") return "Watchout";
  const n = idx(key) + 1;
  if (key.startsWith("message")) return `Message ${n} (${PIP[n - 1]})`;
  if (key.startsWith("story")) return `Message ${n} story`;
  if (key.startsWith("statistic")) return `Message ${n} statistic`;
  return `Message ${n} soundbite`;
}

export function stageOf(key: PartKey): number {
  if (key === "why" || key === "who") return 1;
  if (key === "should") return 2;
  if (key === "watchout") return 4;
  return 3;
}

/** The review names parts as message1, story2 and so on (counting from one). */
export function partFromReview(name: string | undefined): PartKey | null {
  if (!name) return null;
  const k = name.trim().toLowerCase();
  if (k === "why" || k === "who" || k === "should" || k === "watchout") return k;
  const m = k.match(/^(message|story|statistic|soundbite)([123])$/);
  return m ? (`${m[1]}${Number(m[2]) - 1}` as PartKey) : null;
}

/**
 * The 13 items of the master plan, in Jonathan's count: the change you want,
 * three messages, and a story, statistic and soundbite under each. The Should
 * Statement, the Who and the Watchout sit around them.
 */
export const THIRTEEN: PartKey[] = [
  "why",
  "message0", "story0", "statistic0", "soundbite0",
  "message1", "story1", "statistic1", "soundbite1",
  "message2", "story2", "statistic2", "soundbite2",
];

// A part still holding a "[tell the story of...]" prompt is not written yet.
const isPrompt = (t: string) => /^\s*\[[^\]]*\]\s*$/.test(t);
export const isDone = (s: AppState, key: PartKey) => {
  const t = getPart(s, key).trim();
  return t.length > 0 && !isPrompt(t);
};

export function progress(s: AppState) {
  const done = THIRTEEN.filter((k) => isDone(s, k)).length;
  // The Should Statement is written straight after the Why, though it is not one of the 13.
  const order: PartKey[] = ["why", "should", ...THIRTEEN.slice(1)];
  const firstGap = order.find((k) => !isDone(s, k));
  let next = "";
  let nextKey: PartKey | null = firstGap || null;
  if (firstGap) {
    const n = firstGap.startsWith("message") || /\d$/.test(firstGap) ? idx(firstGap) + 1 : 0;
    next =
      firstGap === "why" ? "Start with your Why: the change you want."
      : firstGap === "should" ? "Your plan needs its Should Statement."
      : firstGap.startsWith("message") ? `Message ${n} (${PIP[n - 1]}) is not written yet.`
      : firstGap.startsWith("story") ? `Message ${n} needs a story.`
      : firstGap.startsWith("statistic") ? `Message ${n} needs a statistic.`
      : `Message ${n} needs a soundbite.`;
  } else if (!s.audience.who.trim()) {
    next = "All 13 items are written. Now say who is in the room.";
    nextKey = "who";
  } else if (!s.watchouts.some((w) => w.trim())) {
    next = "All 13 items are written. Finish with your Watchout.";
    nextKey = "watchout";
  } else {
    next = "Your plan is complete. Review it, then practise it out loud.";
  }
  return { done, total: THIRTEEN.length, next, nextKey };
}
