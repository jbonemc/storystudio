"use client";

// Metaphor Generator: a workbench that shows the mapping, not only the line.
// Editorial rules: tools/metaphor-generator-v2.md (built into lib/ai/jobs/metaphor.ts).

import { useEffect, useState } from "react";
import { Lightbulb, Loader2, Shuffle } from "lucide-react";
import { callAI, toAIError, type AIRequestError } from "@/lib/aiClient";
import { useDraft, useProfile } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { SaveButton } from "@/components/portal/SaveButton";
import {
  Choice,
  CoachStatus,
  DraftNote,
  NextStep,
  Panel,
  PrimaryButton,
  QuietButton,
  ResultCard,
  SectionTitle,
  TextField,
  ToolShell,
  UseIn,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";

const TOOL = "metaphor-generator";
const EPISODE = 1;

const AUDIENCES = [
  { value: "", label: "Anyone" },
  { value: "public", label: "The public" },
  { value: "children", label: "Children" },
  { value: "decision", label: "Decision-makers" },
  { value: "specialists", label: "Specialists" },
];

interface Pair {
  inMetaphor?: string;
  inWork?: string;
}
interface Metaphor {
  id: string;
  metaphor: string;
  mapping?: Pair[];
  fit?: string;
  cultural?: boolean;
  /** Variations opened under this one by "More like this". */
  variations?: Metaphor[];
}
interface Batch {
  read?: string;
  clarify?: string;
  stock?: string[];
  culturalNote?: string;
  metaphors?: Partial<Metaphor>[];
}

interface Draft {
  description: string;
  audience: string;
  moment: string;
  read: string;
  stock: string[];
  culturalNote: string;
  metaphors: Metaphor[];
  pinned: Metaphor[];
}

const EMPTY: Draft = { description: "", audience: "", moment: "", read: "", stock: [], culturalNote: "", metaphors: [], pinned: [] };

let counter = 0;
const newId = () => `m${Date.now().toString(36)}${counter++}`;
const withIds = (list: Partial<Metaphor>[] | undefined): Metaphor[] =>
  (list || []).filter((m) => m && m.metaphor).map((m) => ({ ...m, id: m.id || newId(), metaphor: m.metaphor as string }));

/** The mapping, drawn: what each thing in the comparison stands for. */
function Mapping({ pairs }: { pairs?: Pair[] }) {
  const rows = (pairs || []).filter((p) => p && p.inMetaphor && p.inWork);
  if (!rows.length) return null;
  return (
    <div>
      <div className="grid grid-cols-[minmax(0,1fr)_2rem_minmax(0,1fr)] gap-y-2 items-center">
        <p className="text-sm font-semibold text-navy">In the metaphor</p>
        <span />
        <p className="text-sm font-semibold text-navy">In your work</p>
        {rows.map((p, i) => (
          <div key={i} className="contents">
            <p className="rounded-md bg-ep1-light px-3 py-2 text-sm sm:text-base text-navy">{p.inMetaphor}</p>
            <span className="block h-0.5 bg-navy" aria-hidden />
            <p className="rounded-md border border-navy/25 px-3 py-2 text-sm sm:text-base text-navy">
              <span className="sr-only">stands for </span>
              {p.inWork}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MetaphorGenerator() {
  const { profile, ready: profileReady } = useProfile();
  const { draft, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const job = useAIJob<Batch>();
  const [fromProfile, setFromProfile] = useState(false);
  const [answer, setAnswer] = useState("");
  const [correction, setCorrection] = useState("");
  const [correcting, setCorrecting] = useState(false);
  const [moreFor, setMoreFor] = useState<string | null>(null);
  const [moreError, setMoreError] = useState<AIRequestError | null>(null);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  // Open with "My work" already in the box.
  useEffect(() => {
    if (ready && profileReady && !draft.description && profile.description) {
      set({ description: profile.description });
      setFromProfile(true);
    }
    // Runs once, when both have loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profileReady]);

  const generate = async (extra: { clarification?: string; correction?: string } = {}) => {
    if (!draft.description.trim()) return;
    const result = await job.run("generateMetaphors", {
      description: draft.description,
      audience: draft.audience || undefined,
      zeitgeist: draft.moment || undefined,
      ...extra,
    });
    if (!result) return;
    if (result.clarify && !(result.metaphors || []).length) return; // the question is shown instead
    set({ read: result.read || "", stock: (result.stock || []).filter(Boolean), culturalNote: result.culturalNote || "", metaphors: withIds(result.metaphors) });
    job.setData(null);
    setAnswer("");
    setCorrection("");
    setCorrecting(false);
  };

  const pinnedIds = new Set(draft.pinned.map((m) => m.id));
  const togglePin = (m: Metaphor) =>
    setDraft((d) => ({
      ...d,
      pinned: d.pinned.some((x) => x.id === m.id) ? d.pinned.filter((x) => x.id !== m.id) : [...d.pinned, { ...m, variations: undefined }],
    }));

  /** Changes one metaphor's wording wherever it appears (batch, variations, shortlist). */
  const reword = (id: string, text: string) =>
    setDraft((d) => {
      const fix = (m: Metaphor): Metaphor => ({
        ...(m.id === id ? { ...m, metaphor: text } : m),
        variations: m.variations?.map(fix),
      });
      return { ...d, metaphors: d.metaphors.map(fix), pinned: d.pinned.map(fix) };
    });

  const more = async (m: Metaphor) => {
    setMoreFor(m.id);
    setMoreError(null);
    try {
      const extra = await callAI<Partial<Metaphor>[]>("moreMetaphors", { description: draft.description, metaphor: m.metaphor });
      setDraft((d) => ({ ...d, metaphors: d.metaphors.map((x) => (x.id === m.id ? { ...x, variations: withIds(extra) } : x)) }));
    } catch (err) {
      setMoreError(toAIError(err));
    } finally {
      setMoreFor(null);
    }
  };

  const card = (m: Metaphor, opts: { parent?: boolean; writing?: boolean } = {}) => (
    <ResultCard
      key={m.id}
      episode={EPISODE}
      text={m.metaphor}
      onText={opts.writing ? undefined : (t) => reword(m.id, t)}
      label={m.cultural ? `Built around: ${draft.moment || "your cultural moment"}` : undefined}
      pinned={pinnedIds.has(m.id)}
      onPin={opts.writing ? undefined : () => togglePin(m)}
      context={`A metaphor for explaining this: ${draft.description.slice(0, 800)}`}
      writing={opts.writing}
      actions={
        <>
          {opts.parent && (
            <QuietButton onClick={() => more(m)} disabled={moreFor !== null}>
              {moreFor === m.id ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shuffle className="w-4 h-4" />}
              More like this
            </QuietButton>
          )}
          <UseIn label="Use in my Content Tool plan" to="content-tool" kind="metaphor" text={m.metaphor} from="Metaphor Generator" />
          <UseIn label="Check it in the Language Analyser" to="language-analyser" kind="text" text={m.metaphor} from="Metaphor Generator" />
        </>
      }
    >
      <Mapping pairs={m.mapping} />
      {m.fit && <p className="text-base text-navy/80 mt-3 leading-relaxed">{m.fit}</p>}
    </ResultCard>
  );

  const streaming = job.running ? job.data : null;
  const question = !job.running && job.data?.clarify && !(job.data.metaphors || []).length ? job.data.clarify : "";
  const hasResults = draft.metaphors.length > 0;

  return (
    <ToolShell
      toolId={TOOL}
      icon={Lightbulb}
      idea="A good metaphor works the way the real thing works. Find one, and see exactly what stands for what."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          <WorkField
            id="metaphor-what"
            label="What part of your work is hardest to explain?"
            hint="The process, mechanism or idea people get stuck on. A few sentences is plenty."
            value={draft.description}
            onChange={(description) => {
              set({ description });
              setFromProfile(false);
            }}
            example={EXAMPLES.metaphor}
            fromProfile={fromProfile}
            rows={7}
          />
          <Choice label="Who is it for? (optional)" value={draft.audience} options={AUDIENCES} onChange={(audience) => set({ audience })} />
          <TextField
            id="metaphor-moment"
            label="Something people are talking about (optional)"
            hint="A programme, a meme, a news story. One of the six will be built around it."
            value={draft.moment}
            onChange={(moment) => set({ moment })}
            placeholder="e.g. the new series everyone is watching"
          />
          <PrimaryButton className="w-full" onClick={() => generate()} busy={job.running} disabled={!draft.description.trim()}>
            {hasResults ? "Find six more" : "Find metaphors"}
          </PrimaryButton>
          {(hasResults || draft.pinned.length > 0) && (
            <button
              type="button"
              className="text-sm font-semibold text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this tool and start again? Your pinned metaphors will be removed too. Anything saved to your Story Bank stays.")) {
                  clearDraft();
                  job.reset();
                }
              }}
            >
              Start again
            </button>
          )}
        </Panel>
      }
    >
      {job.error && <AIErrorNotice error={job.error} onRetry={() => generate()} />}

      {draft.pinned.length > 0 && (
        <section className="space-y-3">
          <SectionTitle note="Pinned metaphors stay here when you ask for a new batch.">Your shortlist</SectionTitle>
          {draft.pinned.map((m) => card(m))}
          <SaveButton
            tool="metaphor"
            title={`Metaphors: ${draft.description.trim().slice(0, 60)}`}
            data={{ explaining: draft.description, shortlist: draft.pinned.map((m) => ({ metaphor: m.metaphor, mapping: m.mapping, fit: m.fit })) }}
            label="Save my shortlist to the Story Bank"
          />
        </section>
      )}

      <CoachStatus
        stage={job.stage}
        lines={{ sending: "Reading what you find hard to explain", thinking: "Trying out comparisons and throwing away the weak ones", writing: "Writing up the ones that survived" }}
      />

      {question && (
        <Panel className="space-y-3">
          <p className="text-sm font-semibold text-navy">One question before I start</p>
          <p className="text-lg text-navy leading-relaxed">{question}</p>
          <TextField id="metaphor-clarify" label="Your answer" value={answer} onChange={setAnswer} />
          <PrimaryButton onClick={() => generate({ clarification: answer })} disabled={!answer.trim()}>
            Find metaphors
          </PrimaryButton>
        </Panel>
      )}

      {streaming && (
        <section className="space-y-4">
          {streaming.read && <p className="text-base text-navy">I read this as {streaming.read.replace(/^I read this as\s*/i, "").replace(/\.$/, "")}.</p>}
          {withIds(streaming.metaphors).map((m, i, all) => card(m, { writing: i === all.length - 1 }))}
        </section>
      )}

      {!streaming && hasResults && (
        <section className="space-y-4">
          <SectionTitle note="Pin the ones worth keeping.">Six ways to say it</SectionTitle>
          {draft.read && (
            <div className="rounded-md border border-navy/15 px-4 py-3 space-y-2">
              <p className="text-base text-navy">
                I read this as <strong>{draft.read.replace(/^I read this as\s*/i, "").replace(/\.$/, "")}</strong>.{" "}
                {!correcting && (
                  <button type="button" className="underline underline-offset-2 font-semibold" onClick={() => setCorrecting(true)}>
                    Not quite?
                  </button>
                )}
              </p>
              {correcting && (
                <div className="flex gap-2 flex-wrap items-end">
                  <div className="flex-1 min-w-48">
                    <TextField id="metaphor-correct" label="What is it really?" value={correction} onChange={setCorrection} placeholder="e.g. it is about timing, not size" />
                  </div>
                  <PrimaryButton onClick={() => generate({ correction })} disabled={!correction.trim()} busy={job.running}>
                    Try again
                  </PrimaryButton>
                </div>
              )}
            </div>
          )}
          {draft.culturalNote && <p className="text-base text-navy rounded-md bg-ep1-light px-4 py-3">{draft.culturalNote}</p>}
          {moreError && <AIErrorNotice error={moreError} />}
          {draft.metaphors.map((m) => (
            <div key={m.id} className="space-y-3">
              {card(m, { parent: true })}
              {m.variations && m.variations.length > 0 && (
                <div className="ml-4 sm:ml-8 pl-4 border-l-4 border-ep1 space-y-3">
                  <p className="text-sm font-semibold text-navy">Variations on the one above</p>
                  {m.variations.map((v) => card(v))}
                </div>
              )}
            </div>
          ))}
          {draft.stock?.length > 0 && (
            <div className="rounded-md border border-navy/15 px-4 py-3">
              <p className="text-sm font-semibold text-navy">Already in common use for this topic</p>
              <p className="text-base text-navy/80 mt-1 leading-relaxed">
                {draft.stock.join(". ")}. These are fine to know, but your audience may have heard
                them, so the six above steer away from them.
              </p>
            </div>
          )}
          <NextStep episode={EPISODE}>
            Say your favourite out loud to someone who does not know your work. If they can say it
            back to you, keep it. If they ask how the comparison works, try the next one.
          </NextStep>
        </section>
      )}

      {!streaming && !hasResults && !question && !job.error && !job.running && (
        <Waiting episode={EPISODE} title="Your metaphors will appear here">
          <p>
            Six different comparisons, each with the mapping drawn out: what in the metaphor stands
            for what in your work.
          </p>
          <p>Pin the ones you like and they stay put while you ask for more.</p>
        </Waiting>
      )}
    </ToolShell>
  );
}
