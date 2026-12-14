"use client";

// Prisming: shifting the central character of the story. The participant
// describes their work, sees it through five or six other people's eyes, picks
// the most interesting person and gets an opening told from where they stand.

import { useEffect, useState } from "react";
import { Loader2, RefreshCw } from "lucide-react";
import { callAI, toAIError, type AIRequestError } from "@/lib/aiClient";
import { useDraft, useProfile } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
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
  TextField,
  ToolShell,
  UseIn,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";
import { cn } from "@/lib/utils";

const TOOL = "prisming";
const EPISODE = 2;

interface Prism {
  stakeholder?: string;
  angle?: string;
  perspective?: string;
}
interface Opening {
  stakeholder: string;
  opening: string;
  why: string;
}
interface Draft {
  description: string;
  audience: string;
  prisms: Prism[];
  chosen: number | null;
  opening: Opening | null;
}

const EMPTY: Draft = { description: "", audience: "", prisms: [], chosen: null, opening: null };

export function PrismingTool() {
  const { profile, ready: profileReady } = useProfile();
  const { draft, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const job = useAIJob<Prism[]>();
  const [fromProfile, setFromProfile] = useState(false);
  const [writing, setWriting] = useState(false);
  const [openingError, setOpeningError] = useState<AIRequestError | null>(null);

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

  const generate = async () => {
    if (draft.description.trim().length < 20) return;
    const result = await job.run("generatePrisms", { description: draft.description });
    if (!Array.isArray(result)) return;
    set({ prisms: result.filter((p) => p && p.stakeholder), chosen: null, opening: null });
    job.setData(null);
  };

  const writeOpening = async (index: number) => {
    const p = draft.prisms[index];
    if (!p?.stakeholder) return;
    setWriting(true);
    setOpeningError(null);
    try {
      const r = await callAI<{ opening: string; why: string }>("prismOpening", {
        description: draft.description,
        stakeholder: p.stakeholder,
        angle: p.angle,
        audience: draft.audience || undefined,
      });
      set({ opening: { stakeholder: p.stakeholder, opening: r.opening, why: r.why } });
    } catch (err) {
      setOpeningError(toAIError(err));
    } finally {
      setWriting(false);
    }
  };

  const streaming = job.running && Array.isArray(job.data) ? job.data : null;
  const list = streaming || draft.prisms;
  const hasResults = draft.prisms.length > 0;
  const chosen = draft.chosen !== null ? draft.prisms[draft.chosen] : null;

  return (
    <ToolShell
      toolId={TOOL}
      icon={RefreshCw}
      idea="Prisming means shifting the central character of the story. One piece of work can give you five stories instead of one."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          <WorkField
            id="prism-work"
            label="What is the work?"
            hint="A few sentences on what you do and who it touches. The more real detail you give, the more each person has to notice."
            value={draft.description}
            onChange={(description) => {
              set({ description });
              setFromProfile(false);
            }}
            example={EXAMPLES.work}
            fromProfile={fromProfile}
            rows={7}
          />
          <PrimaryButton className="w-full" onClick={generate} busy={job.running} disabled={draft.description.trim().length < 20}>
            {hasResults ? "Find other people" : "Find the people in my story"}
          </PrimaryButton>
          {hasResults && (
            <button
              type="button"
              className="text-sm font-medium text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this tool and start again? Anything saved to your Story Bank stays.")) {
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
      {job.error && <AIErrorNotice error={job.error} onRetry={generate} />}

      <CoachStatus
        stage={job.stage}
        lines={{ sending: "Reading your work", thinking: "Listing everyone it touches, directly and indirectly", writing: "Telling it from where each of them stands" }}
      />

      {!list.length && !job.running && !job.error && (
        <Waiting episode={EPISODE} title="Who else is in this story?">
          List everyone affected, directly and indirectly. Be as diverse and far-reaching as
          possible. Then pick the most interesting person on your list and tell your story from
          their point of view.
        </Waiting>
      )}

      {list.length > 0 && (
        <section className="space-y-4">
          <SectionTitle note="These are imagined voices to help you find new angles. Check anything you plan to say in public against what the people involved have told you.">
            Your work, through other people&apos;s eyes
          </SectionTitle>
          {list.map((p, i) => {
            if (!p?.stakeholder) return null;
            const isChosen = !streaming && draft.chosen === i;
            return (
              <div key={i} className={cn("rounded-lg border bg-white p-4 sm:p-5 space-y-3", isChosen ? "border-navy ring-2 ring-navy" : "border-navy/15")}>
                <div className="flex items-start gap-3">
                  <span className="ss-skew bg-ep2 w-3 h-6 shrink-0 mt-1" aria-hidden />
                  <div>
                    <h3 className="font-head font-extrabold tracking-wide text-lg sm:text-xl text-navy leading-snug">{p.stakeholder}</h3>
                    {p.angle && <p className="text-base text-navy/80 mt-1 leading-relaxed">{p.angle}</p>}
                  </div>
                </div>
                {p.perspective && <p className="text-lg text-navy leading-relaxed border-l-4 border-ep2 pl-4">{p.perspective}</p>}
                {!streaming && (
                  <QuietButton active={isChosen} onClick={() => set({ chosen: isChosen ? null : i })}>
                    {isChosen ? "This is my person" : "Tell it from here"}
                  </QuietButton>
                )}
              </div>
            );
          })}
        </section>
      )}

      {chosen && !streaming && (
        <Panel className="space-y-4">
          <SectionTitle>Open your talk as {chosen.stakeholder}</SectionTitle>
          <TextField
            id="prism-audience"
            label="Who will be listening? (optional)"
            hint="The opening is shaped for them."
            value={draft.audience}
            onChange={(audience) => set({ audience })}
            placeholder="e.g. a funding panel, a room of GPs, a school assembly"
          />
          <PrimaryButton onClick={() => writeOpening(draft.chosen as number)} busy={writing}>
            {writing && <Loader2 className="w-4 h-4 animate-spin" />}
            {draft.opening?.stakeholder === chosen.stakeholder ? "Write it again" : "Write my opening"}
          </PrimaryButton>
          {openingError && <AIErrorNotice error={openingError} onRetry={() => writeOpening(draft.chosen as number)} />}
        </Panel>
      )}

      {draft.opening && !streaming && (
        <section className="space-y-3">
          <ResultCard
            episode={EPISODE}
            label={`Your opening, told through ${draft.opening.stakeholder}`}
            text={draft.opening.opening}
            onText={(t) => set({ opening: draft.opening ? { ...draft.opening, opening: t } : null })}
            context={`The opening of a talk about this work: ${draft.description.slice(0, 800)}`}
            actions={
              <>
                <UseIn label="Use in my Content Tool plan" to="content-tool" kind="opening" text={draft.opening.opening} from="Prisming Tool" />
                <UseIn label="Check it in the Language Analyser" to="language-analyser" kind="text" text={draft.opening.opening} from="Prisming Tool" />
              </>
            }
          >
            {draft.opening.why && <p className="text-base text-navy/80 leading-relaxed">{draft.opening.why}</p>}
          </ResultCard>
        </section>
      )}

      {hasResults && !streaming && (
        <>
          <SaveButton
            tool="prism"
            title={`Prisms: ${draft.description.trim().slice(0, 60)}`}
            data={{
              input: { description: draft.description },
              result: draft.prisms,
              opening: draft.opening ? { stakeholder: draft.opening.stakeholder, opening: draft.opening.opening } : null,
            }}
          />
          <NextStep episode={EPISODE}>
            Pick the most interesting person on your list, not the most obvious one. Instead of
            always telling the patient&apos;s story, tell the story of the person who cares for the
            patient.
          </NextStep>
        </>
      )}
    </ToolShell>
  );
}
