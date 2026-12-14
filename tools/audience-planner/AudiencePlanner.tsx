"use client";

// Audience and Persuasion Planner: a game plan for one meeting, in the order
// it will happen. The ask at the top, the five barriers as a row, then before,
// opening and during, with tick boxes for the things to do and a pocket card
// to take into the room.

import { useEffect, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { Check, Compass, Copy, Printer } from "lucide-react";
import { useDraft, useProfile } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { cn } from "@/lib/utils";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { SaveButton } from "@/components/portal/SaveButton";
import {
  CoachStatus,
  DraftNote,
  NextStep,
  Panel,
  PrimaryButton,
  QuietButton,
  ResultCard,
  SectionTitle,
  Slant,
  ToolShell,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";

const TOOL = "audience-planner";
const EPISODE = 3;
const MIN_LENGTH = 10;

// The five barriers, always shown, in Jonathan's order.
const BARRIERS = [
  { key: "physical", label: "Physical", hint: "The room, the format, the clock" },
  { key: "cultural", label: "Cultural", hint: "How this audience does things" },
  { key: "language", label: "Language", hint: "Your words against theirs" },
  { key: "perception", label: "Perception", hint: "Who they think you are" },
  { key: "messenger", label: "Messenger", hint: "Who should say it" },
] as const;

const PRINCIPLES: Record<string, string> = {
  liking: "Liking",
  reciprocity: "Reciprocity",
  authority: "Authority",
  consensus: "Consensus (social proof)",
  "social proof": "Consensus (social proof)",
  scarcity: "Scarcity",
  consistency: "Consistency",
};

const WHEN: Record<string, string> = { before: "Before the meeting", opening: "In your opening", during: "During the meeting" };

interface Barrier {
  type?: string;
  risk?: string;
  move?: string;
}
interface Signs {
  signs?: string[];
  action?: string;
}
interface Move {
  principle?: string;
  action?: string;
  when?: string;
}
/** The plan as the AI writes it. While it streams, any part may be missing. */
interface Plan {
  ask?: string;
  barriers?: Barrier[];
  before?: { messenger?: string; prepare?: string[] };
  opening?: { line?: string; firstQuestion?: string };
  during?: { questions?: string[]; listening?: string; whenToAsk?: string };
  room?: { goingWell?: Signs; notGoingWell?: Signs };
  persuasion?: Move[];
  gaps?: string[];
}

interface Draft {
  situation: string;
  audience: string;
  goal: string;
  plan: Plan | null;
  /** The tick boxes that are ticked, by what they say. */
  done: string[];
  afterwards: string;
}

const EMPTY: Draft = { situation: "", audience: "", goal: "", plan: null, done: [], afterwards: "" };

const texts = (list: unknown): string[] => (Array.isArray(list) ? list.filter((x): x is string => typeof x === "string" && x.trim().length > 0) : []);
const sentenceCase = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** Every string in the plan apart from the gaps list, to look for [brackets] in. */
function planStrings(value: unknown, skip = "gaps"): string[] {
  if (typeof value === "string") return [value];
  if (Array.isArray(value)) return value.flatMap((v) => planStrings(v, skip));
  if (value && typeof value === "object") {
    return Object.entries(value)
      .filter(([k]) => k !== skip)
      .flatMap(([, v]) => planStrings(v, skip));
  }
  return [];
}

const keyWords = (s: string) => (s.toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !["your", "that", "this", "with", "what", "find", "have", "from", "they", "their"].includes(w));

/**
 * The "find out before the meeting" list: the gaps the AI listed, plus any
 * [bracket] it left in the plan without listing it.
 */
function findOutList(plan: Plan): string[] {
  const gaps = texts(plan.gaps).map((g) => g.replace(/[[\]]/g, ""));
  const listed = gaps.map(keyWords);
  const extra: string[] = [];
  for (const s of planStrings(plan)) {
    for (const m of s.matchAll(/\[([^\]]{3,160})\]/g)) {
      const words = keyWords(m[1]);
      const covered = listed.some((g) => words.filter((w) => g.includes(w)).length >= Math.min(2, words.length || 1));
      const item = `Find out: ${m[1].trim()}`;
      if (!covered && !extra.includes(item)) extra.push(item);
    }
  }
  return [...gaps, ...extra];
}

// ── Small pieces ────────────────────────────────────────────────────────────

function Tick({ id, checked, onChange, disabled, children }: { id: string; checked: boolean; onChange: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <label htmlFor={id} className={cn("flex items-start gap-3 min-h-11 py-2 cursor-pointer", disabled && "cursor-default")}>
      <input
        id={id}
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="mt-0.5 w-6 h-6 shrink-0 rounded-sm border-navy accent-navy"
      />
      <span className={cn("text-base leading-relaxed min-w-0", checked ? "text-muted-ink line-through" : "text-navy")}>{children}</span>
    </label>
  );
}

function Column({ title, when, children }: { title: string; when: string; children: ReactNode }) {
  return (
    <div className="rounded-lg border border-navy/15 bg-white p-4 space-y-4">
      <div className="flex items-center gap-3">
        <Slant className="bg-ep3 w-3 h-8 shrink-0" />
        <div>
          <h3 className="text-lg text-navy leading-tight">{title}</h3>
          <p className="text-sm text-muted-ink">{when}</p>
        </div>
      </div>
      {children}
    </div>
  );
}

function Block({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <p className="text-sm font-semibold text-navy">{label}</p>
      <div className="mt-1 text-base text-navy leading-relaxed">{children}</div>
    </div>
  );
}

function RoomCard({ title, side, lit }: { title: string; side?: Signs; lit?: boolean }) {
  const signs = texts(side?.signs);
  if (!signs.length && !side?.action) return null;
  return (
    <div className={cn("flex flex-col rounded-lg border p-4 sm:p-5", lit ? "border-navy/15 bg-ep3-light" : "border-navy bg-white")}>
      <h3 className="text-lg text-navy">{title}</h3>
      {signs.length > 0 && (
        <>
          <p className="text-sm font-semibold text-navy mt-3">You will see</p>
          <ul className="mt-1 space-y-1 list-disc pl-5 text-base text-navy leading-relaxed">
            {signs.map((s, i) => (
              <li key={i}>{s}</li>
            ))}
          </ul>
        </>
      )}
      {side?.action && (
        <div className="mt-4 rounded-md bg-ep3 px-4 py-3 sm:mt-auto">
          <p className="text-sm font-semibold text-navy">Then do this</p>
          <p className="text-base font-medium text-navy mt-0.5 leading-relaxed">{side.action}</p>
        </div>
      )}
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [state, setState] = useState<"idle" | "copied" | "failed">("idle");
  return (
    <QuietButton
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setState("copied");
        } catch {
          setState("failed");
        }
        setTimeout(() => setState("idle"), 2500);
      }}
    >
      {state === "copied" ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
      {state === "copied" ? "Copied" : state === "failed" ? "Could not copy" : "Copy"}
    </QuietButton>
  );
}

interface Pocket {
  ask: string;
  line: string;
  questions: string[];
  well: string;
  wellAction: string;
  notWell: string;
  notWellAction: string;
}

/** One page, or one phone screen, to take into the room. */
function PocketCard({ card }: { card: Pocket }) {
  return (
    <div className="rounded-lg border-2 border-navy bg-white p-5 space-y-4 text-navy">
      <div>
        <p className="text-sm font-semibold">The ask</p>
        <p className="font-head font-extrabold tracking-wide text-xl leading-snug mt-1">{card.ask}</p>
      </div>
      {card.line && (
        <div>
          <p className="text-sm font-semibold">Open with</p>
          <p className="text-base leading-relaxed mt-1">&ldquo;{card.line}&rdquo;</p>
        </div>
      )}
      {card.questions.length > 0 && (
        <div>
          <p className="text-sm font-semibold">Three questions (listen 70, talk 30)</p>
          <ul className="mt-1 space-y-1 list-disc pl-5 text-base leading-relaxed">
            {card.questions.map((q, i) => (
              <li key={i}>{q}</li>
            ))}
          </ul>
        </div>
      )}
      {(card.well || card.notWell) && (
        <div>
          <p className="text-sm font-semibold">Two signals</p>
          <ul className="mt-1 space-y-1.5 text-base leading-relaxed">
            {card.well && (
              <li>
                <strong className="font-semibold">Going well:</strong> {card.well}. {card.wellAction}
              </li>
            )}
            {card.notWell && (
              <li>
                <strong className="font-semibold">Not going well:</strong> {card.notWell}. {card.notWellAction}
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
}

// When the page is printed, only the pocket card comes out.
const PRINT_CSS = `
.ss-pocket-print { display: none; }
@media print {
  body > *:not(.ss-pocket-print) { display: none !important; }
  .ss-pocket-print { display: block; max-width: 150mm; margin: 0 auto; }
  @page { margin: 16mm; }
}`;

function PrintOnly({ children }: { children: ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(
    <div className="ss-pocket-print">
      <style>{PRINT_CSS}</style>
      {children}
    </div>,
    document.body
  );
}

// ── The screen ──────────────────────────────────────────────────────────────

export function AudiencePlanner() {
  const { profile } = useProfile();
  const { draft: saved, setDraft, status, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const draft: Draft = { ...EMPTY, ...saved };
  const job = useAIJob<Plan>();

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...EMPTY, ...d, ...patch }));

  const ready = [draft.situation, draft.audience, draft.goal].every((v) => v.trim().length >= MIN_LENGTH);
  const blank = !draft.situation && !draft.audience && !draft.goal;

  const generate = async () => {
    if (!ready) return;
    const result = await job.run("planAudience", {
      situation: draft.situation.trim(),
      audience: draft.audience.trim(),
      goal: draft.goal.trim(),
      work: profile.description || undefined,
      name: profile.name || undefined,
      organisation: profile.organisation || undefined,
    });
    if (!result || !result.ask) return;
    set({ plan: result, done: [] });
    job.setData(null);
  };

  const writing = job.running && !!job.data;
  const plan: Plan | null = writing ? job.data : draft.plan;
  const finished = !job.running && !!draft.plan;

  const isDone = (key: string) => draft.done.includes(key);
  const toggle = (key: string) => setDraft((d) => ({ ...EMPTY, ...d, done: (d.done || []).includes(key) ? d.done.filter((k) => k !== key) : [...(d.done || []), key] }));
  const mark = (key: string, text: string) => (isDone(key) ? `Done: ${text}` : text);

  const applies = new Map<string, Barrier>();
  for (const b of plan?.barriers || []) {
    const found = BARRIERS.find((x) => (b?.type || "").toLowerCase().includes(x.key));
    if (found && !applies.has(found.key)) applies.set(found.key, b);
  }
  // While the barriers are still being written, the unlit ones are not yet ruled out.
  const barriersSettled = !writing || plan?.before !== undefined;
  const prepare = texts(plan?.before?.prepare);
  const questions = texts(plan?.during?.questions);
  const moves = (plan?.persuasion || []).filter((m): m is Move => !!m && !!m.action);
  const findOut = plan ? (writing ? texts(plan.gaps) : findOutList(plan)) : [];
  const principle = (m: Move) => PRINCIPLES[(m.principle || "").toLowerCase().trim()] || sentenceCase((m.principle || "").trim());

  const pocket: Pocket | null =
    finished && plan?.ask
      ? {
          ask: plan.ask,
          line: plan.opening?.line || "",
          questions: questions.slice(0, 3),
          well: (texts(plan.room?.goingWell?.signs)[0] || "").replace(/\.$/, ""),
          wellAction: "Make the ask.",
          notWell: (texts(plan.room?.notGoingWell?.signs)[0] || "").replace(/\.$/, ""),
          notWellAction: plan.room?.notGoingWell?.action || "Switch to empathy and pick the one thing they must leave with.",
        }
      : null;

  const startAgain = () => {
    if (!window.confirm("Clear this plan and start again? Your ticks and your note will be removed too. Anything saved to your Story Bank stays.")) return;
    clearDraft();
    job.reset();
  };

  return (
    <ToolShell
      toolId={TOOL}
      icon={Compass}
      idea="Before you blame the message, check the barriers. Describe the room and what you want from it, and get a game plan in the order the meeting will happen."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          <WorkField
            id="planner-situation"
            label="What is the meeting, talk or pitch?"
            hint="How long, what format, and what it is about."
            value={draft.situation}
            onChange={(situation) => set({ situation })}
            placeholder="e.g. A 20-minute slot at the hospital board to ask for funding for a pilot clinic"
            rows={4}
            maxLength={2000}
          />
          <WorkField
            id="planner-audience"
            label="Who will be there?"
            hint="Their roles, what they care about, what is on their minds."
            value={draft.audience}
            onChange={(audience) => set({ audience })}
            placeholder="e.g. Six board members, mostly finance and operations, one clinician who chairs"
            rows={3}
            maxLength={1500}
          />
          <WorkField
            id="planner-goal"
            label="What do you want to happen?"
            hint="What do you want them to think or do differently when they leave?"
            value={draft.goal}
            onChange={(goal) => set({ goal })}
            placeholder="e.g. Agreement to fund a six-month pilot starting in January"
            rows={3}
            maxLength={1000}
          />
          {blank && (
            <button
              type="button"
              onClick={() => set({ situation: EXAMPLES.meeting, audience: EXAMPLES.meetingWho, goal: EXAMPLES.meetingGoal })}
              className="min-h-10 px-1 text-sm font-medium text-navy underline underline-offset-2"
            >
              Show me an example
            </button>
          )}
          {profile.description && (
            <p className="text-sm text-muted-ink leading-relaxed">
              Your description in{" "}
              <Link href="/my-work" className="underline underline-offset-2 text-navy">
                My work
              </Link>{" "}
              is used as background.
            </p>
          )}
          <PrimaryButton className="w-full" onClick={generate} busy={job.running} disabled={!ready}>
            {draft.plan ? "Plan it again" : "Plan my approach"}
          </PrimaryButton>
          {draft.plan && !job.running && <p className="text-sm text-muted-ink">Planning again replaces the plan and clears your ticks. Your note is kept.</p>}
          {(draft.plan || !blank) && (
            <button type="button" className="text-sm font-medium text-navy underline underline-offset-2 min-h-10" onClick={startAgain}>
              Start again
            </button>
          )}
        </Panel>
      }
    >
      {job.error && <AIErrorNotice error={job.error} onRetry={generate} />}
      <CoachStatus
        stage={job.stage}
        lines={{ sending: "Reading about the room", thinking: "Working out which barriers are doing the work", writing: "Writing your game plan, in the order it will happen" }}
      />

      {plan?.ask && (
        <ResultCard
          episode={EPISODE}
          size="headline"
          label="Your ask: the reason for the meeting"
          text={plan.ask}
          writing={writing && plan.barriers === undefined}
          onText={finished ? (ask) => setDraft((d) => ({ ...EMPTY, ...d, plan: { ...(d.plan || {}), ask } })) : undefined}
          context={`The one thing to ask for, said aloud in this meeting: ${draft.situation.slice(0, 500)}. What they want to happen: ${draft.goal.slice(0, 300)}`}
        />
      )}

      {plan?.barriers !== undefined && (
        <section className="space-y-3">
          <SectionTitle note="Usually one or two are doing all the work.">The barriers between you and them</SectionTitle>
          <ul className="grid grid-cols-2 sm:grid-cols-5 gap-2">
            {BARRIERS.map((b) => {
              const lit = applies.has(b.key);
              return (
                <li
                  key={b.key}
                  className={cn("rounded-md border px-3 py-3 last:col-span-2 sm:last:col-span-1", lit ? "border-navy bg-ep3" : "border-navy/15 bg-white")}
                >
                  <p className={cn("text-base font-semibold", lit ? "text-navy" : "text-muted-ink")}>{b.label}</p>
                  <p className={cn("text-sm leading-snug mt-0.5", lit ? "text-navy" : "text-muted-ink")}>{b.hint}</p>
                  <p className={cn("flex items-center gap-1 text-sm font-semibold mt-2", lit ? "text-navy" : "text-muted-ink")}>
                    {lit && <Check className="w-4 h-4" aria-hidden />}
                    {lit ? "In play" : barriersSettled ? "Not the issue here" : ""}
                  </p>
                </li>
              );
            })}
          </ul>
          {BARRIERS.filter((b) => applies.has(b.key)).map((b) => {
            const found = applies.get(b.key);
            if (!found?.risk && !found?.move) return null;
            return (
              <div key={b.key} className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
                <h3 className="text-lg text-navy">{b.label}</h3>
                <div className="grid sm:grid-cols-2 gap-x-6 gap-y-3 mt-2">
                  {found.risk && <Block label="The risk">{found.risk}</Block>}
                  {found.move && <Block label="The move that gets round it">{found.move}</Block>}
                </div>
              </div>
            );
          })}
        </section>
      )}

      {(plan?.before || plan?.opening || plan?.during) && (
        <section className="space-y-3">
          <SectionTitle>The meeting, in the order it will happen</SectionTitle>
          <div className="grid md:grid-cols-3 gap-3 items-start">
            <Column title="Before" when="Days ahead, and on the way in">
              {plan.before?.messenger && <Block label="Who should say it">{plan.before.messenger}</Block>}
              {prepare.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-navy">Set it up</p>
                  {prepare.map((p, i) => (
                    <Tick key={i} id={`prep-${i}`} checked={isDone(`prep:${p}`)} onChange={() => toggle(`prep:${p}`)} disabled={!finished}>
                      {p}
                    </Tick>
                  ))}
                </div>
              )}
              {findOut.length > 0 && (
                <a href="#find-out" className="inline-flex items-center min-h-10 text-base font-medium text-navy underline underline-offset-2">
                  {findOut.length === 1 ? "One thing to find out first" : `${findOut.length} things to find out first`}
                </a>
              )}
            </Column>

            <Column title="Opening" when="The first minute">
              {plan.opening?.line && (
                <div>
                  <p className="text-sm font-semibold text-navy">Your first line</p>
                  <p className="mt-1 text-lg font-medium text-navy leading-relaxed">&ldquo;{plan.opening.line}&rdquo;</p>
                  {finished && (
                    <div className="mt-2">
                      <CopyButton text={plan.opening.line} />
                    </div>
                  )}
                </div>
              )}
              {plan.opening?.firstQuestion && <Block label="Then your first question">{plan.opening.firstQuestion}</Block>}
            </Column>

            <Column title="During" when="Listen 70 per cent, talk 30">
              {questions.length > 0 && (
                <div>
                  <p className="text-sm font-semibold text-navy">Questions to ask them</p>
                  <ul className="mt-1 space-y-2 list-disc pl-5 text-base text-navy leading-relaxed">
                    {questions.map((q, i) => (
                      <li key={i}>{q}</li>
                    ))}
                  </ul>
                </div>
              )}
              {plan.during?.listening && <Block label="When to stop talking">{plan.during.listening}</Block>}
              {plan.during?.whenToAsk && <Block label="When to make the ask">{plan.during.whenToAsk}</Block>}
            </Column>
          </div>
        </section>
      )}

      {plan?.room && (
        <section className="space-y-3">
          <SectionTitle>Reading the room</SectionTitle>
          <div className="grid sm:grid-cols-2 gap-3">
            <RoomCard title="If it is going well" side={plan.room.goingWell} lit />
            <RoomCard title="If it is not" side={plan.room.notGoingWell} />
          </div>
        </section>
      )}

      {moves.length > 0 && (
        <section className="space-y-3">
          <SectionTitle note="Tick each one off as you do it.">Persuasion moves</SectionTitle>
          <Panel className="divide-y divide-navy/10 py-1 sm:py-2">
            {moves.map((m, i) => (
              <div key={i} className="flex items-start justify-between gap-x-4 gap-y-1 flex-wrap sm:flex-nowrap py-1">
                <div className="min-w-0 basis-full sm:basis-auto sm:flex-1">
                  <Tick id={`move-${i}`} checked={isDone(`move:${m.action}`)} onChange={() => toggle(`move:${m.action}`)} disabled={!finished}>
                    {m.action}
                  </Tick>
                </div>
                <p className="shrink-0 pl-9 pb-2 sm:pl-0 sm:pb-0 sm:pt-2 sm:text-right">
                  {principle(m) && <span className="inline-block rounded-sm border border-navy/25 bg-ep3-light px-2 py-0.5 text-sm font-semibold text-navy">{principle(m)}</span>}
                  {WHEN[m.when || ""] && <span className="block text-sm text-muted-ink mt-1">{WHEN[m.when || ""]}</span>}
                </p>
              </div>
            ))}
          </Panel>
        </section>
      )}

      {findOut.length > 0 && (
        <section id="find-out" className="space-y-3 scroll-mt-24">
          <SectionTitle note="The plan has a [bracket] wherever one of these is missing.">Find out before the meeting</SectionTitle>
          <Panel className="divide-y divide-navy/10 py-1 sm:py-2">
            {findOut.map((g, i) => (
              <Tick key={i} id={`gap-${i}`} checked={isDone(`gap:${g}`)} onChange={() => toggle(`gap:${g}`)} disabled={!finished}>
                {g}
              </Tick>
            ))}
          </Panel>
        </section>
      )}

      {finished && plan && pocket && (
        <>
          <section className="space-y-3">
            <SectionTitle note="One page, or one phone screen, to take into the room.">Your pocket card</SectionTitle>
            <PocketCard card={pocket} />
            <QuietButton onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print the pocket card
            </QuietButton>
            <PrintOnly>
              <PocketCard card={pocket} />
            </PrintOnly>
          </section>

          <Panel>
            <WorkField
              id="planner-afterwards"
              label="Afterwards: how did it go?"
              hint="Come back after the meeting. What did they say, what worked, and what is the one thing to improve next time? It is kept with this plan."
              value={draft.afterwards}
              onChange={(afterwards) => set({ afterwards })}
              rows={4}
              maxLength={3000}
            />
          </Panel>

          <SaveButton
            tool="audience-planner"
            title={`Audience plan: ${draft.situation.trim().slice(0, 50)}`}
            data={{
              meeting: draft.situation,
              whoWillBeThere: draft.audience,
              whatYouWant: draft.goal,
              theAsk: plan.ask,
              barriers: BARRIERS.filter((b) => applies.has(b.key)).map((b) => ({ barrier: b.label, risk: applies.get(b.key)?.risk, move: applies.get(b.key)?.move })),
              before: { whoShouldSayIt: plan.before?.messenger, setItUp: prepare.map((p) => mark(`prep:${p}`, p)) },
              opening: { firstLine: plan.opening?.line, firstQuestion: plan.opening?.firstQuestion },
              during: { questions, whenToStopTalking: plan.during?.listening, whenToMakeTheAsk: plan.during?.whenToAsk },
              readingTheRoom: {
                goingWell: { signs: texts(plan.room?.goingWell?.signs), thenDoThis: plan.room?.goingWell?.action },
                notGoingWell: { signs: texts(plan.room?.notGoingWell?.signs), thenDoThis: plan.room?.notGoingWell?.action },
              },
              persuasionMoves: moves.map((m) => mark(`move:${m.action}`, `${m.action} (${principle(m)})`)),
              findOutBeforeTheMeeting: findOut.map((g) => mark(`gap:${g}`, g)),
              howItWent: draft.afterwards,
            }}
          />

          <NextStep episode={EPISODE}>
            Say your opening line and your ask out loud once before you walk in. Then spend 70 per cent of your time listening and 30 per cent talking: you learn what someone objects to only if you give them the space to say it.
          </NextStep>
        </>
      )}

      {!plan && !job.error && !job.running && (
        <Waiting episode={EPISODE} title="Your game plan will appear here">
          <p>The ask at the top, the barriers that are doing the work, then what to do before the meeting, in your opening and during it.</p>
          <p>You also get a pocket card to take into the room, and a place to note how it went.</p>
        </Waiting>
      )}
    </ToolShell>
  );
}
