"use client";

// The four stages of the Content Tool. Each one is a way of filling in part of
// the plan: the participant's own box first, with the coach's suggestions
// beside it to accept, edit or ignore.

import { useState, type ReactNode } from "react";
import { Loader2, Sparkles, X } from "lucide-react";
import type { AppState } from "@/lib/types";
import {
  aiGenerateShouldStatements,
  aiGeneratePIPSuggestions,
  aiGenerateSoundbiteAdvice,
  aiGenerateSoundbiteOptions,
  aiGenerateStatisticAdvice,
  aiGenerateStoryAdvice,
  aiSuggestAudience,
  aiSuggestBehaviourChanges,
  aiSuggestWatchouts,
  toAIError,
} from "@/lib/aiClient";
import { planFromState } from "@/lib/plan";
import { MicButton, QuietButton } from "@/components/tool/kit";
import { cn } from "@/lib/utils";
import { PIP, getPart, setPart, type PartKey } from "./parts";

export interface StageProps {
  state: AppState;
  update: (patch: Partial<AppState>) => void;
  /** The part to scroll to and focus when the stage opens. */
  focus?: PartKey | null;
}

// ── Building blocks ─────────────────────────────────────────────────────────

function OriginTag({ origin, hasText }: { origin?: "ai" | "mine"; hasText: boolean }) {
  if (!hasText || !origin) return null;
  return (
    <span className={cn("text-sm px-2 py-0.5 rounded", origin === "ai" ? "bg-ep3 text-navy font-semibold" : "text-navy/80")}>
      {origin === "ai" ? "AI draft: make it yours" : "Your words"}
    </span>
  );
}

interface BoxProps {
  id: string;
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  origin?: "ai" | "mine";
  rows?: number;
  placeholder?: string;
  autoFocus?: boolean;
  children?: ReactNode;
}

/** One box of the plan, with a microphone and room for suggestions underneath. */
function Box({ id, label, hint, value, onChange, origin, rows = 3, placeholder, autoFocus, children }: BoxProps) {
  return (
    <div id={id} className="scroll-mt-24">
      <div className="flex items-baseline justify-between gap-2 flex-wrap">
        <label htmlFor={`${id}-box`} className="text-base font-semibold text-navy">
          {label}
        </label>
        <OriginTag origin={origin} hasText={!!value.trim()} />
      </div>
      {hint && <p className="text-sm text-muted-ink mt-1 leading-relaxed">{hint}</p>}
      <textarea
        id={`${id}-box`}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        rows={rows}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className="mt-2 w-full rounded-md border border-navy/25 bg-white px-3 py-2.5 text-base text-navy leading-relaxed placeholder:text-muted-ink/70 focus-visible:outline-2 focus-visible:outline-navy resize-y"
      />
      <div className="flex items-center gap-2 flex-wrap mt-2">
        <MicButton onText={(t) => onChange(value ? `${value.replace(/\s+$/, "")} ${t}` : t)} />
        {children}
      </div>
    </div>
  );
}

/** A button that asks the coach for something, and shows a clear error if it fails. */
function useAsk<T>() {
  const [data, setData] = useState<T | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState("");
  const ask = async (fn: () => Promise<T>) => {
    setBusy(true);
    setProblem("");
    try {
      setData(await fn());
    } catch (err) {
      setProblem(toAIError(err).message);
    } finally {
      setBusy(false);
    }
  };
  return { data, setData, busy, problem, ask };
}

function AskButton({ busy, onClick, children }: { busy: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <QuietButton onClick={onClick} disabled={busy}>
      {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
      {children}
    </QuietButton>
  );
}

/** Suggestions beside a box: tap one to use it, then edit it, or ignore them all. */
function Options({ options, onUse, onClose, problem }: { options: string[] | null; onUse: (t: string) => void; onClose: () => void; problem?: string }) {
  if (problem) return <p className="text-sm text-red-800 mt-2">{problem}</p>;
  if (!options?.length) return null;
  return (
    <div className="mt-2 rounded-md bg-ep3-light p-3 space-y-2">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">Suggestions. Use one as a start and make it yours, or ignore them.</p>
        <button type="button" onClick={onClose} aria-label="Hide suggestions" className="min-h-10 min-w-10 inline-flex items-center justify-center text-navy">
          <X className="w-4 h-4" />
        </button>
      </div>
      {options.map((o, i) => (
        <button
          key={i}
          type="button"
          onClick={() => onUse(o)}
          className="block w-full text-left rounded-md border border-navy/25 bg-white hover:border-navy px-3 py-2.5 text-base text-navy leading-relaxed"
        >
          {o}
        </button>
      ))}
    </div>
  );
}

function Coaching({ text, problem, onClose }: { text: string | null; problem?: string; onClose: () => void }) {
  if (problem) return <p className="text-sm text-red-800 mt-2">{problem}</p>;
  if (!text) return null;
  return (
    <div className="mt-2 rounded-md bg-ep3-light p-3">
      <div className="flex items-center justify-between gap-2">
        <p className="text-sm font-semibold text-navy">Your coach says</p>
        <button type="button" onClick={onClose} aria-label="Hide coaching" className="min-h-10 min-w-10 inline-flex items-center justify-center text-navy">
          <X className="w-4 h-4" />
        </button>
      </div>
      <p className="text-base text-navy leading-relaxed whitespace-pre-wrap">{text}</p>
    </div>
  );
}

function StageIntro({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h2 className="text-xl sm:text-2xl text-navy">{title}</h2>
      <div className="text-base text-navy/80 mt-1.5 leading-relaxed max-w-2xl">{children}</div>
    </div>
  );
}

// ── Stage 1: Why and Who ────────────────────────────────────────────────────

const WHO_FIELDS = [
  { key: "who", label: "Who is in the room?", hint: "The person or group whose decision matters most. Name them as specifically as you can." },
  { key: "think", label: "What do they already think or know about this?", hint: "Where are they starting from? Supportive, sceptical, never heard of it?" },
  { key: "care", label: "What do they care about most?", hint: "In their terms, not yours: budgets, patients, reputation, their own workload." },
  { key: "barriers", label: "What could get in the way?", hint: "Physical (room, Zoom), cultural, language (jargon), perception (who they think you are), or the messenger (should someone else say it?)." },
] as const;

const awarenessTrap = (t: string) => /raise (the |my |our )?(profile|awareness)|increase awareness|awareness of/i.test(t);

export function WhyWhoStage({ state, update, focus }: StageProps) {
  const why = useAsk<string[]>();
  const who = useAsk<null>();
  const plan = planFromState(state);
  return (
    <div className="space-y-6">
      <StageIntro title="Why and Who">
        Every talk, presentation or pitch has a North Star: the one thing you want your audience to
        do or decide differently after hearing you. Get this right, and everything else falls into
        place.
      </StageIntro>

      <div>
        <Box
          id="part-why"
          label="After my audience hears me, I want them to:"
          hint="Who is the most important person in the room? What would you want them to do, approve, fund, adopt or change?"
          value={state.behaviourChange}
          onChange={(t) => update(setPart(state, "why", t, "mine"))}
          origin={state.origins?.why}
          placeholder="e.g. I want the funding committee to approve a three-year grant for our field trial..."
          autoFocus={focus === "why"}
        >
          <AskButton busy={why.busy} onClick={() => why.ask(() => aiSuggestBehaviourChanges(state.documents))}>
            Suggest some
          </AskButton>
        </Box>
        {awarenessTrap(state.behaviourChange) && (
          <p className="mt-2 rounded-md border border-navy/25 px-3 py-2.5 text-base text-navy leading-relaxed">
            Raising awareness is a starting point, not a destination. Once people are aware, what
            should they actually do? That is your real behaviour change.
          </p>
        )}
        <Options options={why.data} problem={why.problem} onClose={() => why.setData(null)} onUse={(t) => update(setPart(state, "why", t, "ai"))} />
      </div>

      <div className="space-y-4" id="part-who">
        <div className="flex items-start justify-between gap-3 flex-wrap">
          <p className="text-base text-navy/80 leading-relaxed max-w-xl">
            Think about who they are, what they care about and what motivates them. Then consider
            the barriers between you and them.
          </p>
          <AskButton
            busy={who.busy}
            onClick={() =>
              who.ask(async () => {
                const s = await aiSuggestAudience(plan);
                // Only fill boxes the participant has left empty.
                const next = { ...state.audience };
                let filled = false;
                (Object.keys(next) as (keyof typeof next)[]).forEach((k) => {
                  if (!next[k].trim() && s[k]) {
                    next[k] = s[k];
                    filled = true;
                  }
                });
                update({ audience: next, origins: { ...(state.origins || {}), ...(filled ? { who: "ai" as const } : {}) } });
                return null;
              })
            }
          >
            Fill in the empty boxes
          </AskButton>
        </div>
        {who.problem && <p className="text-sm text-red-800">{who.problem}</p>}
        {WHO_FIELDS.map((f, i) => (
          <Box
            key={f.key}
            id={`part-who-${f.key}`}
            label={f.label}
            hint={f.hint}
            value={state.audience[f.key]}
            onChange={(t) => update({ audience: { ...state.audience, [f.key]: t }, origins: { ...(state.origins || {}), who: "mine" } })}
            origin={i === 0 ? state.origins?.who : undefined}
            autoFocus={focus === "who" && i === 0}
          />
        ))}
      </div>
    </div>
  );
}

// ── Stage 2: the Should Statement ───────────────────────────────────────────

export function ShouldStage({ state, update }: StageProps) {
  const opts = useAsk<string[]>();
  return (
    <div className="space-y-6">
      <StageIntro title="The Should Statement">
        A Should Statement names what your work is ultimately fighting for, in one plain-language
        sentence. It opens every talk with purpose and emotion. No technology, no methods: a claim
        about the world, short enough to say right after your name.
      </StageIntro>
      <div>
        <Box
          id="part-should"
          label="Your Should Statement"
          value={getPart(state, "should")}
          onChange={(t) => update(setPart(state, "should", t, "mine"))}
          origin={state.origins?.should}
          rows={2}
          placeholder="No one should..."
          autoFocus
        >
          <AskButton busy={opts.busy} onClick={() => opts.ask(() => aiGenerateShouldStatements(planFromState(state)))}>
            Suggest some
          </AskButton>
        </Box>
        <Options options={opts.data} problem={opts.problem} onClose={() => opts.setData(null)} onUse={(t) => update(setPart(state, "should", t, "ai"))} />
      </div>
      {getPart(state, "should").trim() && (
        <div className="rounded-lg bg-ep3-light p-5">
          <p className="text-sm font-semibold text-navy">How it reads</p>
          <p className="font-head font-extrabold tracking-wide text-2xl sm:text-3xl text-navy leading-snug mt-1">{getPart(state, "should")}</p>
        </div>
      )}
    </div>
  );
}

// ── Stage 3: three messages with their proof ────────────────────────────────

const MESSAGE_HELP = [
  {
    question: "What is the specific problem your work is trying to solve?",
    hint: "One or two sentences. Name the problem, its scale and why it persists. What would make a thoughtful sceptic say: yes, that is worth solving?",
  },
  {
    question: "What is unique about your approach? What have you found or built?",
    hint: "Not a repeat of the problem: your answer to it. What makes your work different from what has been tried before?",
  },
  {
    question: "If your work succeeds, how does the world look different?",
    hint: "Do not describe your work. Describe the world after it succeeds. This is why it matters to someone who will never read your paper.",
  },
];

function MessageBlock({ i, state, update, focus, pip }: StageProps & { i: 0 | 1 | 2; pip: { data: Record<string, string[]> | null; busy: boolean; problem: string; load: () => void; clear: () => void } }) {
  const story = useAsk<string>();
  const stat = useAsk<string>();
  const sbOptions = useAsk<string[]>();
  const sbAdvice = useAsk<string>();
  const plan = planFromState(state);
  const m = state.messages[i];
  const msg = state.selectedMessages[i] || "";
  const key = (name: string) => `${name}${i}` as PartKey;
  const slot = PIP[i].toLowerCase();

  return (
    <section className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5 space-y-5" id={`part-message${i}`}>
      <div className="flex items-center gap-3">
        <span className="ss-skew bg-ep3 px-3 py-1">
          <span className="inline-block [transform:skewX(11deg)] font-head font-extrabold tracking-wide text-navy">{PIP[i]}</span>
        </span>
        <span className="text-base font-semibold text-navy">Message {i + 1}</span>
      </div>

      <div>
        <Box
          id={`part-${key("message")}`}
          label={MESSAGE_HELP[i].question}
          hint={MESSAGE_HELP[i].hint}
          value={msg}
          onChange={(t) => update(setPart(state, key("message"), t, "mine"))}
          origin={state.origins?.[key("message")]}
          placeholder="Keep it to one or two clear sentences..."
          autoFocus={focus === key("message")}
        >
          <AskButton busy={pip.busy} onClick={pip.load}>
            Suggest some
          </AskButton>
        </Box>
        <Options options={pip.data?.[slot] || null} problem={pip.problem} onClose={pip.clear} onUse={(t) => update(setPart(state, key("message"), t, "ai"))} />
      </div>

      <div>
        <Box
          id={`part-${key("story")}`}
          label="The story that makes it human"
          hint="A specific moment, person or experience. Why did you get into this field? Who is a real person affected by this problem?"
          value={m.story}
          onChange={(t) => update(setPart(state, key("story"), t, "mine"))}
          origin={state.origins?.[key("story")]}
          rows={4}
          autoFocus={focus === key("story")}
        >
          <AskButton busy={story.busy} onClick={() => story.ask(() => aiGenerateStoryAdvice(m.story, i, plan))}>
            Coach me on telling it
          </AskButton>
        </Box>
        {!m.story.trim() && <p className="text-sm text-muted-ink mt-1">Only you have this story. Write or say a rough version first, then ask for coaching.</p>}
        <Coaching text={story.data} problem={story.problem} onClose={() => story.setData(null)} />
      </div>

      <div>
        <Box
          id={`part-${key("statistic")}`}
          label="The one statistic that anchors it"
          hint="One powerful, well-framed statistic beats ten charts. '50% of patients' is good. '1 in 2, meaning if you and your colleague both got this diagnosis, one of you would not survive' is unforgettable."
          value={m.statistic}
          onChange={(t) => update(setPart(state, key("statistic"), t, "mine"))}
          origin={state.origins?.[key("statistic")]}
          rows={2}
          autoFocus={focus === key("statistic")}
        >
          <AskButton busy={stat.busy} onClick={() => stat.ask(() => aiGenerateStatisticAdvice(m.statistic, i, plan))}>
            Coach me on framing it
          </AskButton>
        </Box>
        <Coaching text={stat.data} problem={stat.problem} onClose={() => stat.setData(null)} />
      </div>

      <div>
        <Box
          id={`part-${key("soundbite")}`}
          label="The soundbite"
          hint="The one line someone repeats to a colleague without looking at their notes. Under 15 words."
          value={m.soundbite}
          onChange={(t) => update(setPart(state, key("soundbite"), t, "mine"))}
          origin={state.origins?.[key("soundbite")]}
          rows={2}
          autoFocus={focus === key("soundbite")}
        >
          <AskButton busy={sbOptions.busy} onClick={() => sbOptions.ask(() => aiGenerateSoundbiteOptions(msg, i, plan))}>
            Suggest some
          </AskButton>
          {m.soundbite.trim() && (
            <AskButton busy={sbAdvice.busy} onClick={() => sbAdvice.ask(() => aiGenerateSoundbiteAdvice(m.soundbite))}>
              Is it any good?
            </AskButton>
          )}
        </Box>
        {!msg.trim() && sbOptions.data === null && <p className="text-sm text-muted-ink mt-1">Write the message first and the soundbite suggestions will be built from it.</p>}
        <Options options={sbOptions.data} problem={sbOptions.problem} onClose={() => sbOptions.setData(null)} onUse={(t) => update(setPart(state, key("soundbite"), t, "ai"))} />
        <Coaching text={sbAdvice.data} problem={sbAdvice.problem} onClose={() => sbAdvice.setData(null)} />
      </div>
    </section>
  );
}

export function MessagesStage({ state, update, focus }: StageProps) {
  const pip = useAsk<Record<string, string[]>>();
  const shared = {
    data: pip.data,
    busy: pip.busy,
    problem: pip.problem,
    load: () => pip.ask(() => aiGeneratePIPSuggestions(planFromState(state)) as Promise<Record<string, string[]>>),
    clear: () => pip.setData(null),
  };
  return (
    <div className="space-y-6">
      <StageIntro title="Three messages with their proof">
        Your three messages follow the PIP structure: Problem, Inspiration, Payoff. Each does a
        different job, and each is backed by a story, a statistic and a soundbite. They belong
        together, so you work on them together.
      </StageIntro>
      {([0, 1, 2] as const).map((i) => (
        <MessageBlock key={i} i={i} state={state} update={update} focus={focus} pip={shared} />
      ))}
    </div>
  );
}

// ── Stage 4: the Watchout ───────────────────────────────────────────────────

export function WatchoutStage({ state, update }: StageProps) {
  const sug = useAsk<{ watchout: string; handle: string }[]>();
  const list = state.watchouts.length ? state.watchouts : [""];
  const setList = (next: string[], origin: "ai" | "mine") => update({ watchouts: next, origins: { ...(state.origins || {}), watchout: origin } });
  return (
    <div className="space-y-6">
      <StageIntro title="The Watchout">
        This is the section most people skip. It is also the most valuable to complete. What is the
        one question you least want to be asked? Who is most likely to derail the room?
      </StageIntro>
      <div className="space-y-4" id="part-watchout">
        {list.map((w, i) => (
          <div key={i} className="flex items-start gap-2">
            <div className="flex-1">
              <Box
                id={`part-watchout-${i}`}
                label={`Watchout ${i + 1}`}
                hint={i === 0 ? "Name it, then say how you will handle it: a line you could say, or something to prepare." : undefined}
                value={w}
                onChange={(t) => setList(list.map((x, n) => (n === i ? t : x)), "mine")}
                origin={i === 0 ? state.origins?.watchout : undefined}
                autoFocus={i === 0}
              />
            </div>
            {list.length > 1 && (
              <button
                type="button"
                aria-label={`Remove watchout ${i + 1}`}
                onClick={() => setList(list.filter((_, n) => n !== i), "mine")}
                className="mt-8 min-h-10 min-w-10 inline-flex items-center justify-center rounded-md border border-navy/25 text-navy"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        ))}
        <div className="flex gap-2 flex-wrap">
          <QuietButton onClick={() => setList([...list, ""], state.origins?.watchout || "mine")}>Add another</QuietButton>
          <AskButton busy={sug.busy} onClick={() => sug.ask(() => aiSuggestWatchouts(planFromState(state)))}>
            Suggest watchouts for this plan
          </AskButton>
        </div>
        <Options
          options={sug.data ? sug.data.map((s) => `${s.watchout} How to handle it: ${s.handle}`) : null}
          problem={sug.problem}
          onClose={() => sug.setData(null)}
          onUse={(t) => {
            const kept = list.filter((x) => x.trim());
            if (!kept.includes(t)) setList([...kept, t], kept.length ? state.origins?.watchout || "mine" : "ai");
          }}
        />
      </div>
    </div>
  );
}
