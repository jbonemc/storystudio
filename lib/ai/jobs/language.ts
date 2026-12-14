import { str, type ToolDef } from "./helpers";

// The Language Analyser. The screen colours the participant's own text by
// language type and works out the balance itself, by counting the words inside
// the spans below. So the prompts ask for spans, never for scores.

const TYPES = `The three types of language taught in Story Studio:
- VISUAL: begs us to see. A metaphor, an image, a scene, a sensory detail, a concrete object you could photograph. Test: "What does that look like?" If you cannot picture it, it is not visual.
- EMOTIONAL: urges us to feel. Human stakes, a person affected, urgency, hope, fear, empathy, words chosen for their feeling.
- LOGICAL: urges us to believe. Precise numbers, dates, names, titles, places, sources, evidence, a stated method or a line of reasoning.

Marking rules:
- Mark only phrases that clearly are one of the three. Abstract, general or filler wording stays unmarked: most weak text is mostly unmarked, and that is the useful finding. Do not be generous.
- Specialist terms and jargon are never visual or emotional. A technical term names a method or a thing precisely, so it may sit inside a logical span, but a sentence of abstract jargon with no fact in it is unmarked.
- A vague claim of importance ("a growing threat", "significant implications") is not emotional and not logical. It is unmarked.
- A [bracketed placeholder] is never part of a span.
- Mark the phrase that does the work (usually 2 to 12 words), not the whole sentence, unless the whole sentence is one image or one piece of evidence.
- Each span is copied EXACTLY from the text, character for character: same spelling, capitals, punctuation and spacing, taken from one sentence, never joined across a gap and never corrected. Spans must not overlap. List them in the order they appear.`;

const SPAN = `{"text": "exact phrase", "type": "visual" | "emotional" | "logical"}`;

const audienceLine = (v: unknown) => (str(v, 300) ? `\nWho it is for: ${str(v, 300)}` : "");

export const LANGUAGE_JOBS: Record<string, ToolDef> = {
  analyseLanguage: {
    tier: "standard",
    build: (p) => `Mark up the text below by language type so it can be highlighted on the participant's screen.

${TYPES}

Then find the jargon: every specialist term, acronym or piece of insider wording that ${str(p.audience, 300) ? "this audience" : "a non-specialist"} would not use themselves. For each, copy the term EXACTLY as it appears in the text and give a plain-English alternative that could replace it in the same sentence without changing the grammar (same part of speech, same number, lower case unless it is a name). If there is none, return an empty list. Each term once only, eight at most: the ones that would lose a listener.

Finish with "overall": two short sentences of coaching, spoken to them as "you". First what the text already does well, then the one type of language to add more of and where. Do not give percentages or scores: the screen works those out.
${audienceLine(p.audience)}
Text: """${str(p.text, 3000)}"""

Respond with JSON, keys in this order: {
  "spans": [${SPAN}],
  "jargon": [{"term": "exact term from the text", "plain": "plain-English alternative"}],
  "overall": "..."
}`,
  },

  // One sentence, two or three ways. Shown when the participant taps a sentence.
  rewriteSentence: {
    tier: "standard",
    build: (p) => `The participant has tapped one sentence of their text because it needs more life. Offer rewrites of that ONE sentence only.

${TYPES}

Write these versions of the sentence:
1. "visual" (label "Add a picture"): the same point, with something the listener can see. Ask "What does that look like?" and answer it with an everyday image or comparison.
2. "emotional" (label "Add the human stake"): the same point, with who it matters to and what is at stake for them.
3. "plain" (label "Say it plainly"): ONLY if the sentence contains jargon. The same point in everyday words. Leave this one out otherwise.

Rules for every version:
- Keep every fact, number, name and claim in the sentence exactly as given. Do not add numbers, results, people, places or events that are not in their text. A comparison or image drawn from everyday life is not a fact and is welcome. Do not make a general statement more specific than they made it (if they wrote "environmental reservoirs" or "surfaces", do not list bed rails, taps or door handles as if they had found them there; if they wrote "patients", do not describe one): naming examples of their general category is inventing a finding. Reach for a comparison ("like ...") instead, or put the specifics in the placeholder for them to fill in. Where the version needs a real detail they have not given, write a [bracketed placeholder] saying what to put there, at most one per version, three to eight words long, worded so the sentence still reads as a sentence with the placeholder in it.
- One sentence, or two short ones. No longer than about one and a half times the original. It must read naturally in place of the original, in the same voice and tense, and connect to the sentences around it.
- Plain words. Written to be said aloud.
- In "highlight", copy EXACTLY from your new sentence the one phrase that carries the picture (for "visual") or the feeling (for "emotional"), so it can be coloured. For "plain", leave "highlight" as an empty string.
${audienceLine(p.audience)}
The whole text, for context only: """${str(p.text, 3000)}"""

The sentence to rewrite: """${str(p.sentence, 800)}"""

Respond with JSON: {"options": [{"kind": "visual" | "emotional" | "plain", "label": "...", "sentence": "...", "highlight": "..."}]}`,
    pick: (r) => r.options,
  },

  rewriteLanguage: {
    tier: "standard",
    build: (p) => `Rewrite the text below so it balances visual, emotional and logical language for ${str(p.audience, 300) ? `this audience: ${str(p.audience, 300)}` : "a non-specialist audience"}.

Rules for the rewrite:
- Keep every fact and claim exactly as given: do not add numbers, results, people or events that are not in the original, and do not make a general statement more specific than they made it. A comparison or image drawn from everyday life is not a fact and is welcome. Where a picture or human moment would help but needs a fact they have not given, use a [bracketed placeholder]: two at most, each worded so its sentence still reads as a sentence with the placeholder in it.
- The rewrite must hold all three: at least one phrase a listener can see, at least one that says who this matters to and what is at stake for them, and the facts they gave.
- Keep the logical backbone: their precise terms may stay where they give credibility, explained in everyday words the first time.
- Keep roughly the same length and the same order of ideas. Plain words, written to be said aloud.

Then mark up YOUR REWRITE (not the original) so both versions can be shown highlighted side by side.

${TYPES}

Mark the rewrite as strictly as you would mark a stranger's text.

Finish with "changes": two or three lines, one per main change, each saying what you changed and why it helps.

Text: """${str(p.text, 3000)}"""

Respond with JSON, keys in this order: {
  "rewrite": "...",
  "spans": [${SPAN}],
  "changes": ["...", "..."]
}`,
  },
};
