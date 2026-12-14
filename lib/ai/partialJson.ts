// Reads JSON that is still being written. The AI sends its answer a few
// characters at a time; this turns whatever has arrived so far into the best
// valid value it can (finished items, plus the sentence currently being
// written), so the screen can show results as they come in.

type Frame = { t: "o" | "a"; s: "key" | "colon" | "value" | "next" };

const closers = (stack: Frame[]) =>
  stack
    .slice()
    .reverse()
    .map((f) => (f.t === "o" ? "}" : "]"))
    .join("");

/** Best-effort parse of incomplete JSON. Returns undefined if nothing usable yet. */
export function parsePartialJSON(input: string): unknown {
  let text = input.replace(/^\s*```(?:json)?\s*/, "");
  const start = text.search(/[{[]/);
  if (start === -1) return undefined;
  text = text.slice(start);

  const stack: Frame[] = [];
  let inStr = false;
  let strIsValue = false;
  let escaped = false;
  let inLiteral = false;
  // The last point at which the text, plus closing brackets, is valid JSON.
  let cp = 0;
  let cpClosers = "";

  const valueDone = (at: number) => {
    const top = stack[stack.length - 1];
    if (top) top.s = "next";
    cp = at;
    cpClosers = closers(stack);
  };

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inStr) {
      if (escaped) escaped = false;
      else if (ch === "\\") escaped = true;
      else if (ch === '"') {
        inStr = false;
        if (strIsValue) valueDone(i + 1);
        else stack[stack.length - 1].s = "colon";
      }
      continue;
    }
    const top = stack[stack.length - 1];
    if (ch === '"') {
      inStr = true;
      strIsValue = !top || top.t === "a" || top.s === "value";
    } else if (ch === "{" || ch === "[") {
      stack.push({ t: ch === "{" ? "o" : "a", s: ch === "{" ? "key" : "value" });
      cp = i + 1;
      cpClosers = closers(stack);
    } else if (ch === "}" || ch === "]") {
      if (inLiteral) {
        inLiteral = false;
        valueDone(i);
      }
      stack.pop();
      if (!stack.length) {
        try {
          return JSON.parse(text.slice(0, i + 1));
        } catch {
          return undefined;
        }
      }
      valueDone(i + 1);
    } else if (ch === ":") {
      if (top) top.s = "value";
    } else if (ch === ",") {
      if (inLiteral) {
        inLiteral = false;
        valueDone(i);
      }
      if (top) top.s = top.t === "o" ? "key" : "value";
    } else if (/\s/.test(ch)) {
      if (inLiteral) {
        inLiteral = false;
        valueDone(i);
      }
    } else {
      inLiteral = true;
    }
  }

  let candidate: string;
  if (inStr && strIsValue) {
    // A sentence is mid-flow: show it so far. Drop any half-written escape.
    const body = text.replace(/\\u[0-9a-fA-F]{0,3}$/, "").replace(/(^|[^\\])((?:\\\\)*)\\$/, "$1$2");
    candidate = `${body}"${closers(stack)}`;
  } else {
    candidate = text.slice(0, cp) + cpClosers;
  }
  try {
    return JSON.parse(candidate);
  } catch {
    try {
      return JSON.parse(text.slice(0, cp) + cpClosers);
    } catch {
      return undefined;
    }
  }
}
