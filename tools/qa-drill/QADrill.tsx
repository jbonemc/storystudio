"use client";

// Q&A Drill: the hot seat. One question on screen, nothing else, and the five
// thinking-on-your-feet techniques one tap away. It shares its practice engine
// with the Interview Prep Coach (components/portal/PracticeSession).

import { useEffect, useState } from "react";
import { MessagesSquare, Play } from "lucide-react";
import { useDraft, useHandover, useProfile, type Handover } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { PracticeSession, type PracticeConfig } from "@/components/portal/PracticeSession";
import { ArrivedNote, Choice, DraftNote, Panel, PrimaryButton, TextField, ToolShell, WorkField } from "@/components/tool/kit";
import { QA_SECONDS, ROOMS, TECHNIQUES, loadPlanMessages, loadPrevious, newSession, planQuestions, type Previous, type SessionState } from "@/components/tool/practice/shared";
import { cn } from "@/lib/utils";

const TOOL = "qa-drill";

const COUNTS = [
  { value: "3", label: "3" },
  { value: "5", label: "5" },
  { value: "8", label: "8" },
];

interface Draft {
  topic: string;
  audience: string;
  count: string;
  curveballs: boolean;
  messages: string[];
  messagesFrom: string;
  session: SessionState | null;
  sessionConfig: PracticeConfig | null;
}

const EMPTY: Draft = { topic: "", audience: "peers", count: "5", curveballs: false, messages: ["", "", ""], messagesFrom: "", session: null, sessionConfig: null };

const three = (list: string[]) => [0, 1, 2].map((i) => list[i] || "");
const strings = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && !!x.trim()).map((x) => x.trim()) : []);

export function QADrill() {
  const { profile, ready: profileReady } = useProfile();
  const { draft: saved, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  // An older draft may be missing newer fields.
  const draft: Draft = { ...EMPTY, ...saved, messages: three(saved.messages || []) };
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
        return { ...EMPTY, ...d, messages: three(plan.messages), messagesFrom: `Loaded from your Content Tool plan “${plan.title}”. Change them here for this drill only.` };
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
        messagesFrom: messages.length ? `Carried over from the ${carried.from}. Change them here for this drill only.` : d.messagesFrom,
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

  // The last saved drill: its habit is where this one starts.
  const refreshLast = () => {
    loadPrevious("qa")
      .then(setLast)
      .catch(() => {});
  };
  useEffect(refreshLast, []);

  const room = ROOMS.find((r) => r.value === draft.audience) || ROOMS[0];
  const total = Number(draft.count) || 5;
  const keyMessages = draft.messages.map((m) => m.trim()).filter(Boolean);
  const canStart = draft.topic.trim().length >= 15;

  const startDrill = (previous: Previous | null) => {
    if (!canStart) return;
    const config: PracticeConfig = {
      mode: "qa",
      topic: draft.topic.trim(),
      keyMessages,
      limitSeconds: QA_SECONDS,
      setting: "a question from the floor",
      describe: `Questions after your talk. In the room: ${room.label.toLowerCase()}. ${total} questions${draft.curveballs ? ", one of them a curveball" : ""}.`,
      audience: room.value,
    };
    set({ sessionConfig: config, session: newSession(planQuestions("qa", total, { curveballs: draft.curveballs }), previous) });
  };

  // ── The hot seat takes the whole screen ───────────────────────────────────
  if (draft.session && draft.sessionConfig) {
    return (
      <PracticeSession
        key={draft.session.id}
        config={draft.sessionConfig}
        state={draft.session}
        onState={(change) => setDraft((d) => (d.session ? { ...d, session: change(d.session) } : d))}
        onExit={() => {
          set({ session: null, sessionConfig: null });
          refreshLast();
        }}
        onAgain={(previous) => startDrill(previous)}
        aside={<DraftNote status={status} />}
      />
    );
  }

  return (
    <ToolShell
      toolId={TOOL}
      icon={MessagesSquare}
      idea="The hot seat. One question at a time from the people in your room, and the five techniques one tap away."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          {arrivedFrom && <ArrivedNote from={arrivedFrom} what="Your topic and key messages" onDismiss={() => setArrivedFrom("")} />}
          <WorkField
            id="qa-topic"
            label="What is your talk about?"
            hint="A few sentences: the subject, and what you are asking the room to think or do."
            value={draft.topic}
            onChange={(topic) => {
              set({ topic });
              setFromProfile(false);
            }}
            example={EXAMPLES.work}
            fromProfile={fromProfile}
            rows={5}
          />
          <div>
            <Choice label="Who is in the room?" value={draft.audience} options={ROOMS.map((r) => ({ value: r.value as string, label: r.label }))} onChange={(audience) => set({ audience })} />
            <p className="text-sm text-muted-ink mt-1.5">A funder and a first-year student ask different questions.</p>
          </div>
          <Choice label="How many questions?" value={draft.count} options={COUNTS} onChange={(count) => set({ count })} />
          <div className="flex items-start gap-3">
            <button
              type="button"
              role="switch"
              aria-checked={draft.curveballs}
              aria-labelledby="qa-curveballs-label"
              onClick={() => set({ curveballs: !draft.curveballs })}
              className={cn("relative shrink-0 w-14 h-10 rounded-md border-2 border-navy transition-colors", draft.curveballs ? "bg-navy" : "bg-white")}
            >
              <span className={cn("absolute top-1 left-1 w-5 h-7 rounded-sm transition-transform", draft.curveballs ? "translate-x-6 bg-ep3" : "bg-navy")} aria-hidden />
            </button>
            <div>
              <p id="qa-curveballs-label" className="text-sm font-semibold text-navy">
                Curveballs: {draft.curveballs ? "on" : "off"}
              </p>
              <p className="text-sm text-muted-ink mt-0.5">Slips in one hostile or off-topic question, without telling you when.</p>
            </div>
          </div>
          <fieldset className="space-y-3">
            <legend className="block text-base font-semibold text-navy">Your key messages</legend>
            <p className="text-sm text-muted-ink">Optional. With them, the coach can tell you whether you bridged back to one.</p>
            {["First message", "Second message", "Third message"].map((label, i) => (
              <TextField key={i} id={`qa-message-${i}`} label={label} value={draft.messages[i]} onChange={(v) => set({ messages: draft.messages.map((m, j) => (j === i ? v : m)), messagesFrom: "" })} />
            ))}
            {draft.messagesFrom && <p className="text-sm text-navy">{draft.messagesFrom}</p>}
            {!keyMessages.length && (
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
            <PrimaryButton className="w-full min-h-12" onClick={() => startDrill(last)} disabled={!canStart}>
              <Play className="w-4 h-4" /> Take the hot seat
            </PrimaryButton>
            {!canStart && <p className="text-sm text-muted-ink">Say what the talk is about first, in a sentence or two.</p>}
          </div>
          {draft.topic && (
            <button
              type="button"
              className="text-sm font-medium text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this set-up and start again? Anything saved to your Story Bank stays.")) {
                  clearDraft();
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
      <div className="rounded-lg bg-navy text-white p-5 sm:p-8">
        <p className="font-head font-extrabold text-xl sm:text-3xl leading-snug">“The danger is almost never the question you prepared for, it's being surprised into an opinion.”</p>
        <p className="text-base mt-4 leading-relaxed max-w-2xl">
          So practise being surprised. Your coach plays someone in the room and asks one question at a time. Answer out loud, or type. You find out what kind of question it was after you have answered it.
        </p>
      </div>

      {last?.habit && (
        <div className="rounded-lg border-2 border-navy bg-white p-4 sm:p-5">
          <p className="text-sm font-semibold text-navy">This drill starts from your last one. The habit to practise:</p>
          <p className="text-lg text-navy mt-1.5 leading-relaxed">{last.habit}</p>
        </div>
      )}

      <section className="space-y-3">
        <div>
          <h2 className="text-lg text-navy">Five techniques, within reach the whole time</h2>
          <p className="text-sm text-muted-ink mt-1">They sit beside the answer box during the drill. The coaching names the one you used, or the one the question called for.</p>
        </div>
        <ul className="grid gap-3 sm:grid-cols-2">
          {TECHNIQUES.map((t) => (
            <li key={t.id} className="rounded-lg border border-navy/15 bg-white p-4">
              <p className="flex items-center gap-2.5 text-base font-semibold text-navy">
                <span className="ss-skew block w-2.5 h-5 bg-ep3 border border-navy/40 shrink-0" aria-hidden />
                {t.name}
              </p>
              <p className="text-base text-navy/80 mt-2 leading-relaxed">{t.line}</p>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-sm text-muted-ink">A ring counts down {QA_SECONDS} seconds while you speak: “Keep your replies short and offer to go deeper if they want it.”</p>
    </ToolShell>
  );
}
