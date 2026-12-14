import { str, type ToolDef } from "./helpers";

export const IDEA_JOBS: Record<string, ToolDef> = {
  generateOpposites: {
    tier: "standard",
    build: (p) => `Story Studio's Opposites Device. A researcher's usual way of talking about their work has stopped working: the audience has heard the message before and switched off. The device takes the message they always deliver and says the exact opposite, pushed far enough to be provocative, usually funny, and impossible to ignore. The irony must be unmistakable. Underneath the joke there is always a real point, and the provocation is how the audience arrives at that point fresh.

Here is how this person usually describes their work:
"""${str(p.description, 2500)}"""

Worked examples of the device, in the course's own register:
- A climate scientist who always warns and then reaches for hope. The opposite of warning: sell the benefits of a warmer planet so ludicrously that nobody could miss the irony. The opposite of hope: open with no hope whatsoever, played for laughs ("so I have booked three weeks on a tropical island, I am eating and drinking what I like and I am bingeing Netflix"). The opposite of "everyone must do more": we do not need everybody, we need you.
- Antibiotic resistance. The opposite of fighting resistance: let the bugs win, fast-forward survival of the fittest, back to the dark ages, only the strongest left and climate change solved on the side; the only catch is knowing who survives. The opposite of reducing infections: eliminate them completely, in hermetically sealed pods where nobody touches, eats or uses the bathroom except through a disinfected tube. The opposite of a few people in pharma: conscript everyone into finding antibiotics, military service for drug discovery (with a genuine point about citizen science underneath).
- Medieval manuscripts. The opposite of scholarship: it is hard work, so let's just make things up about the 12th century, who would know, it is not as if history matters. The opposite of old: turn the manuscripts into Snapchat threads. The opposite of remembering: imagine nobody knew anything beyond yesterday, no Easter Rising, no Troubles, no Second World War.
- Self-driving cars. What if nobody was allowed to drive and only robots had licences? What if the car did not ask where you wanted to go, it took you where you needed to go? Car crashes create a lot of jobs, in fairness; maybe we do not want fewer.
- Dark matter. What if I am wrong and dark matter does not exist? Why don't we just look for things that are easy to find? Imagine nobody knew what an atom was; not long ago that knowledge seemed to have no practical use at all.

Notice: each one names what it is the opposite OF (the warning, the hope, the call to action, the field's basic assumption, the scale, the timeline), and each pushes to an extreme. Most are comic; some are sincere ("what if I am wrong"). All of them land somewhere true.

Now do this for the person above.

1. In one plain sentence, name the message they always deliver, the one their audience has learned to expect. Use only what they wrote; do not guess at private feelings or motives.
2. Write 4 opposites. Each one:
   - names what it flips, in the form "The opposite of ..." (hope, urgency, precision, the expert being right, big, slow, everyone)
   - is written as something the speaker could say out loud to open, 1 to 3 sentences, first person where it helps, with the irony impossible to miss
   - pushes far enough to be ludicrous or startling; a mild reframing is not an opposite
   - stays attached to their actual subject and invents no facts about their work; no square-bracket placeholders, write around any detail you do not have
   - gives "expected": the part of their usual message this one flips, written as the plain sentence the audience expects to hear from them at that point, 20 words at most, built only from what they wrote
   - gives where it lands: the true point the provocation earns them, in one sentence
   - gives "next": the next sentence, the one the speaker says straight after the opposite to take the audience from the surprising line to the real point. One or two sentences in the first person, 35 words at most, written to be said out loud. It drops the irony in the open (the audience should hear the turn) and it finishes on the real point, in the speaker's own plain words. It must follow on from the line with no gap: said together, the line and the next sentence are a complete opening of 50 to 75 words: count them, and cut the next sentence if the two run over. It does not explain the joke, apologise for it or start with "But seriously"
   - gives "tone": "comic" or "sincere", so the speaker can choose by the room they will be in
   The worked examples above are for register only; do not reuse their jokes unless the subject genuinely matches.
   Vary the tone: at least two comic, at least one sincere or vulnerable (the researcher doubting themselves, or the field's assumption questioned straight). No two may flip the same expectation.
   The four differ by WHICH PART of the usual message is flipped (the subject itself, the direction of travel, who has to act, the scale, the timeline, the remedy), not by how strong they are. Take the usual message apart into its parts first, then flip a different part each time. Keep "oppositeOf" short, as in the examples ("The opposite of urgency"): do not add the name of the part after it.
3. If the subject is sensitive (illness, children, death, poverty, trauma, identity), fill "care" for the opposites where it applies: one line on keeping the joke on the idea and never on the people affected. Otherwise leave "care" as an empty string.
4. One closing sentence of coaching on how to use whichever one they choose. Write it in your own words; do not repeat the course wording the screen already shows.

Respond with JSON: {"usualMessage": "...", "opposites": [{"oppositeOf": "The opposite of ...", "expected": "...", "line": "...", "next": "...", "tone": "comic", "lands": "...", "care": ""}], "tip": "..."}`,
  },

  shouldStatementCoach: {
    tier: "standard",
    build: (p) => {
      const draft = str(p.draft, 400);
      const checkOnly = p.checkOnly === true && !!draft;
      const checks = `{"world": {"pass": true, "why": ""}, "noMethods": {"pass": true, "why": ""}, "short": {"pass": true, "why": ""}, "injustice": {"pass": true, "why": ""}}`;
      const intro = `A Should Statement is one sentence that captures what a person's work is ultimately fighting for. It names the problem, it reveals their values and it creates an emotional response, all at once. It is said straight after their name: "My name is [X] and I believe that [Should Statement]. I work for [Organisation]."

Examples from the course: "No child should be left alone in the dark." "Medical students should listen to their patients, they have so much to tell us." "A career in general practice should be sustainable." "People should have access to dedicated services to help them quit vaping."

THE FOUR CHECKS. Every Should Statement is tested against these, each one a pass or a miss:
- "world": it is a claim about the world. It says how things should be for people, not what the speaker's project, team or field does or needs. Miss: it is about the research ("We should fund more studies of..."), or it is a goal for the work rather than a belief.
- "noMethods": no technology or methods. Nothing about how the work is done: no technique, tool, data, model, drug class or jargon. A person outside the field understands every word.
- "short": short enough to say after your name. One sentence, about 16 words at most, sayable in one breath after "I believe that". Count the words before you decide.
- "injustice": it names an injustice. Someone specific is being let down, left out or put at risk, and the listener can feel that it is unfair. Miss: it is neutral, technical, or something nobody would disagree with or care about.

Mark each check true or false as a strict coach would. A statement can miss one and still be worth showing: say so, never mark a miss as a pass to be kind. When a check passes, leave "why" as an empty string. When it misses, "why" is one short sentence (15 words at most) that says what in the wording misses and what would fix it.`;

      if (checkOnly) {
        return `${intro}

This person has written their own Should Statement and wants it tested.

Their work, for context: """${str(p.description, 2500)}"""

Their statement: "${draft}"

Test it against the four checks, exactly as written. Do not rewrite it.

Respond with JSON: {"checks": ${checks}}`;
      }

      return `${intro}

Help this person write theirs.

Their work: """${str(p.description, 2500)}"""
${
  draft
    ? `
Their own draft: "${draft}"

First, in "draftCheck": test their draft against the four checks, exactly as they wrote it, and in "works" say in one sentence what is already good about it (be specific to their words).

Then write 6 statements. The first is an improved version of their draft: keep their voice and as many of their words as you can, change only what the missed checks ask for, and set "fromDraft" to true on it. If the draft already passes all four, the first is a tighter or more vivid cut of it. The other 5 are fresh options.`
    : `
Write 5 statements.`
}

The options must be genuinely different from each other: vary who is being let down (a different person or group each time where the work allows), and vary the pattern ("No [person] should...", "[People] should...", "Nobody should have to...", "It should not take...", "We should not accept..."). Use only what they wrote about their work, and invent no facts or figures. Write each one to pass all four checks, then test it as strictly as you would test someone else's. If one of your own options misses a check, rewrite it until it passes before you answer, so that a miss on an option you wrote is rare. The checks judge the wording against the four definitions above and nothing else.

For each statement, "note" is one short line on the feeling it creates in a listener. Start with the feeling itself, named in two or three words, then a colon and a few plain words on why it stirs that. Do not start with a verb about the statement, and name a different feeling for each one.

Respond with JSON, keys in this order: {${draft ? `"draftCheck": {"checks": ${checks}, "works": "..."}, ` : ""}"statements": [{"statement": "...", ${draft ? `"fromDraft": false, ` : ""}"note": "...", "checks": ${checks}}]}`;
    },
  },

  generatePrisms: {
    tier: "standard",
    build: (p) => `Teach "prisming": retelling a story from the point of view of different people affected by it. Each prism is a fresh way into the same work.

Identify 5-6 different stakeholders connected to this work. Be diverse and far-reaching: include people directly and indirectly affected, and at least one unexpected person (a carer, a colleague, a sceptic, someone ten years away). For each: who they are; a one-line angle (what makes their view interesting); and a retelling of the work from their perspective, in first person or close third person, of 4-6 sentences.

Make each retelling feel like a different person, not the same summary in a new voice. In it, cover what this person wants, what they fear or doubt, what they would notice first, and one concrete image or detail drawn from the description that only they would pick out. Use a different tone for each (hopeful, wary, practical, curious and so on).

These are imagined voices to help find new angles. Ground each in what the description says. Do not give anyone invented backstory, events, anecdotes or figures; describe how they would feel about the facts given. Concrete means built from the facts supplied, never new facts.

Description: ${str(p.description, 3000)}

Respond with JSON: {"prisms": [{"stakeholder": "...", "angle": "...", "perspective": "..."}]}`,
    pick: (r) => r.prisms,
  },

  prismOpening: {
    tier: "standard",
    build: (p) => `Write the opening of a talk about this work, told through one stakeholder's eyes (prisming). 3-5 sentences the speaker could say out loud, starting with that person's world rather than the research, then turning to the work. Use only facts from the description; [bracket] anything the speaker must fill in, such as a real person's name used with permission.

The work: ${str(p.description, 2500)}
The prism: ${str(p.stakeholder, 200)}: ${str(p.angle, 300)}
${str(p.audience, 300) ? `The audience: ${str(p.audience, 300)}` : ""}

Respond with JSON: {"opening": "...", "why": "one sentence on why this way in works for this audience"}`,
  },
};
