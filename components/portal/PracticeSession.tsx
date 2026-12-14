"use client";

// The practice engine behind the Interview Prep Coach studio and the Q&A Drill
// hot seat: one question on screen, an answer out loud (or typed) against the
// ring, marked-up coaching on the participant's own words, another go at the
// same question, and a closing summary that is kept in the Story Bank.
//
// After each answer two jobs run side by side: a quick one fetches the next
// question and a slower one writes the coaching, so nobody waits for the
// coaching before they can move on.
//
// The whole session lives in the calling tool's draft (`state`), so a refresh
// or a closed laptop loses nothing. On return, anything that was still on its
// way is asked for again.

import { useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, BookmarkCheck, Check, Loader2, RotateCcw } from "lucide-react";
import { AIRequestError, callAI, saveWork, streamAI, toAIError, type AIStage } from "@/lib/aiClient";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { CoachStatus, NextStep, Panel, PrimaryButton, QuietButton, SectionTitle, Slant } from "@/components/tool/kit";
import { cn } from "@/lib/utils";
import { AnswerBox, type Captured } from "@/components/tool/practice/AnswerBox";
import { MarkLegend, MarkNotes, MarkedTranscript } from "@/components/tool/practice/marks";
import {
  INTERVIEW_REMINDERS,
  QUESTION_LABELS,
  TECHNIQUES,
  TECHNIQUE_NAMES,
  sessionStats,
  summaryText,
  type Attempt,
  type Feedback,
  type Mode,
  type Previous,
  type Reminder,
  type SessionState,
  type SessionSummary,
  type Stats,
  type Turn,
} from "@/components/tool/practice/shared";

export interface PracticeConfig {
  mode: Mode;
  topic: string;
  keyMessages: string[];
  /** Seconds allowed for one answer. */
  limitSeconds: number;
  /** How the setting is named under the ring, e.g. "live radio" or "a question from the floor". */
  setting: string;
  /** One line describing the set-up, shown at the top and saved with the session. */
  describe: string;
  /** Interview only: the format id, the length as said to the coach, and the interviewer's style. */
  format?: string;
  length?: string;
  interviewer?: string;
  /** Q&A only: who is in the room. */
  audience?: string;
}

export interface PracticeSessionProps {
  config: PracticeConfig;
  state: SessionState;
  /** Changes the session held in the tool's draft. */
  onState: (change: (s: SessionState) => SessionState) => void;
  /** Leave the session and go back to the set-up. */
  onExit: () => void;
  /** Start a fresh session with the same set-up, comparing against the one just finished. */
  onAgain: (previous: Previous) => void;
  /** Shown in the top bar, e.g. the draft status. */
  aside?: ReactNode;
}

const exchange = (turns: Turn[]) => turns.map(({ q, a }) => ({ q, a }));

const cleanSummary = (r: Partial<SessionSummary> | null | undefined): SessionSummary => ({
  strengths: Array.isArray(r?.strengths) ? r.strengths.filter((s): s is string => typeof s === "string" && !!s.trim()) : [],
  habit: typeof r?.habit === "string" ? r.habit : "",
  progress: typeof r?.progress === "string" && r.progress.trim() ? r.progress : undefined,
});

export function PracticeSession({ config, state, onState, onExit, onAgain, aside }: PracticeSessionProps) {
  const { mode } = config;
  const qa = mode === "qa";
  const total = state.plan.length;
  const sessionId = state.id;

  // What is on its way right now. None of this needs to survive a refresh:
  // whatever was unfinished is asked for again when the session reopens.
  const [asking, setAsking] = useState<{ error: AIRequestError | null; retry: () => void } | null>(null);
  const [live, setLive] = useState<{ index: number; data: Feedback | null; stage: AIStage | null; error: AIRequestError | null } | null>(null);
  const [summing, setSumming] = useState<{ error: AIRequestError | null } | null>(null);
  const [saving, setSaving] = useState<"idle" | "saving" | "error">("idle");
  const [saveProblem, setSaveProblem] = useState("");

  const stateRef = useRef(state);
  stateRef.current = state;
  const configRef = useRef(config);
  configRef.current = config;
  const askTicket = useRef(0);
  const coachTicket = useRef(0);
  const resumed = useRef(false);
  const summaryAsked = useRef(false);
  const saveAsked = useRef(false);

  /** Changes this session only, never one that has since replaced it. */
  const patch = (change: (s: SessionState) => SessionState) => onState((s) => (s.id === sessionId ? change(s) : s));

  const jobParams = () => {
    const c = configRef.current;
    return {
      mode: c.mode,
      topic: c.topic,
      keyMessages: c.keyMessages,
      format: c.format,
      length: c.length,
      interviewer: c.interviewer,
      audience: c.audience,
      limitSeconds: c.limitSeconds,
      lastHabit: stateRef.current.previous?.habit || undefined,
    };
  };

  // ── The two jobs ──────────────────────────────────────────────────────────

  const ask = async (index: number, history: { q: string; a: string }[], into: "question" | "upNext", avoid?: string) => {
    const ticket = ++askTicket.current;
    setAsking({ error: null, retry: () => {} });
    try {
      const r = await callAI<{ question?: string }>("practiceQuestion", {
        ...jobParams(),
        history,
        questionType: stateRef.current.plan[index],
        maxQuestions: stateRef.current.plan.length,
        avoid,
      });
      const question = typeof r?.question === "string" ? r.question.trim() : "";
      if (!question) throw new AIRequestError("The coach did not send a question. Please try again.", 502);
      // A newer request has replaced this one (they had another go, or asked for a different question).
      if (ticket !== askTicket.current) return;
      patch((s) => (into === "question" ? { ...s, question } : { ...s, upNext: question }));
      setAsking(null);
    } catch (err) {
      if (ticket === askTicket.current) setAsking({ error: toAIError(err), retry: () => ask(index, history, into, avoid) });
    }
  };

  const coach = async (index: number, turn: Turn, earlier: Turn[]) => {
    const ticket = ++coachTicket.current;
    const mine = () => ticket === coachTicket.current;
    setLive({ index, data: null, stage: "sending", error: null });
    try {
      const feedback = await streamAI<Feedback>(
        "practiceFeedback",
        {
          ...jobParams(),
          history: exchange(earlier),
          question: turn.q,
          questionType: turn.type,
          answer: turn.a,
          spokenSeconds: turn.spokenSeconds || 0,
        },
        {
          onStage: (stage) => mine() && setLive((l) => (l ? { ...l, stage } : l)),
          onPartial: (data) => mine() && setLive((l) => (l ? { ...l, data } : l)),
        }
      );
      // Kept against the answer it was written for, even if they have moved on.
      patch((s) => ({ ...s, turns: s.turns.map((t, i) => (i === index && t.a === turn.a ? { ...t, feedback } : t)) }));
      if (mine()) setLive(null);
    } catch (err) {
      if (mine()) setLive({ index, data: null, stage: null, error: toAIError(err) });
    }
  };

  const summarise = async () => {
    setSumming({ error: null });
    const s = stateRef.current;
    const c = configRef.current;
    try {
      const r = await callAI<Partial<SessionSummary>>("practiceSummary", {
        ...jobParams(),
        turns: s.turns.map((t) => ({
          q: t.q,
          a: t.a,
          type: t.type,
          change: t.feedback?.change || "",
          technique: t.feedback?.technique?.used || "",
          length:
            t.spokenSeconds != null
              ? `${t.spokenSeconds} seconds spoken, limit ${c.limitSeconds}`
              : `${t.words} words typed${t.overAt != null ? ", too long for the setting" : ""}`,
        })),
      });
      const summary = cleanSummary(r);
      if (!summary.habit && !summary.strengths.length) throw new AIRequestError("The coach sent back an empty summary. Please try again.", 502);
      patch((x) => ({ ...x, summary }));
      setSumming(null);
    } catch (err) {
      setSumming({ error: toAIError(err) });
    }
  };

  /** What goes in the Story Bank. The first five keys are the shape the Story Bank already reads. */
  const savedData = (s: SessionState) => {
    const c = configRef.current;
    return {
      mode: c.mode,
      topic: c.topic,
      history: exchange(s.turns),
      feedback: s.turns.map((t) => (t.feedback ? { worked: t.feedback.worked || "", change: t.feedback.change || "", betterAnswer: t.feedback.betterAnswer || "", technique: t.feedback.technique, marks: t.feedback.marks, message: t.feedback.message } : null)),
      summary: summaryText(s.summary),
      // Used by the next session: the habit to start from and the numbers to compare with.
      habit: s.summary?.habit || "",
      strengths: s.summary?.strengths || [],
      stats: sessionStats(s.turns),
      setup: c.describe,
      keyMessages: c.keyMessages,
      questionTypes: s.turns.map((t) => t.type),
      lengths: s.turns.map((t) => ({ words: t.words, spokenSeconds: t.spokenSeconds, overAt: t.overAt })),
    };
  };

  const save = async () => {
    const s = stateRef.current;
    const c = configRef.current;
    setSaving("saving");
    setSaveProblem("");
    try {
      const row = await saveWork({
        id: s.savedId,
        tool: "practice",
        title: `${c.mode === "qa" ? "Q&A drill" : "Interview practice"}: ${c.topic.trim().slice(0, 50)}`,
        data: savedData(s),
      });
      // Only now, with the server's confirmation, does the screen say it is saved.
      patch((x) => ({ ...x, savedId: row.id }));
      setSaving("idle");
    } catch (err) {
      setSaving("error");
      setSaveProblem(toAIError(err).message);
    }
  };

  // ── Picking up where the session was ──────────────────────────────────────

  useEffect(() => {
    if (resumed.current) return;
    resumed.current = true;
    const s = stateRef.current;
    if (s.view === "answer" && !s.question && !s.retrying) {
      ask(s.turns.length, exchange(s.turns), "question");
    } else if (s.view === "feedback" && s.turns.length) {
      const i = s.turns.length - 1;
      if (!s.turns[i].feedback) coach(i, s.turns[i], s.turns.slice(0, i));
      if (i + 1 < s.plan.length && !s.upNext) ask(i + 1, exchange(s.turns), "upNext");
    }
    // Runs once when the session opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // The closing summary, then the save, each asked for once.
  useEffect(() => {
    if (state.view !== "summary") return;
    if (!state.summary) {
      if (!summaryAsked.current) {
        summaryAsked.current = true;
        summarise();
      }
    } else if (!state.savedId && !saveAsked.current) {
      saveAsked.current = true;
      save();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state.view, state.summary, state.savedId]);

  // ── What the participant does ─────────────────────────────────────────────

  const submit = (captured: Captured) => {
    const s = stateRef.current;
    const attempt: Attempt = { ...captured, feedback: null };
    let turns: Turn[];
    let index: number;
    if (s.retrying && s.turns.length) {
      index = s.turns.length - 1;
      const old = s.turns[index];
      const { earlier, q, type, ...last } = old;
      turns = [...s.turns.slice(0, index), { q, type, ...attempt, earlier: [...(earlier || []), last] }];
    } else {
      if (!s.question) return;
      index = s.turns.length;
      turns = [...s.turns, { q: s.question, type: s.plan[index] || "", ...attempt }];
    }
    patch((x) => ({ ...x, turns, question: null, upNext: null, retrying: false, view: "feedback" }));
    coach(index, turns[index], turns.slice(0, index));
    if (index + 1 < s.plan.length) ask(index + 1, exchange(turns), "upNext");
    else setAsking(null);
    window.scrollTo({ top: 0 });
  };

  const tryAgain = () => {
    patch((s) => ({ ...s, view: "answer", retrying: true }));
    window.scrollTo({ top: 0 });
  };

  const next = () => {
    patch((s) => (s.upNext ? { ...s, question: s.upNext, upNext: null, view: "answer", retrying: false } : s));
    window.scrollTo({ top: 0 });
  };

  const finish = () => {
    patch((s) => ({ ...s, view: "summary", retrying: false }));
    window.scrollTo({ top: 0 });
  };

  const another = () => {
    const s = stateRef.current;
    if (!s.question) return;
    const avoid = s.question;
    patch((x) => ({ ...x, question: null }));
    ask(s.turns.length, exchange(s.turns), "question", avoid);
  };

  const exit = () => {
    const s = stateRef.current;
    if (s.view !== "summary" && s.turns.length > 0 && !window.confirm('Stop without a summary? The answers in this session will be cleared. Choose "Finish here" instead to keep them.')) return;
    onExit();
  };

  // ── The screen ────────────────────────────────────────────────────────────

  const answered = state.turns.length;
  const lastIndex = answered - 1;
  const lastTurn = lastIndex >= 0 ? state.turns[lastIndex] : null;
  const isLast = answered >= total;
  const position = state.view === "summary" ? total : state.view === "feedback" || state.retrying ? answered : Math.min(answered + 1, total);
  const reminders = qa ? TECHNIQUES : INTERVIEW_REMINDERS;
  const currentQuestion = state.retrying && lastTurn ? lastTurn.q : state.question;

  return (
    <div>
      <div className="bg-ep3-light border-b border-navy/10">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-x-4 gap-y-2 flex-wrap">
          <button type="button" onClick={exit} className="inline-flex items-center gap-1.5 min-h-10 text-sm font-medium text-navy hover:underline underline-offset-2">
            <ArrowLeft className="w-4 h-4" /> {state.view === "summary" ? "Back to the set-up" : "Stop and change the set-up"}
          </button>
          <div className="flex items-center gap-3 flex-wrap">
            {aside}
            {state.view !== "summary" && (
              <div className="flex items-center gap-2" role="img" aria-label={`Question ${position} of ${total}`}>
                <span className="flex gap-1" aria-hidden>
                  {state.plan.map((_, i) => (
                    <span key={i} className={cn("ss-skew block w-3 h-5 border border-navy", i < position ? "bg-navy" : "bg-white")} />
                  ))}
                </span>
                <span className="text-sm font-semibold text-navy" aria-hidden>
                  Question {position} of {total}
                </span>
              </div>
            )}
            {state.view !== "summary" && answered > 0 && !isLast && <QuietButton onClick={finish}>Finish here</QuietButton>}
          </div>
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
        <p className="text-sm text-muted-ink mb-4">{config.describe}</p>

        {/* ── Answering ─────────────────────────────────────────────────── */}
        {state.view === "answer" && (
          <div className="grid gap-6 lg:gap-10 lg:grid-cols-[minmax(0,1fr)_280px] items-start">
            <div className="space-y-5 min-w-0">
              {currentQuestion ? (
                <>
                  {state.retrying && <p className="text-sm font-semibold text-navy">Another go at the same question. Use the one change.</p>}
                  <p className="font-head font-extrabold text-navy text-2xl sm:text-4xl leading-snug sm:leading-tight" aria-live="polite">
                    {currentQuestion}
                  </p>
                  <AnswerBox key={`${answered}-${state.retrying ? "again" : "first"}-${currentQuestion.length}`} limitSeconds={config.limitSeconds} setting={config.setting} onSubmit={submit} />
                  {!state.retrying && (
                    <button type="button" onClick={another} className="min-h-10 text-sm font-medium text-navy underline underline-offset-2">
                      Ask me a different question
                    </button>
                  )}
                  {state.retrying && lastTurn?.feedback?.change && (
                    <div className="rounded-md bg-ep3-light px-4 py-3">
                      <p className="text-sm font-semibold text-navy">The one change</p>
                      <p className="text-base text-navy mt-1 leading-relaxed">{lastTurn.feedback.change}</p>
                    </div>
                  )}
                </>
              ) : asking?.error ? (
                <AIErrorNotice error={asking.error} onRetry={asking.retry} />
              ) : (
                <div className="py-10">
                  <CoachStatus
                    stage="thinking"
                    lines={{ thinking: qa ? "A hand is going up in the audience" : answered ? "The interviewer is choosing the next question" : "The interviewer is getting ready" }}
                  />
                </div>
              )}
            </div>
            <aside className="space-y-4 lg:sticky lg:top-20">
              <Reminders items={reminders} title={qa ? "Five techniques, within reach" : "Within reach"} note={qa ? "Tap one for a reminder. They are prompts, not answers." : "Tap one for a reminder."} />
              <Messages list={config.keyMessages} />
            </aside>
          </div>
        )}

        {/* ── Coaching on the answer just given ─────────────────────────── */}
        {state.view === "feedback" && lastTurn && (
          <div className="max-w-3xl space-y-5">
            {QUESTION_LABELS[lastTurn.type] && (qa || lastTurn.type === "challenge" || lastTurn.type === "off-topic") && (
              <p className="inline-flex items-center gap-3 text-base font-semibold text-navy">
                <Slant className="bg-ep3 w-3 h-6 shrink-0" />
                That was {QUESTION_LABELS[lastTurn.type]}.
              </p>
            )}
            <p className="font-head font-extrabold text-navy text-xl sm:text-2xl leading-snug">{lastTurn.q}</p>

            <TurnCoaching
              turn={lastTurn}
              feedback={lastTurn.feedback || (live?.index === lastIndex ? live.data : null)}
              writing={!lastTurn.feedback && live?.index === lastIndex && live.stage !== null}
              stage={!lastTurn.feedback && live?.index === lastIndex ? live.stage : null}
              config={config}
            />
            {!lastTurn.feedback && live?.index === lastIndex && live.error && <AIErrorNotice error={live.error} onRetry={() => coach(lastIndex, lastTurn, state.turns.slice(0, lastIndex))} />}

            {lastTurn.earlier && lastTurn.earlier.length > 0 && (
              <details className="rounded-md border border-navy/15 bg-white px-4 py-3">
                <summary className="text-sm font-semibold text-navy cursor-pointer min-h-10 flex items-center">
                  Your earlier {lastTurn.earlier.length === 1 ? "go" : `${lastTurn.earlier.length} goes`} at this question
                </summary>
                <div className="space-y-4 mt-2">
                  {lastTurn.earlier.map((e, i) => (
                    <MarkedTranscript key={i} answer={e.a} marks={e.feedback?.marks} overAt={e.overAt} limitSeconds={config.limitSeconds} estimated={e.spokenSeconds == null} className="text-base" />
                  ))}
                </div>
              </details>
            )}

            <div className="flex items-center gap-2 flex-wrap pt-2">
              <QuietButton onClick={tryAgain}>
                <RotateCcw className="w-4 h-4" /> Try that one again
              </QuietButton>
              {isLast ? (
                <PrimaryButton onClick={finish} disabled={!lastTurn.feedback && live?.index === lastIndex && live.stage !== null}>
                  See how it went <ArrowRight className="w-4 h-4" />
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={next} busy={!state.upNext && !asking?.error} disabled={!state.upNext}>
                  {state.upNext ? "Next question" : "The next question is on its way"} {state.upNext && <ArrowRight className="w-4 h-4" />}
                </PrimaryButton>
              )}
            </div>
            <p className="text-sm text-muted-ink">Repetition is where the improvement happens: a second go at the same question is worth more than a new one.</p>
            {!isLast && !state.upNext && asking?.error && <AIErrorNotice error={asking.error} onRetry={asking.retry} />}
          </div>
        )}

        {/* ── The close ─────────────────────────────────────────────────── */}
        {state.view === "summary" && (
          <SessionClose
            config={config}
            state={state}
            summing={summing}
            onRetrySummary={summarise}
            saving={saving}
            saveProblem={saveProblem}
            onSave={save}
            onAgain={() => onAgain({ stats: sessionStats(state.turns), habit: state.summary?.habit || "", date: new Date().toISOString() })}
            onExit={onExit}
          />
        )}
      </div>
    </div>
  );
}

// ── Reminder cards ──────────────────────────────────────────────────────────

function Reminders({ items, title, note }: { items: Reminder[]; title: string; note: string }) {
  const [open, setOpen] = useState<string | null>(null);
  const shown = items.find((r) => r.id === open);
  return (
    <section className="rounded-lg border border-navy/15 bg-white p-4">
      <h2 className="text-base text-navy">{title}</h2>
      <p className="text-sm text-muted-ink mt-1">{note}</p>
      <div className="grid grid-cols-2 lg:grid-cols-1 gap-2 mt-3">
        {items.map((r) => (
          <QuietButton key={r.id} active={open === r.id} aria-expanded={open === r.id} onClick={() => setOpen(open === r.id ? null : r.id)} className="justify-start text-left min-h-11 py-2">
            {r.name}
          </QuietButton>
        ))}
      </div>
      <div aria-live="polite">
        {shown && (
          <div className="mt-3 rounded-md bg-ep3-light px-3 py-3 space-y-2">
            <p className="text-base text-navy leading-relaxed">{shown.line}</p>
            {shown.starter && (
              <p className="text-sm text-navy leading-relaxed">
                <span className="font-semibold">Words to start with:</span> “{shown.starter}”
              </p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Messages({ list }: { list: string[] }) {
  const messages = list.filter((m) => m.trim());
  if (!messages.length) return null;
  return (
    <section className="rounded-lg border border-navy/15 bg-white p-4">
      <h2 className="text-base text-navy">Your messages</h2>
      <ul className="mt-2 space-y-2">
        {messages.map((m, i) => (
          <li key={i} className="flex gap-2.5 text-sm text-navy leading-relaxed">
            <span className="ss-skew block w-2 h-4 bg-ep3 border border-navy/40 shrink-0 mt-1" aria-hidden />
            {m}
          </li>
        ))}
      </ul>
    </section>
  );
}

// ── Coaching on one answer ──────────────────────────────────────────────────

interface CoachingProps {
  turn: Attempt;
  /** Finished, or still being written (in which case any field may be missing). */
  feedback: Feedback | null;
  writing?: boolean;
  stage?: AIStage | null;
  config: PracticeConfig;
}

function TurnCoaching({ turn, feedback, writing, stage, config }: CoachingProps) {
  const f = feedback || {};
  const typed = turn.spokenSeconds == null;
  const used = f.technique?.used && f.technique.used !== "none" ? TECHNIQUE_NAMES[f.technique.used] : "";
  const calledFor = f.technique?.calledFor && f.technique.calledFor !== "none" ? TECHNIQUE_NAMES[f.technique.calledFor] : "";
  const done = !!feedback && !writing;
  return (
    <div className="space-y-5">
      <Panel className="space-y-3">
        <div className="flex items-baseline justify-between gap-3 flex-wrap">
          <h2 className="text-base text-navy">Your answer, marked up</h2>
          <span className="text-sm text-muted-ink">
            {typed ? `${turn.words} words, typed` : `${turn.words} words, spoken in ${turn.spokenSeconds} seconds (limit ${config.limitSeconds})`}
          </span>
        </div>
        <MarkedTranscript answer={turn.a} marks={f.marks} overAt={turn.overAt} limitSeconds={config.limitSeconds} estimated={typed} />
        <MarkLegend answer={turn.a} marks={f.marks} over={turn.overAt != null} />
        {done && f.message && f.message.arrived === false && (
          <p className="text-base text-navy border-l-4 border-navy pl-3">
            <span className="font-semibold">No key message arrived</span> in this answer.
          </p>
        )}
        {done && f.message?.arrived && (
          <p className="text-base text-navy border-l-4 border-ep3 pl-3">
            {f.message.finishedOn ? (
              <>
                <span className="font-semibold">You finished on your message.</span> That is the last thing they heard.
              </>
            ) : (
              <>
                Your message arrived, but <span className="font-semibold">you did not finish on it</span>.
              </>
            )}
          </p>
        )}
        <MarkNotes answer={turn.a} marks={f.marks} />
      </Panel>

      {stage && <CoachStatus stage={stage} lines={{ sending: "Your coach is reading your answer", thinking: "Your coach is reading your answer", writing: "Your coach is marking up your answer" }} />}

      {(f.technique?.line || used || calledFor) && (
        <div className="rounded-lg bg-ep3-light p-4 sm:p-5 space-y-2">
          <div className="flex flex-wrap gap-2">
            {used && (
              <span className="inline-flex items-center gap-1.5 rounded-sm bg-navy text-white text-sm font-semibold px-2.5 py-1">
                <Check className="w-4 h-4" aria-hidden /> You used: {used}
              </span>
            )}
            {calledFor && calledFor !== used && <span className="inline-flex items-center rounded-sm border border-navy text-navy bg-white text-sm font-semibold px-2.5 py-1">This question called for: {calledFor}</span>}
            {!used && done && config.mode === "qa" && <span className="inline-flex items-center rounded-sm border border-navy/40 text-navy bg-white text-sm font-medium px-2.5 py-1">No technique used</span>}
          </div>
          {f.technique?.line && <p className="text-lg text-navy leading-relaxed">{f.technique.line}</p>}
        </div>
      )}

      {f.worked && (
        <div>
          <h3 className="text-sm text-navy">What worked</h3>
          <p className="text-lg text-navy leading-relaxed mt-1">{f.worked}</p>
        </div>
      )}
      {f.change && (
        <div>
          <h3 className="text-sm text-navy">One change</h3>
          <p className="text-lg text-navy leading-relaxed mt-1">{f.change}</p>
        </div>
      )}
      {f.betterAnswer && (
        <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
          <h3 className="text-sm text-navy">A stronger version, in your words and with your facts</h3>
          <p className="text-lg text-navy leading-relaxed mt-2 whitespace-pre-wrap">
            “{f.betterAnswer}
            {done ? "”" : <span className="inline-block w-2 h-5 ml-1 align-middle bg-navy/60 animate-pulse" aria-hidden />}
          </p>
          {done && <p className="text-sm text-muted-ink mt-2">Anything in [square brackets] is for you to fill in. Do not learn this by heart: say it your own way on the next go.</p>}
        </div>
      )}
    </div>
  );
}

// ── The closing summary ─────────────────────────────────────────────────────

interface CloseProps {
  config: PracticeConfig;
  state: SessionState;
  summing: { error: AIRequestError | null } | null;
  onRetrySummary: () => void;
  saving: "idle" | "saving" | "error";
  saveProblem: string;
  onSave: () => void;
  onAgain: () => void;
  onExit: () => void;
}

function Tile({ label, value, before }: { label: string; value: string; before?: string }) {
  return (
    <div className="rounded-lg border border-navy/15 bg-white p-4">
      <p className="text-sm font-semibold text-navy">{label}</p>
      <p className="font-head font-extrabold text-navy text-2xl mt-1">{value}</p>
      {before && <p className="text-sm text-muted-ink mt-1">{before}</p>}
    </div>
  );
}

function SessionClose({ config, state, summing, onRetrySummary, saving, saveProblem, onSave, onAgain, onExit }: CloseProps) {
  const qa = config.mode === "qa";
  const stats: Stats = sessionStats(state.turns);
  const before = state.previous?.stats || null;
  const s = state.summary;
  const when = state.previous?.date ? new Date(state.previous.date).toLocaleDateString("en-IE", { day: "numeric", month: "long" }) : "";
  const most = Math.max(1, ...Object.values(stats.techniques));

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl sm:text-3xl text-navy">How it went</h2>
        <p className="text-base text-navy/80 mt-1.5">
          {stats.answers} {stats.answers === 1 ? "answer" : "answers"}
          {before && when ? `, compared with your last session on ${when}.` : before ? ", compared with your last session." : ". Your next session will be compared with this one."}
        </p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <Tile
          label="Average answer"
          value={`${stats.avgWords} words`}
          before={before ? `Last time: ${before.avgWords} words (${stats.avgWords === before.avgWords ? "the same" : stats.avgWords < before.avgWords ? "shorter now" : "longer now"})` : undefined}
        />
        <Tile
          label="Finished on a message"
          value={`${stats.finishedOn} of ${stats.answers}`}
          before={before ? `Last time: ${before.finishedOn} of ${before.answers}` : undefined}
        />
        <Tile label="Ran over the limit" value={`${stats.over} of ${stats.answers}`} before={before ? `Last time: ${before.over} of ${before.answers}` : undefined} />
      </div>

      {qa && (
        <section className="space-y-3">
          <SectionTitle note="Counted from the coaching on each answer.">The techniques you reached for</SectionTitle>
          <ul className="rounded-lg border border-navy/15 bg-white divide-y divide-navy/10">
            {TECHNIQUES.map((t) => {
              const n = stats.techniques[t.id] || 0;
              const then = before?.techniques?.[t.id];
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <span className="w-44 sm:w-56 shrink-0 text-base font-semibold text-navy">{t.name}</span>
                  <span className="flex-1 flex items-center gap-1 min-w-0" aria-hidden>
                    {Array.from({ length: n }, (_, i) => (
                      <span key={i} className="ss-skew block h-5 bg-ep3 border border-navy" style={{ width: `${Math.min(100 / most, 18)}%` }} />
                    ))}
                  </span>
                  <span className="text-base text-navy text-right shrink-0">
                    {n === 0 ? "Not used" : n === 1 ? "Once" : `${n} times`}
                    {typeof then === "number" && <span className="text-muted-ink text-sm"> (last time {then})</span>}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {!s && summing && !summing.error && <CoachStatus stage="writing" lines={{ writing: "Your coach is looking back over the whole session" }} />}
      {!s && summing?.error && <AIErrorNotice error={summing.error} onRetry={onRetrySummary} />}

      {s && (
        <section className="space-y-4">
          {s.habit && (
            <div className="rounded-lg bg-navy text-white p-5 sm:p-6">
              <p className="text-sm font-semibold flex items-center gap-3">
                <Slant className="bg-ep3 w-3 h-6 shrink-0" />
                The one habit to practise
              </p>
              <p className="font-head font-extrabold text-xl sm:text-2xl leading-snug mt-3">{s.habit}</p>
              <p className="text-sm mt-3">Your next session starts from this.</p>
            </div>
          )}
          {s.progress && (
            <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
              <h3 className="text-sm text-navy">Since last time</h3>
              <p className="text-lg text-navy leading-relaxed mt-1">{s.progress}</p>
            </div>
          )}
          {s.strengths.length > 0 && (
            <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
              <h3 className="text-sm text-navy">What you did well</h3>
              <ul className="mt-2 space-y-2">
                {s.strengths.map((x, i) => (
                  <li key={i} className="flex gap-3 text-lg text-navy leading-relaxed">
                    <Check className="w-5 h-5 shrink-0 mt-1" aria-hidden />
                    {x}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="flex items-center gap-2 flex-wrap text-base text-navy" role="status" aria-live="polite">
            {state.savedId && saving === "idle" && (
              <>
                <BookmarkCheck className="w-5 h-5" aria-hidden /> Saved to your Story Bank.{" "}
                <Link href="/story-bank" className="underline underline-offset-2 font-medium">
                  Open Story Bank
                </Link>
              </>
            )}
            {saving === "saving" && (
              <>
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden /> Saving this session to your Story Bank...
              </>
            )}
            {saving === "error" && (
              <>
                <span className="text-red-800">This session is not in your Story Bank yet. {saveProblem}</span>
                <QuietButton onClick={onSave}>Try saving again</QuietButton>
              </>
            )}
          </p>
        </section>
      )}

      <div className="flex items-center gap-2 flex-wrap">
        <PrimaryButton onClick={onAgain}>
          <RotateCcw className="w-4 h-4" /> Practise again
        </PrimaryButton>
        <QuietButton onClick={onExit}>Change the set-up</QuietButton>
      </div>

      <NextStep episode={3}>
        {qa
          ? "“Keep your replies short and offer to go deeper if they want it. ‘Did that address your concern?’ is a very effective sentence.” Ask a colleague to throw you three questions this week and finish one answer with it."
          : "“Memorise only the soundbites and statistics, so that they roll off the tongue. Never memorise paragraphs.” Say your three messages out loud once a day until the interview, standing up."}
      </NextStep>

      <section className="space-y-3">
        <SectionTitle>Every answer, with its coaching</SectionTitle>
        {state.turns.map((t, i) => (
          <details key={i} className="rounded-lg border border-navy/15 bg-white">
            <summary className="px-4 py-3 text-base font-semibold text-navy cursor-pointer leading-relaxed">{t.q}</summary>
            <div className="px-4 pb-4 pt-1 border-t border-navy/10">
              {QUESTION_LABELS[t.type] && <p className="text-sm text-muted-ink my-2">This was {QUESTION_LABELS[t.type]}.</p>}
              <TurnCoaching turn={t} feedback={t.feedback} config={config} />
            </div>
          </details>
        ))}
      </section>
    </div>
  );
}
