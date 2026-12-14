"use client";

// Interview Prep Coach: the briefing, then the studio. Stage one is a one-page
// briefing sheet to read and keep as a cue card. Stage two is a practice
// interview answered out loud against the clock (components/portal/PracticeSession).

import { useEffect, useState } from "react";
import { ArrowRight, Mic } from "lucide-react";
import { useDraft, useHandover, useProfile, type Handover } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { SaveButton } from "@/components/portal/SaveButton";
import { PracticeSession, type PracticeConfig } from "@/components/portal/PracticeSession";
import { ArrivedNote, Choice, CoachStatus, DraftNote, NextStep, Panel, PrimaryButton, QuietButton, Slant, TextField, ToolShell, Waiting, WorkField, useAIJob } from "@/components/tool/kit";
import { BriefingSheet, PrintCueCard, type Briefing } from "@/components/tool/practice/BriefingSheet";
import { FORMATS, INTERVIEWERS, LENGTHS, formatOf, lengthOf, loadPlanMessages, loadPrevious, newSession, planQuestions, type Previous, type SessionState } from "@/components/tool/practice/shared";
import { cn } from "@/lib/utils";

const TOOL = "interview-prep";
const EPISODE = 3;

interface Draft {
  topic: string;
  format: string;
  length: string;
  interviewer: string;
  messages: string[];
  /** Where the key messages came from, said under the boxes. */
  messagesFrom: string;
  stage: "briefing" | "studio";
  briefing: Briefing | null;
  /** The set-up the briefing was written for, so the sheet still reads true if the set-up changes. */
  briefingSetup: string;
  briefingFormat: string;
  /** The practice interview in progress, and the set-up it started with. */
  session: SessionState | null;
  sessionConfig: PracticeConfig | null;
}

const EMPTY: Draft = {
  topic: "",
  format: "radio-live",
  length: "5",
  interviewer: "friendly",
  messages: ["", "", ""],
  messagesFrom: "",
  stage: "briefing",
  briefing: null,
  briefingSetup: "",
  briefingFormat: "",
  session: null,
  sessionConfig: null,
};

const three = (list: string[]) => [0, 1, 2].map((i) => list[i] || "");
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()) : []);

const cleanBriefing = (b: Briefing): Briefing => ({
  messages: strings(b.messages).slice(0, 3),
  likelyQuestions: (b.likelyQuestions || []).filter((q) => q && q.question).map((q) => ({ question: q.question, suggestedAnswer: q.suggestedAnswer || "" })),
  blockingBridging: (b.blockingBridging || []).filter((x) => x && x.scenario).map((x) => ({ scenario: x.scenario, block: x.block || "", bridge: x.bridge || "" })),
  deliveryTips: strings(b.deliveryTips),
});

const MESSAGE_FIELDS = [
  { label: "First message", placeholder: "The problem" },
  { label: "Second message", placeholder: "What is different about your approach" },
  { label: "Third message", placeholder: "How the world looks if it works" },
];

export function InterviewPrep() {
  const { profile, ready: profileReady } = useProfile();
  const { draft: saved, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  // An older draft may be missing newer fields.
  const draft: Draft = { ...EMPTY, ...saved, messages: three(saved.messages || []) };
  const job = useAIJob<Briefing>();
  const [fromProfile, setFromProfile] = useState(false);
  const [carried, setCarried] = useState<Handover | null>(null);
  const [arrivedFrom, setArrivedFrom] = useState("");
  const [planNote, setPlanNote] = useState("");
  const [last, setLast] = useState<Previous | null>(null);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...EMPTY, ...d, ...patch }));

  useHandover(TOOL, setCarried);

  const loadFromPlan = async (quiet: boolean) => {
    if (!quiet) setPlanNote("Looking for your Content Tool plan...");
    try {
      const plan = await loadPlanMessages();
      if (!plan) {
        if (!quiet) setPlanNote("No key messages found in your saved Content Tool plans yet.");
        return;
      }
      setDraft((d) => {
        // Never write over messages they have typed in the meantime.
        if (quiet && (d.messages || []).some((m) => m && m.trim())) return d;
        return {
          ...EMPTY,
          ...d,
          messages: three(plan.messages),
          messagesFrom: `Loaded from your Content Tool plan “${plan.title}”. Change them here for this interview only.`,
          topic: d.topic || plan.documents.slice(0, 1500),
        };
      });
      setPlanNote("");
    } catch {
      if (!quiet) setPlanNote("Could not reach your Story Bank to look for a plan. Type your messages in instead.");
    }
  };

  // Once the saved draft has loaded: take in anything carried from another tool,
  // otherwise open with "My work" and the latest Content Tool messages filled in.
  useEffect(() => {
    if (!ready || !profileReady) return;
    if (carried) {
      const messages = strings(carried.extra?.keyMessages);
      setDraft((d) => ({
        ...EMPTY,
        ...d,
        topic: carried.text?.trim() || d.topic,
        messages: messages.length ? three(messages) : d.messages,
        messagesFrom: messages.length ? `Carried over from the ${carried.from}. Change them here for this interview only.` : d.messagesFrom,
      }));
      setArrivedFrom(carried.from);
      setFromProfile(false);
      setCarried(null);
      return;
    }
    if (arrivedFrom) return;
    if (!draft.topic && profile.description) {
      set({ topic: profile.description });
      setFromProfile(true);
    }
    if (!draft.messages.some((m) => m.trim())) loadFromPlan(true);
    // Runs when the draft and profile have loaded, and again if something is carried in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profileReady, carried]);

  // The last saved practice interview, to compare with and to start from.
  const refreshLast = () => {
    loadPrevious("interview")
      .then(setLast)
      .catch(() => {});
  };
  useEffect(refreshLast, []);

  const fmt = formatOf(draft.format);
  const len = lengthOf(draft.length);
  const who = INTERVIEWERS.find((i) => i.value === draft.interviewer) || INTERVIEWERS[0];
  const describe = `${fmt.label}, ${len.label.toLowerCase()}, ${who.label.toLowerCase()} interviewer`;
  const typedMessages = draft.messages.map((m) => m.trim()).filter(Boolean);
  // If they gave none, the ones the coach suggested in the briefing stand in.
  const inferred = !typedMessages.length && !!draft.briefing?.messages?.length;
  const keyMessages = typedMessages.length ? typedMessages : draft.briefing?.messages || [];
  const canStart = draft.topic.trim().length >= 15;

  const writeBriefing = async () => {
    if (!canStart) return;
    set({ stage: "briefing" });
    const result = await job.run("prepInterview", { topic: draft.topic, format: fmt.value, length: len.say, interviewer: who.value, keyMessages: typedMessages });
    if (!result) return;
    set({ briefing: cleanBriefing(result), briefingSetup: describe, briefingFormat: fmt.say });
    job.setData(null);
  };

  const startInterview = (previous: Previous | null) => {
    if (!canStart) return;
    const config: PracticeConfig = {
      mode: "interview",
      topic: draft.topic.trim(),
      keyMessages,
      limitSeconds: fmt.seconds,
      setting: fmt.say,
      describe,
      format: fmt.value,
      length: len.say,
      interviewer: who.value,
    };
    set({ stage: "studio", sessionConfig: config, session: newSession(planQuestions("interview", len.questions, { interviewer: who.value }), previous) });
  };

  // ── Stage two, once it is under way: the studio takes the whole screen ────
  if (draft.session && draft.sessionConfig) {
    return (
      <PracticeSession
        key={draft.session.id}
        config={draft.sessionConfig}
        state={draft.session}
        onState={(change) => setDraft((d) => (d.session ? { ...d, session: change(d.session) } : d))}
        onExit={() => {
          set({ session: null, sessionConfig: null, stage: "studio" });
          refreshLast();
        }}
        onAgain={(previous) => startInterview(previous)}
        aside={<DraftNote status={status} />}
      />
    );
  }

  const streaming = job.running ? job.data : null;
  const editAnswer = (index: number, text: string) =>
    setDraft((d) => (d.briefing ? { ...d, briefing: { ...d.briefing, likelyQuestions: (d.briefing.likelyQuestions || []).map((q, i) => (i === index ? { ...q, suggestedAnswer: text } : q)) } } : d));

  return (
    <ToolShell
      toolId={TOOL}
      icon={Mic}
      idea="The briefing, then the studio. Read one page on what is coming, then answer out loud against the clock."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          {arrivedFrom && <ArrivedNote from={arrivedFrom} what="Your topic and key messages" onDismiss={() => setArrivedFrom("")} />}
          <WorkField
            id="interview-topic"
            label="What will you be talking about?"
            hint="The story, the study or the announcement, and why you have been asked on."
            value={draft.topic}
            onChange={(topic) => {
              set({ topic });
              setFromProfile(false);
            }}
            example={EXAMPLES.interviewTopic}
            fromProfile={fromProfile}
            rows={5}
          />
          <Choice
            label="What kind of interview?"
            value={draft.format}
            options={FORMATS.map((f) => ({ value: f.value as string, label: f.label }))}
            onChange={(format) => set({ format, length: formatOf(format).length })}
          />
          <Choice label="How long?" value={draft.length} options={LENGTHS.map((l) => ({ value: l.value as string, label: l.label }))} onChange={(length) => set({ length })} />
          <div>
            <Choice label="Who is asking?" value={draft.interviewer} options={INTERVIEWERS.map((i) => ({ value: i.value as string, label: i.label }))} onChange={(interviewer) => set({ interviewer })} />
            <p className="text-sm text-muted-ink mt-1.5">{who.note}</p>
          </div>
          <fieldset className="space-y-3">
            <legend className="block text-base font-semibold text-navy">Your three key messages</legend>
            <p className="text-sm text-muted-ink">Optional, but the coaching is much better with them.</p>
            {MESSAGE_FIELDS.map((f, i) => (
              <TextField
                key={i}
                id={`interview-message-${i}`}
                label={f.label}
                placeholder={f.placeholder}
                value={draft.messages[i]}
                onChange={(v) => set({ messages: draft.messages.map((m, j) => (j === i ? v : m)), messagesFrom: "" })}
              />
            ))}
            {draft.messagesFrom && <p className="text-sm text-navy">{draft.messagesFrom}</p>}
            {!typedMessages.length && (
              <button type="button" onClick={() => loadFromPlan(false)} className="min-h-10 text-sm font-medium text-navy underline underline-offset-2 text-left">
                Use the messages from my Content Tool plan
              </button>
            )}
            {planNote && (
              <p className="text-sm text-navy" role="status">
                {planNote}
              </p>
            )}
          </fieldset>
          <div className="space-y-2">
            <PrimaryButton className="w-full" onClick={writeBriefing} busy={job.running} disabled={!canStart}>
              {draft.briefing ? "Rewrite my briefing" : "Write my briefing"}
            </PrimaryButton>
            {!canStart && <p className="text-sm text-muted-ink">Say what the interview is about first, in a sentence or two.</p>}
          </div>
          {(draft.briefing || draft.topic) && (
            <button
              type="button"
              className="text-sm font-medium text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this tool and start again? Your briefing will be removed. Anything saved to your Story Bank stays.")) {
                  clearDraft();
                  job.reset();
                  setFromProfile(false);
                }
              }}
            >
              Start again
            </button>
          )}
        </Panel>
      }
    >
      <div className="grid grid-cols-2 gap-2" role="tablist" aria-label="The two stages">
        {(
          [
            { id: "briefing", title: "The briefing", note: "Read this first" },
            { id: "studio", title: "The studio", note: "Then answer out loud" },
          ] as const
        ).map((s) => {
          const active = draft.stage === s.id;
          return (
            <button
              key={s.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => set({ stage: s.id })}
              className={cn("flex items-center gap-3 min-h-16 px-3 sm:px-4 py-2 rounded-md border-2 text-left transition-colors", active ? "border-navy bg-navy text-white" : "border-navy/25 bg-white text-navy hover:border-navy")}
            >
              <Slant className={cn("w-3 h-8 shrink-0", active ? "bg-ep3" : "bg-ep3 border border-navy/30")} />
              <span className="min-w-0">
                <span className="block font-head font-extrabold tracking-wide text-base sm:text-lg leading-tight">{s.title}</span>
                <span className="block text-sm mt-0.5">{s.note}</span>
              </span>
            </button>
          );
        })}
      </div>

      {draft.stage === "briefing" && (
        <>
          {job.error && <AIErrorNotice error={job.error} onRetry={writeBriefing} />}
          <CoachStatus stage={job.stage} lines={{ sending: "Reading your topic", thinking: "Working out what this interviewer will ask", writing: "Writing your briefing" }} />

          {streaming && <BriefingSheet briefing={streaming} messages={typedMessages.length ? typedMessages : strings(streaming.messages)} inferred={!typedMessages.length} setup={describe} format={fmt.say} topic={draft.topic} writing />}

          {!streaming && draft.briefing && (
            <>
              <BriefingSheet
                briefing={draft.briefing}
                messages={keyMessages}
                inferred={inferred}
                setup={draft.briefingSetup || describe}
                format={draft.briefingFormat || fmt.say}
                topic={draft.topic}
                onAnswer={editAnswer}
              />
              <div className="flex items-start gap-2 flex-wrap">
                <PrintCueCard />
                <SaveButton
                  tool="interview-prep"
                  title={`Cue card: ${draft.topic.trim().slice(0, 60)}`}
                  data={{
                    input: { topic: draft.topic, format: draft.briefingSetup || describe, keyMessages },
                    result: { likelyQuestions: draft.briefing.likelyQuestions, blockingBridging: draft.briefing.blockingBridging, deliveryTips: draft.briefing.deliveryTips },
                  }}
                  label="Save as a cue card in my Story Bank"
                />
              </div>
              <NextStep episode={EPISODE}>
                “Memorise only the soundbites and statistics, so that they roll off the tongue. Never memorise paragraphs.” Read each answer out loud once, change any word you would not really say, then go to the studio.
              </NextStep>
              <PrimaryButton onClick={() => set({ stage: "studio" })}>
                Now practise it in the studio <ArrowRight className="w-4 h-4" />
              </PrimaryButton>
            </>
          )}

          {!streaming && !draft.briefing && !job.running && !job.error && (
            <Waiting episode={EPISODE} title="Your briefing will appear here">
              <p>“Being informative is not enough, be interesting.”</p>
              <p>
                One page: your three messages across the top, the questions this interviewer is likely to ask with answers you can edit into your own words, blocking and bridging lines for the difficult ones, and
                delivery tips for the format. It prints as a cue card.
              </p>
              <p>In a hurry? You can go straight to the studio and practise without it.</p>
            </Waiting>
          )}
        </>
      )}

      {draft.stage === "studio" && (
        <Panel className="space-y-5 sm:p-8">
          <div>
            <h2 className="text-xl sm:text-2xl text-navy">A practice interview, out loud</h2>
            <p className="text-base text-navy/80 mt-2 leading-relaxed">{describe}. Your coach plays the interviewer and asks {len.questions} questions, following up on what you actually say.</p>
          </div>
          <ul className="space-y-3">
            {[
              `The question appears. Answer it out loud: a ring counts down ${fmt.seconds} seconds, the length of an answer for ${fmt.say}.`,
              "Your words appear as text, and the coaching is marked on them: where your key message arrived, the filler, the hedging, and the point where you ran over.",
              "Then have another go at the same question before you move on. That is where the improvement happens.",
            ].map((line, i) => (
              <li key={i} className="flex gap-3 text-base text-navy leading-relaxed">
                <span className="ss-skew block w-2.5 h-5 bg-ep3 border border-navy/40 shrink-0 mt-0.5" aria-hidden />
                {line}
              </li>
            ))}
          </ul>
          <p className="text-sm text-muted-ink">In an open-plan office, or on a browser without dictation? You can type every answer instead.</p>
          {!draft.briefing && <p className="text-base text-navy rounded-md bg-ep3-light px-4 py-3">You have not written a briefing yet. You can practise without one, but reading it first means you walk in knowing your three messages.</p>}
          {last?.habit && (
            <div className="rounded-md border border-navy/20 px-4 py-3">
              <p className="text-sm font-semibold text-navy">From your last practice interview: the one habit to practise</p>
              <p className="text-base text-navy mt-1 leading-relaxed">{last.habit}</p>
            </div>
          )}
          <div className="space-y-2">
            <PrimaryButton className="min-h-12 px-6" onClick={() => startInterview(last)} disabled={!canStart}>
              <Mic className="w-5 h-5" /> Start the interview
            </PrimaryButton>
            {!canStart && <p className="text-sm text-muted-ink">Say what the interview is about in the set-up panel first.</p>}
          </div>
        </Panel>
      )}
    </ToolShell>
  );
}
