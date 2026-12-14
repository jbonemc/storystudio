// Shared by the Interview Prep Coach and the Q&A Drill: the choices on the
// set-up screens, Jonathan's reminder lines, the shape of a practice session
// and the numbers worked out from it.
//
// The reminder lines are Jonathan's own sentences from the course material
// (lib/ai/method.ts, sections 14 and 15). Change the wording there first.

import { listSaved } from "@/lib/aiClient";

export type Mode = "interview" | "qa";

// ── Set-up choices ──────────────────────────────────────────────────────────

/** `seconds` is how long one answer should run in that format; `length` is the usual length of that kind of interview. */
export const FORMATS = [
  { value: "radio-live", label: "Live radio", say: "live radio", seconds: 30, length: "5" },
  { value: "radio-recorded", label: "Pre-recorded radio", say: "pre-recorded radio", seconds: 20, length: "clip" },
  { value: "tv", label: "TV", say: "TV", seconds: 30, length: "clip" },
  { value: "print", label: "Print", say: "print", seconds: 45, length: "long" },
  { value: "podcast", label: "Podcast", say: "a podcast", seconds: 60, length: "long" },
  { value: "panel", label: "Panel", say: "a panel", seconds: 45, length: "10" },
] as const;

/** `questions` is how many the practice interview asks; `say` is how the length is described to the coach. */
export const LENGTHS = [
  { value: "clip", label: "A short clip", questions: 3, say: "a short clip: two or three questions, of which one answer may be used" },
  { value: "5", label: "About 5 minutes", questions: 5, say: "about 5 minutes" },
  { value: "10", label: "About 10 minutes", questions: 6, say: "about 10 minutes" },
  { value: "long", label: "20 minutes or more", questions: 8, say: "20 minutes or more" },
] as const;

export const INTERVIEWERS = [
  { value: "friendly", label: "Friendly", note: "Curious and on your side. A good place to start." },
  { value: "rushed", label: "Rushed", note: "Short of time and has barely read the press release. Wants the short version." },
  { value: "hostile", label: "Hostile", note: "Sceptical and pressing. This is your blocking and bridging practice." },
] as const;

export const ROOMS = [
  { value: "peers", label: "Peers" },
  { value: "funders", label: "Funders" },
  { value: "public", label: "The public" },
  { value: "board", label: "A board" },
  { value: "students", label: "Students" },
] as const;

export const formatOf = (value: string) => FORMATS.find((f) => f.value === value) || FORMATS[0];
export const lengthOf = (value: string) => LENGTHS.find((l) => l.value === value) || LENGTHS[1];

/** Seconds allowed for one answer in the Q&A Drill: "Keep your replies short and offer to go deeper". */
export const QA_SECONDS = 45;

/** Words spoken in a second at about 150 words a minute. Used only when an answer was typed. */
export const WORDS_PER_SECOND = 2.5;

// ── Question types ──────────────────────────────────────────────────────────

/** How each kind of question is named to the participant, after they have answered it. */
export const QUESTION_LABELS: Record<string, string> = {
  opening: "the opening question",
  "follow-up": "a follow-up question",
  challenge: "a hard question",
  "off-topic": "an off-topic question",
  sceptical: "a sceptical question",
  "too-detailed": "a too-detailed question",
  "what-for-me": 'a "what does this mean for me" question',
  hostile: "a hostile question",
};

function shuffle<T>(list: T[]): T[] {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Decides the kind of each question before the session starts, so the mix is right. */
export function planQuestions(mode: Mode, total: number, opts: { interviewer?: string; curveballs?: boolean } = {}): string[] {
  const n = Math.max(1, total);
  if (mode === "qa") {
    const base = ["sceptical", "what-for-me", "too-detailed"];
    let plan: string[] = [];
    while (plan.length < n) plan = plan.concat(shuffle(base));
    plan = plan.slice(0, n);
    if (opts.curveballs) {
      // One hostile or off-topic question, never the first when there is a choice.
      const at = n === 1 ? 0 : 1 + Math.floor(Math.random() * (n - 1));
      plan[at] = Math.random() < 0.5 ? "hostile" : "off-topic";
    }
    return plan;
  }
  const plan: string[] = Array.from({ length: n }, (_, i) => (i === 0 ? "opening" : "follow-up"));
  if (opts.interviewer === "hostile") {
    // Every question after the opening is one to block and bridge.
    for (let i = 1; i < n; i++) plan[i] = i === 2 ? "off-topic" : "challenge";
  } else if (n >= 3) {
    // Even a friendly interview has one hard moment.
    plan[n - 2] = "challenge";
    if (opts.interviewer === "rushed" && n >= 5) plan[2] = "off-topic";
  }
  return plan;
}

// ── Jonathan's reminder lines ───────────────────────────────────────────────

export interface Reminder {
  id: string;
  name: string;
  /** His one-line reminder. */
  line: string;
  /** Words to start with. A prompt, not an answer. */
  starter?: string;
}

/** The five thinking-on-your-feet techniques, within reach during the Q&A Drill. */
export const TECHNIQUES: Reminder[] = [
  {
    id: "clarify",
    name: "Clarify",
    line: "“‘In what way?’ or ‘How do you mean?’ is usually enough, and you often get a better version of the question back.”",
    starter: "In what way?",
  },
  {
    id: "pause",
    name: "Pause",
    line: "“It's perfectly fine for you to pause before answering.”",
    starter: "I'm glad you brought that up.",
  },
  {
    id: "bridge",
    name: "Bridge",
    line: "“Identify with the emotion, in your own words, and then bring people to what is being done about it.”",
    starter: "What I do think matters here is...",
  },
  {
    id: "admit",
    name: "Admit what you don't know",
    line: "“‘I don't know, but I'll find out and get back to you by Tuesday’ is often more impressive than bluffing.”",
    starter: "I don't know, but I'll find out and get back to you by...",
  },
  {
    id: "three-part",
    name: "Three-part answer",
    line: "“The 3-part answer approach will always give you a structure: Past, Present, Future, or Micro, Macro, Global.”",
    starter: "There are three parts to that...",
  },
];

/** Blocking and bridging, within reach in the interview studio. */
export const INTERVIEW_REMINDERS: Reminder[] = [
  {
    id: "block",
    name: "Block",
    line: "“Never say ‘no comment’. It is a red rag, and it becomes the story.”",
    starter: "Look, there are some things that I can talk about, and some things that I can't, for obvious reasons. What I can tell you is...",
  },
  {
    id: "bridge",
    name: "Bridge",
    line: "Answer, Bridge, Control. “It works when it is done quickly, warmly and with a smile.”",
    starter: "From my point of view, the important issue is not so much x, it's rather y.",
  },
  {
    id: "others",
    name: "Asked about someone else",
    line: "Never criticise others.",
    starter: "You'll have to ask them, I'm here to talk about our own work.",
  },
  {
    id: "stop",
    name: "Know when to stop",
    line: "“If the host starts nodding quickly, they are politely asking you to stop. An interview is a conversation, not a speech.”",
  },
];

/** How a technique is named in the feedback and the summary. */
export const TECHNIQUE_NAMES: Record<string, string> = {
  clarify: "Clarify",
  pause: "Pause",
  bridge: "Bridge",
  admit: "Admit what you don't know",
  "three-part": "Three-part answer",
  "block-bridge": "Block and bridge",
};

// ── A practice session ──────────────────────────────────────────────────────

export type MarkKind = "message" | "strong" | "filler" | "hedge";

export interface Mark {
  quote?: string;
  kind?: string;
  note?: string;
}

/** Coaching on one answer. Every field may be missing while it is still being written. */
export interface Feedback {
  marks?: Mark[];
  technique?: { used?: string; calledFor?: string; line?: string };
  worked?: string;
  change?: string;
  betterAnswer?: string;
  message?: { arrived?: boolean; finishedOn?: boolean };
}

/** One go at answering a question. */
export interface Attempt {
  a: string;
  words: number;
  /** How long they spoke for, when the answer was dictated. Null when it was typed. */
  spokenSeconds: number | null;
  /** The word at which the answer passed the limit, or null if it stayed inside. */
  overAt: number | null;
  feedback: Feedback | null;
}

export interface Turn extends Attempt {
  q: string;
  /** The kind of question, shown after they answer. */
  type: string;
  /** Earlier goes at the same question, oldest first. */
  earlier?: Attempt[];
}

export interface SessionSummary {
  strengths: string[];
  habit: string;
  progress?: string;
}

export interface Stats {
  answers: number;
  avgWords: number;
  /** Answers that finished on a key message. */
  finishedOn: number;
  /** Answers in which a key message arrived at all. */
  arrived: number;
  /** Answers that ran past the limit. */
  over: number;
  /** How often each technique was used, by id. */
  techniques: Record<string, number>;
}

/** What is kept from the last saved session, to compare with and to start from. */
export interface Previous {
  stats: Stats | null;
  habit: string;
  date: string;
}

export interface SessionState {
  id: string;
  /** The kind of each question, decided at the start. */
  plan: string[];
  turns: Turn[];
  /** The question on screen, waiting for an answer. */
  question: string | null;
  /** The next question, fetched while they read their feedback. */
  upNext: string | null;
  view: "answer" | "feedback" | "summary";
  /** Set while they are having another go at the question they just answered. */
  retrying?: boolean;
  summary: SessionSummary | null;
  previous: Previous | null;
  /** The Story Bank row, once the server has confirmed the save. */
  savedId?: string;
}

export function newSession(plan: string[], previous: Previous | null): SessionState {
  return {
    id: `s${Date.now().toString(36)}`,
    plan,
    turns: [],
    question: null,
    upNext: null,
    view: "answer",
    summary: null,
    previous,
  };
}

export const splitWords = (text: string) => text.trim().split(/\s+/).filter(Boolean);

export function sessionStats(turns: Turn[]): Stats {
  const done = turns.filter((t) => t.a);
  const techniques: Record<string, number> = {};
  for (const t of done) {
    const used = t.feedback?.technique?.used;
    if (used && used !== "none" && TECHNIQUE_NAMES[used]) techniques[used] = (techniques[used] || 0) + 1;
  }
  return {
    answers: done.length,
    avgWords: done.length ? Math.round(done.reduce((sum, t) => sum + (t.words || 0), 0) / done.length) : 0,
    finishedOn: done.filter((t) => t.feedback?.message?.finishedOn === true).length,
    arrived: done.filter((t) => t.feedback?.message?.arrived === true).length,
    over: done.filter((t) => t.overAt != null).length,
    techniques,
  };
}

/** The summary as one paragraph, for the Story Bank's plain-text view. */
export function summaryText(s: SessionSummary | null): string {
  if (!s) return "";
  const strengths = (s.strengths || []).filter(Boolean);
  return [
    strengths.length ? `What you did well: ${strengths.join(" ")}` : "",
    s.progress ? `Since last time: ${s.progress}` : "",
    s.habit ? `The one habit to practise: ${s.habit}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** The most recent saved practice session of this kind, or null. Throws if the Story Bank cannot be reached. */
export async function loadPrevious(mode: Mode, exceptId?: string): Promise<Previous | null> {
  const rows = await listSaved("practice");
  for (const row of rows) {
    if (row.id === exceptId) continue;
    const d = row.data as { mode?: string; stats?: Stats; habit?: string } | null;
    if (!d || (d.mode || "interview") !== mode) continue;
    return { stats: d.stats && typeof d.stats.answers === "number" ? d.stats : null, habit: typeof d.habit === "string" ? d.habit : "", date: row.updated_at };
  }
  return null;
}

/** The three key messages from the participant's latest saved Content Tool plan, if there is one. */
export async function loadPlanMessages(): Promise<{ title: string; messages: string[]; documents: string } | null> {
  const plans = await listSaved("content-tool");
  for (const plan of plans) {
    const data = plan.data as { selectedMessages?: unknown; documents?: unknown } | null;
    const found = Array.isArray(data?.selectedMessages) ? data.selectedMessages.filter((m): m is string => typeof m === "string" && !!m.trim()) : [];
    if (found.length) return { title: plan.title, messages: found.slice(0, 3), documents: typeof data?.documents === "string" ? data.documents : "" };
  }
  return null;
}
