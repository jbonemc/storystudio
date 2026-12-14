import { str, type ToolDef } from "./helpers";

// The Audience and Persuasion Planner: a game plan for one meeting, in the
// order it will happen. The JSON keys are in the order the screen shows them,
// so the page fills from the top as the answer is written.

export const AUDIENCE_JOBS: Record<string, ToolDef> = {
  planAudience: {
    tier: "deep",
    effort: "low",
    build: (p) => `Help this person prepare for a meeting, talk or pitch where they need a specific outcome, using Story Studio's Audience episode. Write a game plan in the order the meeting will happen: before the room, the opening, during, and when to make the ask.

The situation: ${str(p.situation, 2000)}
Who will be there: ${str(p.audience, 1500)}
What they want to happen: ${str(p.goal, 1000)}
${str(p.work, 1500) ? `Background on their work (context only, not the subject of the meeting unless they say so): ${str(p.work, 1500)}\n` : ""}${str(p.name, 120) ? `Their name: ${str(p.name, 120)}\n` : ""}${str(p.organisation, 200) ? `Their organisation: ${str(p.organisation, 200)}\n` : ""}
Work out, in this order:

1. "ask": the one specific thing to ask for, as a single sentence they could say out loud in the room.

2. "barriers": Story Studio names five barriers between a speaker and an audience: "physical" (the room, the format, the time, Zoom), "cultural" (how this workplace or this audience does things), "language" (jargon, their words against the audience's words), "perception" (who this audience thinks the speaker is) and "messenger" (whether someone else should say it). Usually one or two are doing all the work. Return ONLY the ones that genuinely apply here: one or two, three at the very most, the most important first. For each, the risk in one sentence and the move that gets round it in one sentence.

3. "before": what to do before the meeting. "messenger": one sentence on who else should speak, be in the room or be quoted, or that they are the right person to say it and why. "prepare": one or two concrete things to do or send beforehand.

4. "opening": "line" is the first thing they say, written for this audience, one or two sentences to be said aloud. "firstQuestion" is the first question they ask the room, to get the audience talking early.

5. "during": the 70/30 rule (spend 70 per cent of the time listening and 30 per cent talking). "questions": exactly three more questions to ask them, different from the first question, each one short enough to say in a breath. "listening": one or two sentences on when to stop talking and what to listen for. "whenToAsk": one sentence naming the moment to make the ask.

6. "room": reading the room. "goingWell": two or three short signs it is going well (things they would see or hear, a few words each), then "action": the one thing to do (make the ask, and how). "notGoingWell": two or three short signs it is not, then "action": the one thing to do (switch to empathy, reprioritise on the spot, pick the one thing they must leave with: say which one thing for this meeting).

7. "persuasion": the two or three of Cialdini's principles ("liking", "reciprocity", "authority", "consensus", "scarcity", "consistency") that fit this audience best. For each, "action" is one concrete, ethical thing to do for this meeting, written as an instruction that starts with a verb and could be ticked off a list (for example "Send the pilot data on Monday"), in one sentence. "when" is "before", "opening" or "during". Do not repeat an item already listed under "prepare".

8. "gaps": everything they need to find out before the meeting. Use only facts they have given; wherever the plan needs something they have not told you, write a short [bracketed placeholder] in the plan AND add it to "gaps" as a plain instruction that starts with a verb ("Find out who else has funded a pilot like this"). Every [bracket] in the plan must have a matching item in "gaps". No brackets inside "gaps" itself. Keep it to the gaps that matter: six at most, the most useful first, so use placeholders sparingly.

Keep every item short enough to read at a glance on a phone. No headings or labels inside the values.

Respond with JSON, keys in exactly this order: {
  "ask": "...",
  "barriers": [{"type": "physical" | "cultural" | "language" | "perception" | "messenger", "risk": "...", "move": "..."}],
  "before": {"messenger": "...", "prepare": ["...", "..."]},
  "opening": {"line": "...", "firstQuestion": "..."},
  "during": {"questions": ["...", "...", "..."], "listening": "...", "whenToAsk": "..."},
  "room": {"goingWell": {"signs": ["...", "..."], "action": "..."}, "notGoingWell": {"signs": ["...", "..."], "action": "..."}},
  "persuasion": [{"principle": "...", "action": "...", "when": "before" | "opening" | "during"}],
  "gaps": ["...", "..."]
}`,
  },
};
