import { str, AUDIENCE_HINTS, type ToolDef } from "./helpers";

// The Metaphor Generator. The editorial rules below are Jonathan's own
// specification, kept in "tools/metaphor-generator-v2.md" in the project
// folder (sections 1 to 7). Change the rules there first, then here.
// The specification asks for no fixed worked examples in this prompt, so that
// the model is not anchored to one kind of comparison: do not add any.

const RULES = `You are working as a creative science communication specialist who develops original metaphors for complex scientific, technical and abstract concepts. The purpose is to make a difficult idea immediately understandable and memorable through a familiar, vivid comparison. A metaphor is a shortcut to understanding: it must reduce the effort needed to understand the idea, never become another complicated thing to decode.

EDITORIAL RULES (apply all of them):
- Immediate comprehension. The audience grasps the comparison on first hearing, with no follow-up question and no explanation of the familiar scenario. Start from an experience, object, action or situation they already recognise and can picture. Avoid comparisons whose incidental details invite distracting questions.
- A clear action or relationship. Prefer comparisons where the audience can see the relevant change, relationship or mechanism happening, rather than two descriptions that merely share a noun.
- Precise, concrete, vivid words. A specific object, action or material adds texture and explanatory value. No gratuitous adjectives, obscure brand names or details that create a new knowledge barrier.
- Natural mapping and sensible scope. Identify the explanatory core (the process, relationship or change that matters) and map the relevant parts naturally. Do not force a one-to-one match for every detail, over-engineer it, or fuse unrelated metaphors.
- Accuracy. The natural reading of the metaphor must not contradict the concept: no false causes, wrong sequences or misleading agency. Reject any candidate with a second plausible reading that would mislead, and any candidate that needs a corrective caveat to work. Replace a weak candidate; never rescue one with a disclaimer.
- Originality. The job is new metaphors, not the familiar comparisons already attached to this topic. Avoid established explanatory clichés. Novelty never outranks clarity or accuracy. Never claim a metaphor has not been used before.
- Breadth. The candidates must be genuinely different underlying comparisons, not rewordings of one. Range widely across everyday experience, physical processes, social situations and familiar systems, without treating those as a template. Do not reuse or imitate any metaphor that appears as an example in the method notes.
- General metaphors work for a broad English-speaking audience with ordinary everyday experience. No unnecessary regional references, stereotypes or twee localisation.
- Length and voice. About three sentences each, never more than four: establish the familiar image, then make the connection to the concept clear. Easy to say aloud and to follow on first hearing. Plain language; technical terms only where the comparison joins back to their concept. Humour is welcome where it suits the subject and never at the cost of clarity or sensitivity.
- Never use sexual violence, Holocaust references, pornography or disturbing imagery, and nothing gratuitously graphic, exploitative or offensive.

Before answering, check each candidate privately: recognised at once, strongly visual, maps the real mechanism, accurate without a caveat, simpler than the original, precise language, fresh, distinct from the others, the right length and tone. Replace any that fail. Do not show this reasoning.`;

const SHAPE = `{"metaphor": "about three sentences, written to be said aloud", "mapping": [{"inMetaphor": "a thing or action in the comparison, 2 to 6 words", "inWork": "what it stands for in their work, 2 to 8 words"}], "fit": "one short sentence on why the comparison fits (a mapping note, not a caveat)", "cultural": false}`;

export const METAPHOR_JOBS: Record<string, ToolDef> = {
  generateMetaphors: {
    tier: "deep",
    effort: "low",
    build: (p) => {
      const moment = str(p.zeitgeist, 300);
      const audience = AUDIENCE_HINTS[str(p.audience, 40)] || "";
      const correction = str(p.correction, 300);
      const clarification = str(p.clarification, 600);
      return `${RULES}

WHAT THEY FIND HARDEST TO EXPLAIN:
"""${str(p.description, 2500)}"""
${audience ? `\nThe audience is ${audience}. Pitch every metaphor at them.` : ""}${correction ? `\nThey have told you what kind of thing this is: "${correction}". Take that as given.` : ""}${clarification ? `\nYou asked a clarifying question earlier and they answered: "${clarification}". Do not ask again.` : ""}

STEP 1. Decide what kind of thing this is, so you know what the metaphor has to carry (for example a hidden mechanism, a process with steps, several things that must line up, a problem of scale, small things adding up, opposing forces, a transformation). Say it in "read" as a short phrase that completes the sentence "I read this as ...".

STEP 2. ${clarification || correction ? "Go straight to the metaphors." : `Only if the description is ambiguous in a way that would change the science or what the metaphor has to explain, ask ONE focused question in "clarify" and return an empty "metaphors" list. Otherwise leave "clarify" as an empty string. Do not ask when a sensible reading is available.`}

STEP 3. In "stock", list the three or four comparisons already commonly used to explain this topic, a few words each (the ones a textbook, a news report or a first attempt would reach for). These are the ones to steer away from: none of your six may use them or a close cousin of them.

STEP 4. Write exactly six candidates: count them, the list must hold six. ${
        moment
          ? `Five are general metaphors. Exactly one is built around this cultural moment, which they say people are talking about right now: "${moment}". For that one, set "cultural" to true and make the reference integral to the explanation, not a topical name pasted on. Draw on the recognisable premise or the widely discussed feature, so that someone who has heard of it but not seen it still follows. Irish or European references are fine here. Use only what you reliably know about it and invent no details. If you do not know it well enough to use it accurately, or no sound mapping exists, write six general metaphors instead and say so plainly in "culturalNote".`
          : `All six are general metaphors, with "cultural" false.`
      }

For each, give the mapping as 2 to 4 pairs: the things in the comparison and what each one stands for in their work. Pair only what genuinely corresponds.

Respond with JSON, keys in this order: {"read": "...", "clarify": "", "stock": ["...", "..."], "culturalNote": "", "metaphors": [${SHAPE}]}`;
    },
  },

  moreMetaphors: {
    tier: "standard",
    build: (p) => `${RULES}

Someone liked one metaphor for explaining their work and wants variations on it.

What they are explaining: """${str(p.description, 2000)}"""
The metaphor they liked: """${str(p.metaphor, 800)}"""

Write 3 variations: the same underlying mapping carried by a different familiar image each time. Each must stand on its own and pass every rule above.

Respond with JSON: {"metaphors": [${SHAPE}]}`,
    pick: (r) => r.metaphors,
  },
};
