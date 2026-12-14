import { str, list, planBlock, type ToolDef } from "./helpers";

export const CONTENT_JOBS: Record<string, ToolDef> = {
  summariseDocument: {
    tier: "quick",
    build: (p) => `Read this description of someone's work and write a 2-3 sentence summary in the second person ("You are..."), noting the domain, the place and the people the work focuses on. End with: "Let us use this as the foundation for building your communication plan."

Respond with JSON: {"summary": "..."}

Document:
${str(p.documents, 8000)}`,
    pick: (r) => r.summary,
  },

  suggestBehaviourChanges: {
    tier: "standard",
    build: (p) => `${planBlock({ documents: p.documents })}Suggest 5 behaviour change goals this person might want from their audience.

RULES:
- Never suggest "raise awareness" or "increase profile". A behaviour change is something a specific person does, decides, funds, adopts or joins.
- Each suggestion is a different type of change, one each: (1) a concrete decision or formal commitment, (2) a practice change, (3) a mindset shift, (4) participation or direct engagement, (5) championing or amplification.
- Be specific to this work: name the actual topic, place, population or domain.
- Start each with an active verb ("Commit to...", "Adopt...", "Shift from... to...", "Sign up to...", "Publicly endorse...").
- One ask per suggestion, 1-2 sentences, concrete enough to put on a slide.

Respond with JSON: {"suggestions": ["...", "...", "...", "...", "..."]}`,
    pick: (r) => r.suggestions,
  },

  suggestAudience: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan)}Help this person think about WHO they need to move to get the change they want. Suggest the most important audience and describe it, using only what their plan says plus general knowledge of that kind of audience. If the plan names no audience, suggest the most likely decision-maker for their Why.

Use Story Studio's five barrier types where they genuinely apply: physical (room, format, Zoom), cultural (work culture or literal culture), language (jargon), perception (who you are relative to them), messenger (someone else might be better placed to say it).

Respond with JSON: {"who": "1-2 sentences naming the key person or group in the room", "think": "what they probably already think or know about this, 1-2 sentences", "care": "what they care about most, in their terms, 1-2 sentences", "barriers": "the 2-3 barriers most likely to get in the way, each named by type with one line on why"}`,
  },

  generateShouldStatements: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan ?? { documents: p.documents, behaviourChange: p.behaviourChange })}Write 5 Should Statements for this person.

A Should Statement is a short injustice claim. It names what is wrong with the world, not what the research does:
- Short enough to say right after your name.
- A moral claim about the world. No technology, methods or products.
- Patterns: "No [person] should [face this]..." or "We should not accept...". Vary the patterns.
- Good: "No child should go to school hungry when solutions already exist."
- Bad: "We should fund solar threshing technology in Zimbabwe." (too specific)
- If their audience is known, write statements that audience would feel.

Respond with JSON: {"statements": ["...", "...", "...", "...", "..."]}`,
    pick: (r) => r.statements,
  },

  generatePIPSuggestions: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan ?? { documents: p.documents, shouldStatement: p.shouldStatement })}Suggest key messages for this person's three PIP slots:
- Problem: the injustice or unresolved gap. Creates tension. Connects to their Should Statement.
- Inspiration: what is unique about their approach, different from everything tried before.
- Payoff: how the world looks if this succeeds. Outcomes for people, not academic contributions. Point towards the change they want.

3 options per slot, each 1-2 sentences, written for their audience. Use only facts from their plan; bracket placeholders for anything missing.

Respond with JSON: {"problem": ["...", "...", "..."], "inspiration": ["...", "...", "..."], "payoff": ["...", "...", "..."]}`,
  },

  generateStoryAdvice: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan)}This person wants to use the story below to support Message ${Number(p.messageIndex ?? 0) + 1}. Coach them on telling it (no longer than 90 seconds): how to open on the human moment, build tension, and connect it back to the message and their Should Statement (use the one in their plan; do not invent a new one). Lead with what already works. Keep it to about 200 words, in 3 short paragraphs separated by blank lines. Do not add details to the story that they did not give.

Story: ${str(p.story)}

Respond with JSON: {"advice": "..."}`,
    pick: (r) => r.advice,
  },

  generateStatisticAdvice: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan)}This person wants to use the statistic below for Message ${Number(p.messageIndex ?? 0) + 1}. Coach them on framing it: anchor it to something their audience can picture, make it relatable, pair it with the human side. Use figures and places from their plan where they exist (for example their country or region); otherwise use a bracketed placeholder. Keep it to about 180 words in 2-3 short paragraphs, and end with one ready-to-say sentence using the number.

Statistic: ${str(p.statistic)}

Respond with JSON: {"advice": "..."}`,
    pick: (r) => r.advice,
  },

  generateSoundbiteOptions: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan, { includeDocuments: false })}Write 3 soundbite options for this key message. A soundbite is under 15 words, memorable, something a person would repeat to a colleague without notes. A provocation or an insight, not a summary. Make the three genuinely different (for example: a contrast, an image, a challenge).

Key message: ${str(p.message)}

Respond with JSON: {"options": ["...", "...", "..."]}`,
    pick: (r) => r.options,
  },

  generateSoundbiteAdvice: {
    tier: "quick",
    build: (p) => `Say why this soundbite works, or what would make it work better, in two short paragraphs (under 150 words in total). Check: under 15 words, one idea, something to feel as well as know, no jargon an outsider would trip on. If it can be sharper, give one improved version.

Soundbite: "${str(p.soundbite, 300)}"

Respond with JSON: {"advice": "..."}`,
    pick: (r) => r.advice,
  },

  suggestWatchouts: {
    tier: "standard",
    build: (p) => `${planBlock(p.plan)}List the WATCHOUTS for this plan: the things most likely to trip this person up with this audience. Start from Jonathan's question: what is the one question they least want to be asked, and who is most likely to derail the room? Think about hard questions or objections, sensitivities (patients, families, colleagues, politics, commercial claims), jargon, claims they cannot yet back up, and barriers in the room. Only include ones that genuinely apply to this plan.

Give 4-6 watchouts. Each one: the watchout in a short sentence, and how to handle it in 1-2 sentences (a line they could say, or something to prepare).

Respond with JSON: {"watchouts": [{"watchout": "...", "handle": "..."}]}`,
    pick: (r) => r.watchouts,
  },

  reviewPlan: {
    tier: "deep",
    effort: "low",
    build: (p) => `${planBlock(p.plan)}Review this whole communication plan the way Jonathan would at the end of a Story Studio session. Parts that are still empty are simply not written yet: do not list them as faults, review what is there. Check:
- Does every message move the audience towards the Why (the behaviour change)?
- Is it written for the Who, in their terms, without jargon?
- Is the Should Statement a broad injustice claim, not a description of the research?
- Do Problem, Inspiration and Payoff each do their own job, and does the Payoff describe the changed world rather than results?
- Is each story specific and human, each statistic framed and anchored, each soundbite under 15 words and repeatable?
- Are the watchouts covered?

Lead with what works (positive, then developmental). Then give the 3-5 changes that would make the biggest difference, most important first. Each change is pinned to ONE part of the plan, named in "part" with exactly one of these keys: why, who, should, message1, message2, message3, story1, story2, story3, statistic1, statistic2, statistic3, soundbite1, soundbite2, soundbite3, watchout.

For each change give the issue in one or two sentences, and in "rewrite" the full replacement text for that part, ready to drop in, keeping their facts and voice. Do not invent facts; use [brackets] for anything they need to supply. If the fix needs something only they know (a real story, a number), leave "rewrite" as an empty string and say what to find in "issue". Never give a "rewrite" for who or watchout: leave it empty for those.

Respond with JSON: {"overall": "2-3 sentences", "strengths": ["...", "..."], "fixes": [{"part": "soundbite2", "issue": "...", "rewrite": "..."}], "nextStep": "one sentence on what to do before they present"}`,
  },

  // "Draft the whole plan for me": a first version of every part, for the
  // participant to improve in their own words.
  draftPlan: {
    tier: "standard",
    build: (p) => `Draft a first version of this person's whole Content Tool plan from their own description of their work. It is a starting point that they will rewrite in their own words, part by part, so make every part specific to their work and easy to improve.

Their project, in their words:
"""${str(p.documents, 8000)}"""
${list(p.keptLines).length ? `\nLines they already like and want to use (work them in where they fit, unchanged):\n- ${list(p.keptLines).join("\n- ")}\n` : ""}${str(p.shouldStatement, 400) ? `\nThey already have their Should Statement. Use it exactly: "${str(p.shouldStatement, 400)}"\n` : ""}
The parts:
- behaviourChange (the Why): the one thing a specific person should do, decide, fund, adopt or join after hearing them. Never "raise awareness". Start with an active verb. One or two sentences.
- audience (the Who): who is the most important person or group in the room, what they already think or know, what they care about in their own terms, and the two or three barriers most likely to get in the way (from physical, cultural, language, perception, messenger).
- shouldStatement: one short injustice claim about the world, no technology or methods, short enough to say right after their name.
- messages: exactly three, in PIP order. Problem (the injustice or gap), Inspiration (what is different about their approach), Payoff (how the world looks if it works, for people, not academic outcomes). One or two sentences each.
- For each message:
  - story: you cannot know their stories and must never invent one. Write a prompt in square brackets telling them which real moment or person to describe, e.g. "[The patient or colleague who first made this problem real for you: who they were, what happened, what you saw]". If their description already contains a real anecdote that fits, use it as they told it.
  - statistic: use a figure from their description if there is one that fits, framed so the audience can picture it. Otherwise a square-bracket placeholder saying exactly which number to find.
  - soundbite: under 15 words, something a person would repeat to a colleague.
- watchouts: the three things most likely to trip them up with this audience, each as "the watchout: how to handle it" in one or two sentences.

Use only facts from their description. Anything else they must supply goes in [square brackets].

Respond with JSON, keys in this order: {"behaviourChange": "...", "audience": {"who": "...", "think": "...", "care": "...", "barriers": "..."}, "shouldStatement": "...", "messages": [{"text": "...", "story": "...", "statistic": "...", "soundbite": "..."}, {...}, {...}], "watchouts": ["...", "...", "..."]}`,
  },
};
