import { str, type ToolDef } from "./helpers";

const HOW: Record<string, string> = {
  shorter: "Make it shorter: about half the length, keeping the one idea that matters most.",
  plainer: "Make it plainer: everyday words a non-specialist would use, short sentences, no jargon.",
  bolder: "Make it bolder: more direct and more vivid, a stronger verb, a firmer claim. Do not add facts or exaggerate what is true.",
};

// Jobs any tool can call.
export const SHARED_JOBS: Record<string, ToolDef> = {
  // "Shorter", "Plainer" and "Bolder" on a result card.
  reshapeText: {
    tier: "quick",
    build: (p) => `Rewrite the line below for someone to say out loud. ${HOW[str(p.how, 20)] || HOW.shorter}

Keep the meaning, the facts and any [bracketed placeholders] exactly as they are. Keep it the same kind of thing (a metaphor stays a metaphor, a question stays a question). Return one version only.
${str(p.context, 1500) ? `\nWhat it is for: ${str(p.context, 1500)}\n` : ""}
The line: """${str(p.text, 2000)}"""

Respond with JSON: {"text": "..."}`,
    pick: (r) => r.text,
  },
};
