// Working out the marked-up page in the browser: where each quoted phrase sits
// in the text, where the sentences are, and the balance between the three
// types of language. Nothing here asks the AI for a number, so the same text
// with the same highlights always gives the same bar.

export type LangType = "visual" | "emotional" | "logical";
export const LANG_TYPES: LangType[] = ["visual", "emotional", "logical"];

export interface Span {
  text: string;
  type: LangType;
}
export interface Jargon {
  term: string;
  plain: string;
}
export interface Balance {
  visual: number;
  emotional: number;
  logical: number;
  plain: number;
}

const isType = (t: unknown): t is LangType => t === "visual" || t === "emotional" || t === "logical";

/** Keeps only the spans that are complete enough to use (a streamed answer arrives in pieces). */
export function cleanSpans(list: unknown): Span[] {
  if (!Array.isArray(list)) return [];
  return list
    .filter((s): s is Span => !!s && typeof s === "object" && typeof (s as Span).text === "string" && (s as Span).text.trim().length > 0 && isType((s as Span).type))
    .map((s) => ({ text: s.text, type: s.type }));
}

export function cleanJargon(list: unknown): Jargon[] {
  if (!Array.isArray(list)) return [];
  const seen = new Set<string>();
  return list
    .filter((j): j is Jargon => !!j && typeof j === "object" && typeof (j as Jargon).term === "string" && typeof (j as Jargon).plain === "string")
    .map((j) => ({ term: j.term.trim(), plain: j.plain.trim() }))
    .filter((j) => {
      if (!j.term || !j.plain || seen.has(j.term.toLowerCase())) return false;
      seen.add(j.term.toLowerCase());
      return true;
    });
}

const WORD = /[A-Za-z0-9À-ɏ]+(?:['’-][A-Za-z0-9À-ɏ]+)*/g;
const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Finds a quoted phrase in the text. Tries the exact wording first; if the AI
 * changed a comma, a dash, a quote mark or a capital, falls back to matching
 * the same words in the same order. Returns null when it is not there at all.
 */
function locate(text: string, phrase: string, free: (start: number, end: number) => boolean): [number, number] | null {
  let from = 0;
  while (from <= text.length) {
    const start = text.indexOf(phrase, from);
    if (start === -1) break;
    if (free(start, start + phrase.length)) return [start, start + phrase.length];
    from = start + 1;
  }
  const words = phrase.match(WORD);
  if (!words || !words.length) return null;
  let loose: RegExp;
  try {
    loose = new RegExp(words.map(escape).join("[^A-Za-z0-9\\u00C0-\\u024F\\n]{1,6}"), "gi");
  } catch {
    return null;
  }
  for (let m = loose.exec(text); m; m = loose.exec(text)) {
    if (free(m.index, m.index + m[0].length)) return [m.index, m.index + m[0].length];
    loose.lastIndex = m.index + 1;
  }
  return null;
}

export interface Markup {
  /** The language type of each character, or null where it is uncoloured. */
  typeAt: (LangType | null)[];
  /** The index into the jargon list for each character, or -1. */
  jargonAt: number[];
  /** Phrases the AI quoted that could not be found in the text. */
  missed: number;
}

export function markUp(text: string, spans: Span[], jargon: Jargon[] = []): Markup {
  const typeAt: (LangType | null)[] = new Array(text.length).fill(null);
  const jargonAt: number[] = new Array(text.length).fill(-1);
  let missed = 0;
  for (const sp of spans) {
    const at = locate(text, sp.text, (s, e) => {
      for (let i = s; i < e; i++) if (typeAt[i]) return false;
      return true;
    });
    if (!at) {
      missed++;
      continue;
    }
    for (let i = at[0]; i < at[1]; i++) typeAt[i] = sp.type;
  }
  jargon.forEach((j, n) => {
    // Every place the term appears, whole words only.
    let re: RegExp;
    try {
      re = new RegExp(`(^|[^A-Za-z0-9])(${escape(j.term)})(?![A-Za-z0-9])`, "gi");
    } catch {
      return;
    }
    for (let m = re.exec(text); m; m = re.exec(text)) {
      const start = m.index + m[1].length;
      for (let i = start; i < start + m[2].length; i++) if (jargonAt[i] === -1) jargonAt[i] = n;
    }
  });
  return { typeAt, jargonAt, missed };
}

/** Drops the spans that no longer appear in the text (after an edit or a swap). */
export function stillThere(text: string, spans: Span[]): Span[] {
  const used: boolean[] = new Array(text.length).fill(false);
  return spans.filter((sp) => {
    const at = locate(text, sp.text, (s, e) => {
      for (let i = s; i < e; i++) if (used[i]) return false;
      return true;
    });
    if (!at) return false;
    for (let i = at[0]; i < at[1]; i++) used[i] = true;
    return true;
  });
}

export interface Sentence {
  start: number;
  /** One past the last character of the sentence (closing punctuation included, trailing space not). */
  end: number;
}

const ABBREVIATIONS = new Set(["e.g", "i.e", "dr", "mr", "mrs", "ms", "prof", "vs", "st", "no", "fig", "approx", "inc", "ltd"]);

/** Splits the text into sentences, keeping where each one sits. */
export function sentences(text: string): Sentence[] {
  const out: Sentence[] = [];
  let start = -1;
  const close = (end: number) => {
    if (start !== -1 && end > start) out.push({ start, end });
    start = -1;
  };
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "\n") {
      close(i);
      continue;
    }
    if (start === -1) {
      if (/\s/.test(c)) continue;
      start = i;
    }
    if (c === "." || c === "!" || c === "?") {
      // Take in any run of closing punctuation: ..." or ?) and so on.
      let end = i + 1;
      while (end < text.length && /[.!?"'”’)\]]/.test(text[end])) end++;
      const next = text[end];
      const atBreak = next === undefined || /\s/.test(next);
      if (!atBreak) continue;
      if (c === ".") {
        const before = text.slice(start, i).split(/\s/).pop() || "";
        if (ABBREVIATIONS.has(before.toLowerCase().replace(/^[("'“‘]+/, ""))) continue;
        // A single capital is an initial ("J. Smith"), not the end of a sentence.
        if (/^[A-Z]$/.test(before)) continue;
      }
      close(end);
      i = end - 1;
    }
  }
  close(text.replace(/\s+$/, "").length);
  return out;
}

export interface Piece {
  text: string;
  type: LangType | null;
  jargon: number;
}

/** The stretch of text from `from` to `to`, cut wherever the colour or the jargon marking changes. */
export function pieces(text: string, from: number, to: number, m: Markup): Piece[] {
  const out: Piece[] = [];
  let at = from;
  for (let i = from + 1; i <= to; i++) {
    if (i === to || m.typeAt[i] !== m.typeAt[at] || m.jargonAt[i] !== m.jargonAt[at]) {
      out.push({ text: text.slice(at, i), type: m.typeAt[at] ?? null, jargon: m.jargonAt[at] ?? -1 });
      at = i;
    }
  }
  return out;
}

/** True when nothing in this stretch of text has a colour. */
export function uncoloured(from: number, to: number, m: Markup): boolean {
  for (let i = from; i < to; i++) if (m.typeAt[i]) return false;
  return true;
}

/**
 * The balance bar: the share of words in each colour, and the share left
 * plain. Whole percentages that always add up to 100.
 */
export function balance(text: string, m: Markup): Balance {
  const counts = { visual: 0, emotional: 0, logical: 0, plain: 0 };
  let total = 0;
  WORD.lastIndex = 0;
  for (let w = WORD.exec(text); w; w = WORD.exec(text)) {
    counts[m.typeAt[w.index] || "plain"]++;
    total++;
  }
  if (!total) return { visual: 0, emotional: 0, logical: 0, plain: 100 };
  const keys = ["visual", "emotional", "logical", "plain"] as const;
  const exact = keys.map((k) => (counts[k] / total) * 100);
  const whole = exact.map(Math.floor);
  let left = 100 - whole.reduce((a, b) => a + b, 0);
  // Hand the leftover points to the largest remainders, so the four add up to 100.
  const order = exact.map((v, i) => ({ i, r: v - Math.floor(v) })).sort((a, b) => b.r - a.r || a.i - b.i);
  for (const o of order) {
    if (left <= 0) break;
    whole[o.i]++;
    left--;
  }
  return { visual: whole[0], emotional: whole[1], logical: whole[2], plain: whole[3] };
}

export const balanceOf = (text: string, spans: Span[]) => balance(text, markUp(text, spans));

export const sameBalance = (a: Balance, b: Balance) => a.visual === b.visual && a.emotional === b.emotional && a.logical === b.logical && a.plain === b.plain;

/** Swaps a jargon term for its plain version everywhere it appears, keeping a leading capital. */
export function swapTerm(text: string, term: string, plain: string): string {
  let re: RegExp;
  try {
    re = new RegExp(`(^|[^A-Za-z0-9])(${escape(term)})(?![A-Za-z0-9])`, "gi");
  } catch {
    return text;
  }
  return text.replace(re, (_all, lead: string, found: string) => {
    const acronym = found.length > 1 && found === found.toUpperCase();
    const capital = !acronym && /^[A-Z]/.test(found) && /^[a-z]/.test(plain);
    return lead + (capital ? plain.charAt(0).toUpperCase() + plain.slice(1) : plain);
  });
}
