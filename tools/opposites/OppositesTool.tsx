"use client";

// Opposites Device: the flip. What the audience expects on one side, its
// opposite on the other, then the next sentence that takes the room from the
// surprise to the real point. The prompt is in lib/ai/jobs/ideas.ts.

import { useEffect, useState } from "react";
import { FlipHorizontal, Pencil } from "lucide-react";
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
  ToolShell,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";

const TOOL = "opposites";
const EPISODE = 1;
const MIN_CHARS = 20;

interface Opposite {
  id: string;
  /** The opposite itself, written to be said out loud. */
  line: string;
  /** "The opposite of ...": which part of the usual message is flipped. */
  oppositeOf?: string;
  /** The part of the usual message the audience expects to hear. */
  expected?: string;
  /** The sentence said straight after, which reaches the real point. */
  next?: string;
  tone?: string;
  /** The true point under the joke. The key name is the one the prompt uses. */
  lands?: string;
  care?: string;
}

/** What the job sends back. While it streams, any field may be missing. */
interface Batch {
  usualMessage?: string;
  opposites?: Partial<Opposite>[];
  tip?: string;
}

interface Draft {
  description: string;
  usualMessage: string;
  tip: string;
  opposites: Opposite[];
  pinned: Opposite[];
}

const EMPTY: Draft = { description: "", usualMessage: "", tip: "", opposites: [], pinned: [] };

let counter = 0;
const newId = () => `o${Date.now().toString(36)}${counter++}`;
const withIds = (list: Partial<Opposite>[] | undefined): Opposite[] =>
  (list || []).filter((o) => o && o.line).map((o) => ({ ...o, id: o.id || newId(), line: o.line as string }));

const isSincere = (tone?: string) => (tone || "").toLowerCase().includes("sincere");

/** The pair as it is kept in the Story Bank, with plain key names. */
const forBank = (o: Opposite) => ({
  flips: o.oppositeOf || "",
  expected: o.expected || "",
  opposite: o.line,
  nextSentence: o.next || "",
  tone: o.tone ? (isSincere(o.tone) ? "Sincere" : "Comic") : "",
  realPoint: o.lands || "",
  handleWithCare: o.care || "",
});

/** The next sentence, which the participant can put into their own words. */
function NextSentence({ text, onText }: { text: string; onText: (t: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [value, setValue] = useState(text);
  return (
    <div className="rounded-md bg-white border border-navy/15 p-4">
      <p className="text-sm font-semibold text-navy">Then say this, to take them to your real point</p>
      {editing ? (
        <div className="space-y-2 mt-2">
          <textarea
            value={value}
            onChange={(e) => setValue(e.target.value)}
            rows={Math.max(3, Math.ceil(value.length / 50))}
            autoFocus
            aria-label="Edit the next sentence"
            className="w-full rounded-md border border-navy/40 bg-white px-3 py-2.5 text-base text-navy leading-relaxed focus-visible:outline-2 focus-visible:outline-navy"
          />
          <div className="flex gap-2 flex-wrap">
            <PrimaryButton
              onClick={() => {
                if (value.trim()) onText(value.trim());
                setEditing(false);
              }}
            >
              Keep my wording
            </PrimaryButton>
            <QuietButton onClick={() => setEditing(false)}>Cancel</QuietButton>
          </div>
        </div>
      ) : (
        <>
          <p className="text-base sm:text-lg text-navy leading-relaxed mt-1.5">{text}</p>
          <QuietButton
            className="mt-3"
            onClick={() => {
              setValue(text);
              setEditing(true);
            }}
          >
            <Pencil className="w-4 h-4" /> Edit the next sentence
          </QuietButton>
        </>
      )}
    </div>
  );
}

export function OppositesTool() {
  const { profile, ready: profileReady } = useProfile();
  const { draft, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const job = useAIJob<Batch>();
  const [fromProfile, setFromProfile] = useState(false);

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

  const longEnough = draft.description.trim().length >= MIN_CHARS;

  const generate = async () => {
    if (!longEnough) return;
    const result = await job.run("generateOpposites", { description: draft.description });
    if (!result) return;
    set({ usualMessage: result.usualMessage || "", tip: result.tip || "", opposites: withIds(result.opposites) });
    job.setData(null);
  };

  const pinnedIds = new Set(draft.pinned.map((o) => o.id));
  const togglePin = (o: Opposite) =>
    setDraft((d) => ({
      ...d,
      pinned: d.pinned.some((x) => x.id === o.id) ? d.pinned.filter((x) => x.id !== o.id) : [...d.pinned, o],
    }));

  /** Changes one opposite wherever it appears (the four and the shortlist). */
  const change = (id: string, patch: Partial<Opposite>) =>
    setDraft((d) => {
      const fix = (o: Opposite) => (o.id === id ? { ...o, ...patch } : o);
      return { ...d, opposites: d.opposites.map(fix), pinned: d.pinned.map(fix) };
    });

  const pair = (o: Opposite, usualMessage: string, writing = false) => {
    const expected = o.expected || usualMessage;
    return (
      <div key={o.id} className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] items-stretch">
        <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
          <p className="text-sm font-semibold text-muted-ink">What your audience expects you to say</p>
          {expected && <p className="text-base text-muted-ink leading-relaxed mt-2">{expected}</p>}
        </div>

        <ResultCard
          episode={EPISODE}
          className="bg-ep1"
          text={o.line}
          onText={writing ? undefined : (line) => change(o.id, { line })}
          quote
          label={
            <span className="flex items-center gap-2 flex-wrap">
              <span>{o.oppositeOf || "The opposite"}</span>
              {o.tone && !writing && (
                <span className="inline-flex items-center rounded-md border border-navy bg-white px-2 py-0.5 text-sm font-semibold text-navy">
                  {isSincere(o.tone) ? "Sincere" : "Comic"}
                </span>
              )}
            </span>
          }
          pinned={pinnedIds.has(o.id)}
          onPin={writing ? undefined : () => togglePin(o)}
          context={`An opening line for a talk that says the exact opposite of what the audience expects, with the irony impossible to miss. The message the audience expects is: ${expected.slice(0, 400)}`}
          writing={writing}
          actions={
            o.next ? (
              <SaveButton
                key={o.id}
                tool="opening"
                title={`Opening: ${o.line.slice(0, 60)}`}
                data={{ opening: `${o.line} ${o.next}`, from: "Opposites Device", ...forBank(o) }}
                label="Make this my opening"
              />
            ) : undefined
          }
        >
          <div className="space-y-3">
            {o.care && (
              <div className="rounded-md bg-navy px-4 py-3">
                <p className="text-sm font-semibold text-white">Handle with care</p>
                <p className="text-base text-white leading-relaxed mt-0.5">{o.care}</p>
              </div>
            )}
            {o.next && (writing ? (
              <div className="rounded-md bg-white border border-navy/15 p-4">
                <p className="text-sm font-semibold text-navy">Then say this, to take them to your real point</p>
                <p className="text-base sm:text-lg text-navy leading-relaxed mt-1.5">{o.next}</p>
              </div>
            ) : (
              <NextSentence text={o.next} onText={(next) => change(o.id, { next })} />
            ))}
            {o.lands && !writing && (
              <p className="text-base text-navy leading-relaxed">
                <strong className="font-semibold">The real point underneath:</strong> {o.lands}
              </p>
            )}
          </div>
        </ResultCard>
      </div>
    );
  };

  const streaming = job.running ? job.data : null;
  const streamed = withIds(streaming?.opposites);
  const hasResults = draft.opposites.length > 0;
  const fresh = draft.opposites.filter((o) => !pinnedIds.has(o.id));

  return (
    <ToolShell
      toolId={TOOL}
      icon={FlipHorizontal}
      idea="Open by saying the opposite of what the audience expects. Used carefully, with irony, satire, or provocation, this immediately wakes up a room."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          <WorkField
            id="opposites-what"
            label="How do you usually describe your work?"
            hint="Write it the way you normally would, at a conference or to a colleague, including the message you usually end on. That is what gets flipped."
            value={draft.description}
            onChange={(description) => {
              set({ description });
              setFromProfile(false);
            }}
            example={EXAMPLES.opposites}
            fromProfile={fromProfile}
            rows={7}
            maxLength={2500}
          />
          {!longEnough && draft.description.trim().length > 0 && (
            <p className="text-sm text-muted-ink">A little more, please: at least a full sentence.</p>
          )}
          <PrimaryButton className="w-full" onClick={generate} busy={job.running} disabled={!longEnough}>
            {hasResults ? "Find four more" : "Find the opposites"}
          </PrimaryButton>
          {(hasResults || draft.pinned.length > 0) && (
            <button
              type="button"
              className="text-sm font-medium text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this tool and start again? Your pinned opposites will be removed too. Anything saved to your Story Bank stays.")) {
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

      {draft.pinned.length > 0 && (
        <section className="space-y-4">
          <SectionTitle note="Pinned opposites stay here when you ask for four more.">Your shortlist</SectionTitle>
          {draft.pinned.map((o) => pair(o, draft.usualMessage))}
        </section>
      )}

      <CoachStatus
        stage={job.stage}
        lines={{
          sending: "Reading how you usually put it",
          thinking: "Working out what your audience expects to hear",
          writing: "Turning it upside down, one part at a time",
        }}
      />

      {streaming && (
        <section className="space-y-4">
          {streaming.usualMessage && (
            <p className="text-base text-navy leading-relaxed">
              <strong className="font-semibold">The message your audience expects:</strong> {streaming.usualMessage}
            </p>
          )}
          {streamed.map((o, i) => pair(o, streaming.usualMessage || "", i === streamed.length - 1))}
        </section>
      )}

      {!streaming && hasResults && (
        <section className="space-y-4">
          <SectionTitle note="Each one flips a different part of your message.">Four opposites to try</SectionTitle>
          {draft.usualMessage && (
            <div className="rounded-md border border-navy/15 px-4 py-3">
              <p className="text-sm font-semibold text-navy">The message your audience expects from you</p>
              <p className="text-base text-muted-ink leading-relaxed mt-1">{draft.usualMessage}</p>
            </div>
          )}
          <p className="text-base text-navy leading-relaxed">
            Choose by the room you will be in. <strong className="font-semibold">Comic</strong> needs
            a room that will laugh with you. <strong className="font-semibold">Sincere</strong> works
            where a joke would be out of place.
          </p>
          {fresh.map((o) => pair(o, draft.usualMessage))}
          {fresh.length === 0 && <p className="text-base text-navy">All four are in your shortlist above.</p>}
          {draft.tip && <p className="text-base text-navy rounded-md bg-ep1-light px-4 py-3 leading-relaxed">{draft.tip}</p>}
          <NextStep episode={EPISODE}>
            Say the opposite and its next sentence out loud, together, to one person before you try
            them on a room. It is risky, so watch their face: if they are not sure you are joking,
            push the opposite further until nobody could miss the irony.
          </NextStep>
          <SaveButton
            tool="opposites"
            title={draft.description.trim().slice(0, 60)}
            data={{
              usualDescription: draft.description,
              usualMessage: draft.usualMessage,
              opposites: draft.opposites.map(forBank),
              shortlist: draft.pinned.map(forBank),
            }}
            label="Save all of these to the Story Bank"
          />
        </section>
      )}

      {!streaming && !hasResults && draft.pinned.length === 0 && !job.error && !job.running && (
        <Waiting episode={EPISODE} title="Your opposites will appear here">
          <p>
            What is the standard, predictable way that people typically talk about it? Now... what is
            the opposite of that?
          </p>
          <p>
            You will get four opposites, each flipping a different part of your message, each with
            the next sentence that takes your audience from the surprising line to your real point.
          </p>
        </Waiting>
      )}
    </ToolShell>
  );
}
