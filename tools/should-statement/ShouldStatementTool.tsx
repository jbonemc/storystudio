"use client";

// Should Statement Builder: one sentence, treated like a headline. Every
// statement, and the participant's own draft, is shown with the same four
// checks from the course definition. The prompt is in lib/ai/jobs/ideas.ts.

import { useEffect, useState } from "react";
import { Check, Copy, Loader2, Printer, Scale, X } from "lucide-react";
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
  Slant,
  TextField,
  ToolShell,
  UseIn,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";

const TOOL = "should-statement";
const EPISODE = 2;
const MIN_CHARS = 20;
const OWN_ID = "own";

// ── The four checks ─────────────────────────────────────────────────────────

const CHECKS = [
  { key: "world", label: "A claim about the world" },
  { key: "noMethods", label: "No technology or methods" },
  { key: "short", label: "Short enough to say after your name" },
  { key: "injustice", label: "Names an injustice" },
] as const;

type CheckKey = (typeof CHECKS)[number]["key"];
interface CheckResult {
  pass?: boolean;
  why?: string;
}
type Checks = Partial<Record<CheckKey, CheckResult>>;

/** True once all four checks have an answer. */
const complete = (c?: Checks): c is Checks => !!c && CHECKS.every((k) => typeof c[k.key]?.pass === "boolean");

function CheckList({ checks }: { checks: Checks }) {
  const missed = CHECKS.filter((k) => checks[k.key]?.pass === false).length;
  return (
    <div>
      <p className="text-sm font-semibold text-navy">
        {missed === 0 ? "Passes all four checks" : `Misses ${missed} of the four checks`}
      </p>
      <ul className="mt-2 grid gap-2 sm:grid-cols-2">
        {CHECKS.map((k) => {
          const pass = checks[k.key]?.pass !== false;
          const why = checks[k.key]?.why;
          return (
            <li key={k.key} className={pass ? "flex items-start gap-2.5" : "flex items-start gap-2.5 sm:col-span-2 rounded-md border border-navy bg-white p-3"}>
              <span
                className={
                  pass
                    ? "shrink-0 mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-md bg-ep2 text-navy"
                    : "shrink-0 mt-0.5 inline-flex items-center justify-center w-6 h-6 rounded-md bg-navy text-white"
                }
                aria-hidden
              >
                {pass ? <Check className="w-4 h-4" strokeWidth={3} /> : <X className="w-4 h-4" strokeWidth={3} />}
              </span>
              <span className="text-base text-navy leading-snug">
                <span className="sr-only">{pass ? "Passes: " : "Misses: "}</span>
                <span className={pass ? "" : "font-semibold"}>
                  {pass ? k.label : `Misses: ${k.label.charAt(0).toLowerCase()}${k.label.slice(1)}`}
                </span>
                {!pass && why && <span className="block mt-0.5">{why}</span>}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

// ── Data ────────────────────────────────────────────────────────────────────

interface Statement {
  id: string;
  statement: string;
  /** The feeling it creates. */
  note?: string;
  checks?: Checks;
  /** The coach's reworking of the participant's own draft. */
  fromDraft?: boolean;
  /** For the participant's own draft: what is already good about it. */
  works?: string;
}

/** What the job sends back. While it streams, any field may be missing. */
interface Batch {
  draftCheck?: { checks?: Checks; works?: string };
  statements?: Partial<Statement>[];
}

interface Draft {
  description: string;
  ownDraft: string;
  name: string;
  organisation: string;
  /** Their own draft as it was tested. */
  own: Statement | null;
  statements: Statement[];
  chosen: Statement | null;
}

const EMPTY: Draft = { description: "", ownDraft: "", name: "", organisation: "", own: null, statements: [], chosen: null };

let counter = 0;
const newId = () => `s${Date.now().toString(36)}${counter++}`;
const withIds = (list: Partial<Statement>[] | undefined): Statement[] =>
  (list || []).filter((s) => s && s.statement).map((s) => ({ ...s, id: s.id || newId(), statement: s.statement as string }));

// Common opening words that read naturally in lower case after "I believe that".
// Anything else (names, places, acronyms) keeps its capital letter.
const LOWERCASE_STARTERS = new Set([
  "no", "nobody", "we", "every", "everyone", "all", "our", "people", "the",
  "a", "an", "children", "patients", "it", "there", "nothing", "anyone",
  "families", "parents", "kids", "women", "men", "everybody", "communities",
  "young", "older", "doctors", "nurses", "researchers", "society", "you", "when", "if",
]);

/** Fits a statement into the sentence "I believe that ...". */
function forFormula(statement: string) {
  const s = statement.trim().replace(/^["'“‘]+|["'”’]+$/g, "").replace(/[.!]+$/, "");
  const first = s.split(/\s+/)[0] ?? "";
  return LOWERCASE_STARTERS.has(first.toLowerCase()) ? s.charAt(0).toLowerCase() + s.slice(1) : s;
}

// Printing shows the card and nothing else.
const PRINT_CSS = `
@media print {
  @page { margin: 15mm; }
  html, body { height: 100% !important; overflow: hidden !important; background: #fff !important; }
  body * { visibility: hidden !important; }
  .ss-keep-card, .ss-keep-card * { visibility: visible !important; }
  .ss-keep-card {
    position: fixed !important;
    left: 0; top: 0; width: 100%;
    -webkit-print-color-adjust: exact; print-color-adjust: exact;
  }
}`;

// ── The screen ──────────────────────────────────────────────────────────────

export function ShouldStatementTool() {
  const { profile, ready: profileReady } = useProfile();
  const { draft, setDraft, status, ready, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const job = useAIJob<Batch>();
  const [fromProfile, setFromProfile] = useState(false);
  const [sentDraft, setSentDraft] = useState("");
  const [checking, setChecking] = useState<string | null>(null);
  const [checkError, setCheckError] = useState<AIRequestError | null>(null);
  const [copied, setCopied] = useState(false);
  const [copyProblem, setCopyProblem] = useState("");

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  // Open with "My work", name and organisation already filled in.
  useEffect(() => {
    if (!ready || !profileReady) return;
    const patch: Partial<Draft> = {};
    if (!draft.description && profile.description) {
      patch.description = profile.description;
      setFromProfile(true);
    }
    if (!draft.name && profile.name) patch.name = profile.name;
    if (!draft.organisation && profile.organisation) patch.organisation = profile.organisation;
    if (Object.keys(patch).length) set(patch);
    // Runs once, when both have loaded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, profileReady]);

  const longEnough = draft.description.trim().length >= MIN_CHARS;

  const generate = async () => {
    if (!longEnough) return;
    const sent = draft.ownDraft.trim();
    setSentDraft(sent);
    const result = await job.run("shouldStatementCoach", { description: draft.description, draft: sent || undefined });
    if (!result) return;
    set({
      own: sent ? { id: OWN_ID, statement: sent, checks: result.draftCheck?.checks, works: result.draftCheck?.works } : null,
      statements: withIds(result.statements),
    });
    job.setData(null);
  };

  /** Applies a change to one statement wherever it is held. */
  const change = (id: string, patch: Partial<Statement>) =>
    setDraft((d) => {
      const fix = (s: Statement) => (s.id === id ? { ...s, ...patch } : s);
      return {
        ...d,
        own: d.own ? fix(d.own) : null,
        statements: d.statements.map(fix),
        chosen: d.chosen ? fix(d.chosen) : null,
        ownDraft: id === OWN_ID && patch.statement ? patch.statement : d.ownDraft,
      };
    });

  // New wording has not been tested, so the old ticks come off.
  const reword = (id: string, statement: string) => change(id, { statement, checks: undefined });

  const recheck = async (s: Statement) => {
    setChecking(s.id);
    setCheckError(null);
    try {
      const res = await callAI<{ checks?: Checks }>("shouldStatementCoach", { description: draft.description, draft: s.statement, checkOnly: true });
      if (!complete(res?.checks)) throw new Error("The checks came back incomplete. Please try again.");
      change(s.id, { checks: res.checks });
    } catch (err) {
      setCheckError(toAIError(err));
    } finally {
      setChecking(null);
    }
  };

  const choose = (s: Statement) => set({ chosen: draft.chosen?.id === s.id ? null : s });

  const card = (s: Statement, opts: { writing?: boolean; own?: boolean } = {}) => {
    const isChosen = draft.chosen?.id === s.id;
    return (
      <ResultCard
        key={s.id}
        episode={EPISODE}
        size="headline"
        text={s.statement}
        onText={opts.writing ? undefined : (t) => reword(s.id, t)}
        label={opts.own ? "Your own draft" : s.fromDraft ? "Your draft, reworked" : isChosen ? "The one you chose" : undefined}
        pinned={isChosen}
        context="A Should Statement: one sentence, a claim about the world that names an injustice, with no technology or methods in it, short enough to say straight after your name."
        writing={opts.writing}
        actions={
          <>
            <QuietButton active={isChosen} aria-pressed={isChosen} onClick={() => choose(s)}>
              {isChosen ? <Check className="w-4 h-4" /> : null}
              {isChosen ? "In my introduction" : "Put it in my introduction"}
            </QuietButton>
            <UseIn label="Use in my Content Tool plan" to="content-tool" kind="should-statement" text={s.statement} from="Should Statement Builder" />
          </>
        }
      >
        <div className="space-y-4">
          {s.note && <p className="text-base sm:text-lg text-navy leading-relaxed">{s.note}</p>}
          {opts.own && s.works && (
            <p className="text-base text-navy leading-relaxed">
              <strong className="font-semibold">What already works:</strong> {s.works}
            </p>
          )}
          {!opts.writing &&
            (complete(s.checks) ? (
              <CheckList checks={s.checks} />
            ) : (
              <div className="rounded-md border border-navy/25 bg-white p-3 flex items-center justify-between gap-3 flex-wrap">
                <p className="text-base text-navy">This wording has not been through the four checks yet.</p>
                <QuietButton onClick={() => recheck(s)} disabled={checking !== null}>
                  {checking === s.id && <Loader2 className="w-4 h-4 animate-spin" />}
                  Check this wording
                </QuietButton>
              </div>
            ))}
        </div>
      </ResultCard>
    );
  };

  const streaming = job.running ? job.data : null;
  const streamed = withIds(streaming?.statements);
  const hasResults = draft.statements.length > 0 || !!draft.own;
  const chosen = draft.chosen;
  const name = draft.name.trim();
  const organisation = draft.organisation.trim();
  const introduction = chosen
    ? `My name is ${name || "[your name]"} and I believe that ${forFormula(chosen.statement)}. I work for ${organisation || "[your organisation]"}.`
    : "";

  const copyIntroduction = async () => {
    setCopyProblem("");
    try {
      await navigator.clipboard.writeText(introduction);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopyProblem("Could not copy. Select the text and copy it yourself.");
    }
  };

  return (
    <ToolShell
      toolId={TOOL}
      icon={Scale}
      idea="A Should Statement is one sentence that captures what your work is ultimately fighting for. It names the problem, it reveals your values and it creates an emotional response, all at once."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          <WorkField
            id="should-work"
            label="What is your work about?"
            hint="A few plain sentences. Who is it for, and what is going wrong for them today?"
            value={draft.description}
            onChange={(description) => {
              set({ description });
              setFromProfile(false);
            }}
            example={EXAMPLES.work}
            fromProfile={fromProfile}
            rows={6}
            maxLength={2500}
          />
          <WorkField
            id="should-own"
            label="Your own draft (optional)"
            hint="Had a go already? It goes through the same four checks as the others."
            value={draft.ownDraft}
            onChange={(ownDraft) => set({ ownDraft })}
            example={EXAMPLES.shouldStatement}
            rows={2}
            maxLength={400}
          />
          {!longEnough && draft.description.trim().length > 0 && (
            <p className="text-sm text-muted-ink">A little more about your work, please: at least a full sentence.</p>
          )}
          <PrimaryButton className="w-full" onClick={generate} busy={job.running} disabled={!longEnough}>
            {hasResults ? "Build five more" : "Build Should Statements"}
          </PrimaryButton>
          {(hasResults || chosen) && (
            <button
              type="button"
              className="text-sm font-medium text-navy underline underline-offset-2 min-h-10"
              onClick={() => {
                if (window.confirm("Clear this tool and start again? The statement you chose will be removed too. Anything saved to your Story Bank stays.")) {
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

      {chosen && (
        <section className="space-y-4">
          <SectionTitle>Try it out loud</SectionTitle>
          <div className="grid gap-3 sm:grid-cols-2">
            <TextField id="should-name" label="Your name" value={draft.name} onChange={(v) => set({ name: v })} />
            <TextField id="should-org" label="Your organisation" value={draft.organisation} onChange={(v) => set({ organisation: v })} />
          </div>

          <style>{PRINT_CSS}</style>
          <div className="ss-keep-card rounded-lg border-2 border-navy bg-white overflow-hidden">
            <div className="bg-ep2 px-5 sm:px-8 py-3 flex items-center gap-3">
              <Slant className="bg-navy w-3 h-6 shrink-0" />
              <p className="font-head font-extrabold tracking-wide text-navy text-base">My introduction</p>
            </div>
            <div className="px-5 sm:px-8 py-6 sm:py-8">
              <p className="text-lg sm:text-xl text-navy leading-relaxed">My name is {name || "[your name]"} and I believe that</p>
              <p className="font-head font-extrabold tracking-wide text-navy text-2xl sm:text-4xl leading-snug my-3">
                {forFormula(chosen.statement)}.
              </p>
              <p className="text-lg sm:text-xl text-navy leading-relaxed">I work for {organisation || "[your organisation]"}.</p>
            </div>
          </div>
          {(!name || !organisation) && (
            <p className="text-base text-navy">Add your name and organisation above and the card is complete.</p>
          )}

          <div className="flex items-center gap-2 flex-wrap">
            <QuietButton onClick={copyIntroduction}>
              {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
              {copied ? "Copied" : "Copy my introduction"}
            </QuietButton>
            <QuietButton onClick={() => window.print()}>
              <Printer className="w-4 h-4" /> Print this card
            </QuietButton>
            <UseIn label="Use in my Content Tool plan" to="content-tool" kind="should-statement" text={chosen.statement} from="Should Statement Builder" />
            <SaveButton
              key={chosen.id}
              tool="should-statement"
              title={chosen.statement.slice(0, 60)}
              data={{
                shouldStatement: chosen.statement,
                introduction,
                work: draft.description,
                ownDraft: draft.own?.statement || "",
                otherOptions: draft.statements.filter((s) => s.id !== chosen.id).map((s) => s.statement),
              }}
            />
          </div>
          {copyProblem && <p className="text-sm text-red-800">{copyProblem}</p>}

          <NextStep episode={EPISODE}>
            Say it out loud three times. If it feels awkward in your mouth, change the words until it
            sounds like you. Then use it to open: it tells the room why any of this matters before
            you ask them to care about the detail.
          </NextStep>
        </section>
      )}

      <CoachStatus
        stage={job.stage}
        lines={{
          sending: "Reading about your work",
          thinking: "Looking for what your work is fighting for",
          writing: "Writing each one and putting it through the four checks",
        }}
      />

      {checkError && <AIErrorNotice error={checkError} />}

      {streaming && (
        <section className="space-y-4">
          {sentDraft && streaming.draftCheck && (
            <ResultCard episode={EPISODE} size="headline" text={sentDraft} label="Your own draft" writing>
              <div className="space-y-4">
                {streaming.draftCheck.works && (
                  <p className="text-base text-navy leading-relaxed">
                    <strong className="font-semibold">What already works:</strong> {streaming.draftCheck.works}
                  </p>
                )}
                {complete(streaming.draftCheck.checks) && <CheckList checks={streaming.draftCheck.checks} />}
              </div>
            </ResultCard>
          )}
          {streamed.map((s, i) => card(s, { writing: i === streamed.length - 1 }))}
        </section>
      )}

      {!streaming && hasResults && (
        <section className="space-y-4">
          {draft.own && (
            <>
              <SectionTitle note="The same four checks as every other statement.">Your draft, tested</SectionTitle>
              {card(draft.own, { own: true })}
            </>
          )}
          {draft.statements.length > 0 && (
            <>
              <SectionTitle note="Pick the one that feels most like you.">
                {draft.own ? "Your draft reworked, and five more" : "Five to choose from"}
              </SectionTitle>
              {draft.statements.map((s) => card(s))}
            </>
          )}
          {!chosen && (
            <p className="text-base text-navy rounded-md bg-ep2-light px-4 py-3 leading-relaxed">
              Choose one with &ldquo;Put it in my introduction&rdquo; and it is built into the line
              you say after your name, ready to try out loud.
            </p>
          )}
        </section>
      )}

      {!streaming && !hasResults && !chosen && !job.error && !job.running && (
        <Waiting episode={EPISODE} title="Your Should Statements will appear here">
          <p>
            &ldquo;No child should be left alone in the dark.&rdquo; One sentence, used in your
            introduction: &ldquo;My name is [X] and I believe that [Should Statement]. I work for
            [Organisation].&rdquo;
          </p>
          <p>Every statement is shown with four checks, so you can see why it works:</p>
          <ul className="list-disc pl-5 space-y-1">
            {CHECKS.map((k) => (
              <li key={k.key}>{k.label}</li>
            ))}
          </ul>
        </Waiting>
      )}
    </ToolShell>
  );
}
