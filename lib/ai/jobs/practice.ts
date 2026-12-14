import { str, list, type Params, type ToolDef } from "./helpers";

// Interview Prep Coach and Q&A Drill.
//
// A practice turn is split in two so the participant is never left waiting:
//   practiceQuestion  asks the next question (small and fast)
//   practiceFeedback  coaches the answer just given (marks on their own words)
// The screen runs both at once after each answer. practiceSummary closes the
// session. prepInterview writes the briefing sheet.

// ── What the screens send, turned into plain descriptions ───────────────────

/** Interview formats: how long an answer should run, and what the format is like. */
const FORMATS: Record<string, { label: string; seconds: number; brief: string }> = {
  "radio-live": {
    label: "live radio",
    seconds: 30,
    brief: "Live radio. Nothing can be edited afterwards and the listener cannot see anything, so answers are about 30 seconds and built on pictures.",
  },
  "radio-recorded": {
    label: "pre-recorded radio",
    seconds: 20,
    brief: "Pre-recorded radio. The reporter will cut one or two clips of 15 to 20 seconds from the whole conversation, so every answer has to stand alone as a clip.",
  },
  tv: {
    label: "TV",
    seconds: 30,
    brief: "A TV interview. About 30 seconds an answer, delivered to the interviewer rather than the lens, and how they look counts as much as what they say.",
  },
  print: {
    label: "print",
    seconds: 45,
    brief: "A print or online interview. It can run 30 minutes and produce three sentences of copy, so short quotable lines matter and nothing is off the record.",
  },
  podcast: {
    label: "podcast",
    seconds: 60,
    brief: "A podcast. Longer and conversational, with room for a story, but an answer over a minute loses the listener.",
  },
  panel: {
    label: "panel",
    seconds: 45,
    brief: "A panel discussion. They share the time with other speakers, so they must make the point quickly and may have to respond to what someone else said.",
  },
};

const INTERVIEWERS: Record<string, string> = {
  friendly: "Friendly: curious, warm and on their side, giving them room to talk. Open questions.",
  rushed: "Rushed: short of time, has skimmed the press release at best, asks brisk and sometimes blunt questions and wants the short version.",
  hostile:
    "Hostile: sceptical and pressing. Loaded premises, critics' views put to them, questions about things they would rather not discuss. This is blocking and bridging practice, so stay firm but professional, never abusive.",
};

const ROOMS: Record<string, string> = {
  peers: "peers in their own field, who know the subject and will test the method and the detail",
  funders: "funders, who care about impact, value for money, risk and what happens after the grant ends",
  public: "members of the public with no specialist knowledge, who care about what it means for them and their families",
  board: "a board or senior leadership team, who are busy and care about cost, risk, reputation and what they are being asked to decide",
  students: "students, who are curious, sometimes blunt, and interested in how you got here and what it is really like",
};

/** The kinds of question the screen can ask for. */
const QUESTION_TYPES: Record<string, string> = {
  // Interview
  opening: "The opening question: open and easy, inviting them to say what this is about and why it matters. They have not said anything yet, so do not refer to anything they have told you.",
  "follow-up": "A follow-up: pick up something specific they said in their last answer (a word, a claim, a gap) and ask about that.",
  challenge:
    "A hard question: press on the weakest point of what they have said so far, or put a critic's view to them. They should need to block and bridge.",
  "off-topic":
    "An off-topic question: something outside what they came to talk about (a related controversy, another organisation's decision, a personal opinion on policy). They should need to bridge back.",
  // Q&A
  sceptical: "Sceptical: doubts that it works, that it matters or that it is new, and says why.",
  "too-detailed": "Too detailed: a narrow question about one technical or procedural detail of the method, of interest to the questioner and almost nobody else in the room.",
  "what-for-me": 'A "what does this mean for me" question: asked from the questioner\'s own situation, wanting to know how it changes things for them.',
  hostile: "Hostile: annoyed or accusing, with a loaded premise. Firm but never abusive.",
  // "off-topic" is shared with the interview list above.
};

interface Exchange {
  q: string;
  a: string;
}

const exchanges = (v: unknown): Exchange[] =>
  Array.isArray(v) ? (v as Params[]).map((h) => ({ q: str(h?.q, 600), a: str(h?.a, 2500) })).filter((h) => h.q) : [];

const transcript = (history: Exchange[]) =>
  history.map((h, i) => `Q${i + 1}: ${h.q}${h.a ? `\nA${i + 1}: ${h.a}` : ""}`).join("\n\n");

const messageBlock = (msgs: string[]) =>
  msgs.length ? `Their key messages:\n${msgs.map((m, i) => `${i + 1}. ${m}`).join("\n")}` : "They have not given key messages.";

const formatOf = (p: Params) => FORMATS[str(p.format, 40)] || null;
const count = (v: unknown, fallback: number, min: number, max: number) => Math.min(Math.max(Math.round(Number(v)) || fallback, min), max);

/** Who is asking, and in what setting. */
function setting(p: Params): string {
  if (p.mode === "qa") {
    const room = ROOMS[str(p.audience, 40)] || "a general audience";
    return `Setting: the questions at the end of their talk. In the room: ${room}.`;
  }
  const f = formatOf(p);
  const length = str(p.length, 80);
  const who = INTERVIEWERS[str(p.interviewer, 40)] || INTERVIEWERS.friendly;
  return `Setting: a media interview. ${f ? f.brief : `Format: ${str(p.format, 300) || "a general media interview"}.`}${length ? ` Length of the interview: ${length}.` : ""}
The interviewer is ${who}`;
}

const TECHNIQUES = `- "clarify": asked what the questioner meant before answering ("In what way?", "How do you mean?").
- "pause": took a moment, repeated the question back or bought time ("So you're asking me if...", "I'm glad you brought that up.") before answering.
- "bridge": acknowledged the question, then moved to familiar ground or a key message ("What I do think matters here is...").
- "admit": said plainly what they do not know and offered to find out, without bluffing.
- "three-part": gave a three-part answer (Past, Present, Future, or Micro, Macro, Global).`;

export const PRACTICE_JOBS: Record<string, ToolDef> = {
  // ── The briefing sheet ────────────────────────────────────────────────────
  prepInterview: {
    tier: "deep",
    effort: "low",
    build: (p) => {
      const msgs = list(p.keyMessages).slice(0, 3);
      const f = formatOf(p);
      const seconds = f?.seconds || 30;
      const words = Math.round((seconds * 150) / 60 / 5) * 5;
      const hostile = str(p.interviewer, 40) === "hostile";
      return `Prepare this person for a media interview. What you write becomes a one-page briefing sheet they will read before the interview and keep as a cue card.

Topic, in their words:
"""${str(p.topic, 3000)}"""

${setting({ ...p, mode: "interview" })}

${msgs.length ? `${messageBlock(msgs)}\nReturn "messages" as an empty list: theirs go on the sheet as written.` : `They have not given key messages. Infer three from the topic (the problem, what is different about their approach, how things look if it works) and return them in "messages", each one plain sentence of at most 18 words that uses only facts from the topic.`}

Write:
1. "likelyQuestions": the ${hostile ? 4 : 5} questions this interviewer is most likely to ask in this format, in the order they would come, each worded as that interviewer would say it. For each, a suggested answer of at most ${words} words (an answer in this format runs about ${seconds} seconds). Each answer makes one point, uses a picture or a human moment, and finishes on a key message. Use only facts from the topic and put [square brackets] around anything they must supply themselves. They will edit these into their own words, so write the way a person talks.
2. "blockingBridging": the ${hostile ? 4 : 3} difficult, off-topic or hostile questions most likely for this topic${hostile ? " (this interviewer will ask them)" : ""}. For each: "scenario" is the question as it would be asked, "block" is one short sentence that deals with it without saying "no comment" and without criticising anyone, and "bridge" is one sentence that moves to a key message. Use Jonathan's own blocking and bridging lines where they fit.
3. "deliveryTips": four tips for this exact format, one sentence each, practical enough to do on the day. Do not give general advice that would apply to any format.

Respond with JSON, keys in this order: {"messages": [], "likelyQuestions": [{"question": "...", "suggestedAnswer": "..."}], "blockingBridging": [{"scenario": "...", "block": "...", "bridge": "..."}], "deliveryTips": ["...", "...", "...", "..."]}`;
    },
  },

  // ── The next question ─────────────────────────────────────────────────────
  practiceQuestion: {
    tier: "standard",
    build: (p) => {
      const qa = p.mode === "qa";
      const history = exchanges(p.history);
      const total = count(p.maxQuestions, 5, 1, 10);
      const type = str(p.questionType, 40);
      const kind = QUESTION_TYPES[type] || (qa ? QUESTION_TYPES.sceptical : QUESTION_TYPES["follow-up"]);
      const retry = str(p.avoid, 600);
      return `This is a practice session and you are playing a part. ${
        qa ? "You are one person in the audience, asking a question at the end of their talk." : "You are the interviewer."
      } Ask ONE question, exactly as it would be said out loud.

${setting(p)}

What they are talking about, in their words:
"""${str(p.topic, 2500)}"""
${messageBlock(list(p.keyMessages).slice(0, 3))}

The session so far:
${transcript(history) || "(nothing yet: this is the first question)"}

This is question ${history.length + 1} of ${total}. The kind of question to ask now:
${kind}

Rules:
- ${history.length ? "Listen to what they actually said. Where this kind of question allows it, pick up their own words or a specific claim from their last answer, so it is clearly a reply to them and not a question from a list." : "Start from the topic as they described it."}
- Ask it the way this ${qa ? "person in this room" : "interviewer"} would: their concerns, their vocabulary, their level of knowledge.
- Ask about ONE thing: one question, one question mark, at most 30 words in all. A lead-in of a few words is fine if a real ${qa ? "audience member" : "interviewer"} would use one. If you are about to write ", and" followed by a second thing to answer, stop at the first.
- Do not invent facts, figures, studies, news stories, events, organisations or named critics to put to them. "Some people would say..." is fine; a made-up statistic or a made-up incident is not. An off-topic question asks their view on a general issue near the topic, without citing an invented event.
- No hints, no coaching, no stage directions, and do not mention that this is practice.
- Do not repeat a question already asked, and do not open with the same words as an earlier question (not every question starts "You said...").${retry ? `\n- They asked for a different question from this one, so ask about something else: "${retry}"` : ""}

Respond with JSON: {"question": "..."}`;
    },
  },

  // ── Coaching on the answer just given ─────────────────────────────────────
  practiceFeedback: {
    tier: "standard",
    build: (p) => {
      const qa = p.mode === "qa";
      const msgs = list(p.keyMessages).slice(0, 3);
      const earlier = exchanges(p.history).slice(-3);
      const answer = str(p.answer, 3000);
      const words = answer.split(/\s+/).filter(Boolean).length;
      const limit = count(p.limitSeconds, qa ? 45 : formatOf(p)?.seconds || 30, 10, 180);
      const target = Math.round((limit * 150) / 60);
      const spoken = Number(p.spokenSeconds) > 0 ? Math.round(Number(p.spokenSeconds)) : 0;
      const type = str(p.questionType, 40);
      const habit = str(p.lastHabit, 400);
      const length = spoken
        ? `They spoke it aloud and it took ${spoken} seconds (${words} words). The limit for this setting is ${limit} seconds, so it ${spoken > limit ? `ran over by ${spoken - limit} seconds` : "was inside the limit"}.`
        : `They typed it: ${words} words. An answer of ${limit} seconds is about ${target} words, so it is ${words > target * 1.1 ? "too long for this setting" : "a workable length"}.`;
      return `This is a practice session. Coach the answer below the way Jonathan would in a training room: warm, specific, positive first and then one thing to improve.

${setting(p)}

What they are talking about, in their words:
"""${str(p.topic, 2500)}"""
${messageBlock(msgs)}
${earlier.length ? `\nEarlier in this session (for context only, do not coach these):\n${transcript(earlier)}\n` : ""}
THE QUESTION THEY WERE ASKED${type && QUESTION_TYPES[type] ? ` (kind: ${type})` : ""}:
"${str(p.question, 600)}"

THEIR ANSWER (${spoken ? "spoken aloud and turned into text by dictation, so ignore punctuation and the odd misheard word" : "typed"}):
"""${answer}"""

${length}${habit ? `\nThe habit they set out to practise after their last session: "${habit}". If this answer shows progress on it, or the old habit again, say so.` : ""}

Do these in order.

1. "marks": mark up THEIR OWN WORDS. Each mark has a "quote" copied from their answer character for character (same spelling, same capitals, same punctuation, nothing added, nothing left out of the middle), a "kind" and a "note" of at most 12 words.
   - "message": the one clause or sentence, at most 25 words, where ${msgs.length ? "one of the key messages listed above arrived, in their words or close to them" : "their main point arrived (they gave no key messages)"}. Never more than one "message" mark: if two arrived, mark the one that came across best. Leave it out if none arrived.
   - "strong": a line that worked for another reason (a picture the audience can see, a firm block, a plain admission, a precise fact). At most two, at most 20 words each.
   - "filler": only the words that carry nothing, and no more than those words ("um", "you know", "basically", "I mean", "great question, the way that I look at it is"). Quote 1 to 6 words.
   - "hedge": only the words that weaken a point they could have stated plainly ("I think maybe", "sort of", "it could possibly", "I suppose", "I'm not an expert but"). Quote 1 to 6 words, not the point being weakened.
   Mark each different phrase once (the screen finds the repeats). At most 8 marks, the ones that matter most. A clean answer may have one mark or none: do not go looking for faults that are not there.

2. "technique": ${
        qa
          ? `name the thinking-on-your-feet technique. The five are:
${TECHNIQUES}
   "used" is the one they relied on most, or "none". "calledFor" is the one this question most called for. "line" is one or two sentences said to them, in one of these forms: "You bridged. It worked because ..." (they used the right one), "You bridged, but this was a moment to clarify first: ..." (they used a different one), or "This was a moment to admit what you don't know: ..." (they used none). Be specific about this question and this answer.`
          : `"used" is "block-bridge" if they declined part of the question and moved to their own ground, "bridge" if they answered briefly and then bridged to a key message (Answer, Bridge, Control), or "none". "calledFor" is "block-bridge" for a question they should not answer as asked, "bridge" for a hard or off-topic one, or "none" for a straightforward question. "line" is one sentence said to them about it ("You blocked and bridged. It worked because ...", "This was a moment to block and bridge: ..."), or an empty string when both are "none".`
      }

3. "worked": what worked, one or two sentences, pointing at their actual words.
4. "change": the ONE change that would help most next time, one or two sentences. If it ran over, that is usually the change: say what to cut.
5. "betterAnswer": a stronger version of their answer, written to be said aloud, at most ${target} words. Keep their facts, their examples and their voice. Do not add any fact, figure, name or anecdote they did not give in their answer or their topic: if the answer needs one, put a placeholder in [square brackets]. ${
        qa ? "Where the question called for a technique, let the stronger version show it (a clarifying question, a plain admission, a bridge)." : "It should make one point and finish on a key message."
      }

6. "message": {"lastSentence": "...", "arrived": true or false, "finishedOn": true or false}, about THEIR answer, not your stronger version. "lastSentence": the final sentence of their answer, copied out. "arrived": ${msgs.length ? "one of the key messages" : "their main point"} came across somewhere in it. "finishedOn": that last sentence states ${msgs.length ? "any one of the key messages (any of them, not only the one you marked)" : "their main point"}, rather than a detail, a caveat, a new thought or a trailing off. It cannot be true when "arrived" is false.

Respond with one complete JSON object, keys in this order, and close it properly:
{"marks": [{"quote": "...", "kind": "message", "note": "..."}], "technique": {"used": "...", "calledFor": "...", "line": "..."}, "worked": "...", "change": "...", "betterAnswer": "...", "message": {"lastSentence": "...", "arrived": true, "finishedOn": false}}`;
    },
  },

  // ── The close of the session ──────────────────────────────────────────────
  practiceSummary: {
    tier: "standard",
    build: (p) => {
      const qa = p.mode === "qa";
      const turns = Array.isArray(p.turns) ? (p.turns as Params[]).slice(0, 10) : [];
      const habit = str(p.lastHabit, 400);
      const session = turns
        .map((t, i) =>
          [
            `Q${i + 1}${str(t.type, 40) ? ` (${str(t.type, 40)})` : ""}: ${str(t.q, 600)}`,
            `A${i + 1}: ${str(t.a, 2500)}`,
            str(t.change, 500) && `Coaching given at the time: ${str(t.change, 500)}`,
            str(t.technique, 40) && `Technique used: ${str(t.technique, 40)}`,
            str(t.length, 120) && `Length: ${str(t.length, 120)}`,
          ]
            .filter(Boolean)
            .join("\n")
        )
        .join("\n\n");
      return `A practice session has just finished. Write the closing summary the way Jonathan would close a training session: warm, specific, and with one thing to work on, not a list.

${setting(p)}

What they were talking about, in their words:
"""${str(p.topic, 2000)}"""
${messageBlock(list(p.keyMessages).slice(0, 3))}

The whole session:
${session || "(no answers)"}
${habit ? `\nThe habit they set out to practise after their last session: "${habit}".` : ""}

Write:
- "strengths": two things they did well across the session, one sentence each, each pointing at something they actually said. Refer to an answer by what the question was about ("when you were asked about cost"), never by its number.
- "habit": the ONE habit to practise before next time, as a single sentence that starts with a verb and is concrete enough to do alone (${
        qa ? "for example a technique they never reached for, or one they lean on too much" : "for example how they finish an answer, or what they do with a hard question"
      }). Choose the pattern that showed up in more than one answer, not a one-off slip. If you give an example of what to say, use only their own words and facts, never a claim they did not make.${habit ? `\n- "progress": one sentence on how they did on the habit from last time.` : ""}

Respond with one complete JSON object, keys in this order, and close it properly: {${habit ? `"progress": "...", ` : ""}"habit": "...", "strengths": ["...", "..."]}`;
    },
  },
};
