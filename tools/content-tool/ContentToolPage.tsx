"use client";

// The Content Tool: a plan on a page that fills in as the participant works.
// Left, the stage they are on. Right, the whole plan, always visible, where
// tapping any part opens it. Any stage can be opened at any time, and the plan
// can be downloaded, printed or practised however unfinished it is.

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, CloudOff, FileText, Loader2, Printer, Sparkles, Target, X } from "lucide-react";
import type { AppState } from "@/lib/types";
import { listSaved, saveWork, toAIError, type AIRequestError, type PlanReview, type SavedItem } from "@/lib/aiClient";
import { savableState, planTitle, planFromState } from "@/lib/plan";
import { generateDocxExport } from "@/lib/generateDocxExport";
import { useHandover, useProfile, isInternalRow, type Handover } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { TOOL_LABELS } from "@/lib/savedText";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { ArrivedNote, CoachStatus, PrimaryButton, QuietButton, Slant, UseIn, WorkField, useAIJob } from "@/components/tool/kit";
import { cn } from "@/lib/utils";
import { PlanPage, type ReviewNote } from "./PlanPage";
import { MessagesStage, ShouldStage, WatchoutStage, WhyWhoStage } from "./Stages";
import { STAGES, freshState, getPart, partFromReview, partLabel, progress, restore, setPart, stageOf, type PartKey } from "./parts";

// A browser copy, so a refresh never loses work even if the server save fails.
const LOCAL_KEY = "ss-content-tool-draft";
type SaveStatus = { kind: "idle" | "saving" | "saved" | "error"; message?: string; at?: string };

interface PlanDraft {
  behaviourChange?: string;
  audience?: Partial<AppState["audience"]>;
  shouldStatement?: string;
  messages?: { text?: string; story?: string; statistic?: string; soundbite?: string }[];
  watchouts?: string[];
}

/** Lines worth bringing in from other saved work: statements, metaphors, openings. */
function linesFrom(data: unknown, out: string[] = [], key = ""): string[] {
  if (typeof data === "string") {
    if (/^(metaphor|statement|line|opening|chosen|introduction|next|improved)$/i.test(key) && data.length > 12 && data.length < 500) out.push(data);
  } else if (Array.isArray(data)) data.forEach((d) => linesFrom(d, out, key));
  else if (data && typeof data === "object") Object.entries(data).forEach(([k, v]) => linesFrom(v, out, k));
  return out;
}

export function ContentToolPage() {
  const searchParams = useSearchParams();
  const { profile } = useProfile();
  const [state, setState] = useState<AppState>(freshState);
  const [savedId, setSavedId] = useState<string | undefined>();
  const [status, setStatus] = useState<SaveStatus>({ kind: "idle" });
  const [resumeOffer, setResumeOffer] = useState<SavedItem | null>(null);
  const [ready, setReady] = useState(false);
  const [focus, setFocus] = useState<PartKey | null>(null);
  const [sheet, setSheet] = useState(false);
  const [cue, setCue] = useState(false);
  const [arrived, setArrived] = useState<{ from: string; what: string } | null>(null);
  const [notes, setNotes] = useState<ReviewNote[]>([]);
  const [reviewText, setReviewText] = useState<PlanReview | null>(null);
  const [docxBusy, setDocxBusy] = useState(false);
  const [bank, setBank] = useState<SavedItem[] | null>(null);
  const [bankError, setBankError] = useState<AIRequestError | null>(null);
  const drafting = useAIJob<PlanDraft>();
  const review = useAIJob<PlanReview>();

  // ── Load: a plan from the Story Bank link, or offer the latest one ────────
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const wanted = searchParams.get("plan");
      try {
        const plans = await listSaved("content-tool");
        if (cancelled) return;
        const chosen = wanted ? plans.find((p) => p.id === wanted) : undefined;
        if (chosen) {
          setState(restore(chosen.data));
          setSavedId(chosen.id);
        } else if (plans[0]) {
          setResumeOffer(plans[0]);
        }
      } catch {
        // Server saving unavailable: fall back to the browser copy, if any.
        try {
          const local = localStorage.getItem(LOCAL_KEY);
          if (local && !cancelled) {
            const parsed = JSON.parse(local) as { data: unknown; at: string };
            setResumeOffer({ id: "", tool: "content-tool", title: "Your last plan on this device", data: parsed.data, updated_at: parsed.at });
          }
        } catch {}
      }
      if (!cancelled) setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [searchParams]);

  // ── Autosave: two seconds after the last change ───────────────────────────
  const inFlight = useRef<Promise<void> | null>(null);
  const idRef = useRef<string | undefined>(undefined);
  idRef.current = savedId;

  const persist = useCallback(async (s: AppState) => {
    const data = savableState(s);
    try {
      localStorage.setItem(LOCAL_KEY, JSON.stringify({ data, at: new Date().toISOString() }));
    } catch {}
    // Never run two saves at once, or the first one would create a duplicate.
    if (inFlight.current) await inFlight.current;
    setStatus({ kind: "saving" });
    const run = (async () => {
      try {
        const row = await saveWork({ id: idRef.current, tool: "content-tool", title: planTitle(s), data });
        idRef.current = row.id;
        setSavedId(row.id);
        setStatus({ kind: "saved", at: new Date().toLocaleTimeString("en-IE", { hour: "2-digit", minute: "2-digit" }) });
      } catch (err) {
        const e = toAIError(err);
        setStatus({ kind: "error", message: e.status === 503 ? "saving to your account is not switched on yet." : e.message });
      }
    })();
    inFlight.current = run;
    await run;
    inFlight.current = null;
  }, []);

  const hasContent = !!(state.documents.trim() || state.behaviourChange.trim() || getPart(state, "should").trim() || state.selectedMessages.some((m) => m.trim()));
  useEffect(() => {
    if (!ready || resumeOffer || !hasContent || drafting.running) return;
    const t = setTimeout(() => persist(state), 2000);
    return () => clearTimeout(t);
    // Save on content changes, not on loading flags.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, resumeOffer, persist, hasContent, drafting.running, JSON.stringify(savableState(state))]);

  const update = useCallback((patch: Partial<AppState>) => setState((prev) => ({ ...prev, ...patch })), []);

  const goStage = useCallback((n: number, part: PartKey | null = null) => {
    setFocus(part);
    setSheet(false);
    setState((prev) => ({ ...prev, step: n }));
    // Bring the part into view once its stage has rendered.
    setTimeout(() => {
      const el = part ? document.getElementById(`part-${part}`) : null;
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    }, 60);
  }, []);
  const openPart = useCallback((key: PartKey) => goStage(stageOf(key), key), [goStage]);

  // ── Things carried in from other tools ────────────────────────────────────
  // Held until the saved plan has been looked up, so the line joins that plan
  // instead of being lost behind the "pick up where you left off" question.
  const [carried, setCarried] = useState<Handover | null>(null);
  useHandover("content-tool", setCarried);
  useEffect(() => {
    if (!ready || !carried) return;
    const h = carried;
    setCarried(null);
    const base = resumeOffer ? restore(resumeOffer.data) : state;
    if (resumeOffer) {
      setSavedId(resumeOffer.id || undefined);
      setResumeOffer(null);
    }
    if (h.kind === "should-statement") {
      setState({ ...base, ...setPart(base, "should", h.text, "mine"), step: base.step || 2 });
    } else {
      const kept = base.keptLines || [];
      setState({ ...base, keptLines: kept.includes(h.text) ? kept : [...kept, h.text], step: base.step || 1 });
    }
    setArrived({ from: h.from, what: h.kind === "should-statement" ? "Your Should Statement was" : "A line to use was" });
    // Runs when the plan lookup finishes or something arrives.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, carried]);

  // ── Starting ──────────────────────────────────────────────────────────────
  const startNew = () => {
    setResumeOffer(null);
    setSavedId(undefined);
    idRef.current = undefined;
    setState(freshState());
    setNotes([]);
    setReviewText(null);
    setStatus({ kind: "idle" });
  };
  const resume = (item: SavedItem) => {
    setState(restore(item.data));
    setSavedId(item.id || undefined);
    setResumeOffer(null);
  };

  /** Puts the AI's draft into every part the participant has not written themselves. */
  const applyDraft = useCallback((d: PlanDraft) => {
    setState((prev) => {
      let next = prev;
      const put = (key: PartKey, text: string | undefined) => {
        if (!text || next.origins?.[key] === "mine") return;
        next = { ...next, ...setPart(next, key, text, "ai") };
      };
      put("why", d.behaviourChange);
      put("should", d.shouldStatement);
      (d.messages || []).slice(0, 3).forEach((m, i) => {
        if (!m) return;
        put(`message${i}` as PartKey, m.text);
        put(`story${i}` as PartKey, m.story);
        put(`statistic${i}` as PartKey, m.statistic);
        put(`soundbite${i}` as PartKey, m.soundbite);
      });
      if (d.audience && next.origins?.who !== "mine") {
        next = { ...next, audience: { ...next.audience, ...Object.fromEntries(Object.entries(d.audience).filter(([, v]) => v)) }, origins: { ...(next.origins || {}), who: "ai" } };
      }
      if (d.watchouts?.length && next.origins?.watchout !== "mine") {
        next = { ...next, watchouts: d.watchouts.filter(Boolean), origins: { ...(next.origins || {}), watchout: "ai" } };
      }
      return next;
    });
  }, []);

  useEffect(() => {
    if (drafting.data) applyDraft(drafting.data);
  }, [drafting.data, applyDraft]);

  const draftForMe = async () => {
    const result = await drafting.run("draftPlan", {
      documents: state.documents,
      keptLines: state.keptLines,
      shouldStatement: state.origins?.should === "mine" ? getPart(state, "should") : undefined,
    });
    if (result) goStage(1);
  };

  const openBank = async () => {
    setBankError(null);
    try {
      setBank((await listSaved()).filter((it) => !isInternalRow(it.tool) && it.tool !== "content-tool" && it.tool !== "practice"));
    } catch (err) {
      setBankError(toAIError(err));
    }
  };
  const bankLines = useMemo(
    () => (bank || []).flatMap((it) => [...new Set(linesFrom(it.data))].slice(0, 6).map((text) => ({ text, tool: it.tool, id: `${it.id}:${text}` }))),
    [bank]
  );
  const bringIn = (line: { text: string; tool: string }) => {
    if (line.tool === "should-statement" && !getPart(state, "should").trim()) update(setPart(state, "should", line.text, "mine"));
    else if (!(state.keptLines || []).includes(line.text)) update({ keptLines: [...(state.keptLines || []), line.text] });
  };
  const brought = (text: string) => getPart(state, "should") === text || (state.keptLines || []).includes(text);

  // ── Review ────────────────────────────────────────────────────────────────
  const runReview = async () => {
    setNotes([]);
    setReviewText(null);
    const r = await review.run("reviewPlan", { plan: planFromState(state) });
    if (!r) return;
    setReviewText(r);
    const fixes = (r.fixes || []) as unknown as { part?: string; issue?: string; rewrite?: string }[];
    setNotes(fixes.map((f) => ({ part: partFromReview(f.part), issue: f.issue || "", rewrite: f.rewrite || "" })).filter((n): n is ReviewNote => !!n.part && !!n.issue));
    review.setData(null);
  };
  const applyNote = (n: ReviewNote) => {
    update(setPart(state, n.part, n.rewrite, "ai"));
    setNotes((all) => all.filter((x) => x !== n));
  };

  const exportWord = async () => {
    setDocxBusy(true);
    try {
      await generateDocxExport(state);
    } finally {
      setDocxBusy(false);
    }
  };

  const prog = progress(state);
  const stage = state.step;
  const should = getPart(state, "should");
  const soundbites = state.messages.map((m) => m.soundbite).filter((s) => s.trim());
  const messages = state.selectedMessages.filter((m) => m.trim());
  const topic = (state.behaviourChange || state.documentSummary || state.documents).trim().slice(0, 600);

  const planActions = (
    <div className="space-y-2">
      <div className="flex gap-2 flex-wrap">
        <QuietButton onClick={exportWord} disabled={docxBusy}>
          {docxBusy ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileText className="w-4 h-4" />} Word
        </QuietButton>
        <QuietButton onClick={() => window.print()}>
          <Printer className="w-4 h-4" /> Print or save as PDF
        </QuietButton>
        <QuietButton onClick={() => setCue(true)} disabled={!should.trim() && !soundbites.length}>
          Cue card
        </QuietButton>
      </div>
      <div className="flex gap-2 flex-wrap">
        <QuietButton onClick={runReview} disabled={review.running || prog.done < 3}>
          {review.running ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
          {reviewText ? "Review it again" : "Review my plan"}
        </QuietButton>
        {messages.length > 0 && (
          <>
            <UseIn label="Practise as an interview" to="interview-prep" kind="messages" text={topic} extra={{ keyMessages: messages }} from="Content Tool" />
            <UseIn label="Practise the Q&A" to="qa-drill" kind="messages" text={topic} extra={{ keyMessages: messages }} from="Content Tool" />
          </>
        )}
      </div>
      {prog.done < 3 && <p className="text-sm text-muted-ink">The review opens once three items are written.</p>}
    </div>
  );

  const planPane = (
    <div className="space-y-4">
      <div>
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="text-lg text-navy">Your plan</h2>
          <span className="text-sm font-semibold text-navy">
            {prog.done} of {prog.total} items
          </span>
        </div>
        <div className="mt-2 h-2 rounded bg-navy/15 overflow-hidden" role="progressbar" aria-valuenow={prog.done} aria-valuemin={0} aria-valuemax={prog.total} aria-label="Items written">
          <div className="h-full bg-navy transition-all" style={{ width: `${(prog.done / prog.total) * 100}%` }} />
        </div>
        {prog.next && (
          <p className="text-base text-navy mt-2 leading-relaxed">
            <strong className="font-semibold">Next:</strong>{" "}
            {prog.nextKey ? (
              <button type="button" className="underline underline-offset-2 text-left" onClick={() => openPart(prog.nextKey as PartKey)}>
                {prog.next}
              </button>
            ) : (
              prog.next
            )}
          </p>
        )}
      </div>
      {planActions}
      <CoachStatus stage={review.stage} lines={{ sending: "Reading your whole plan", thinking: "Weighing what would make the biggest difference", writing: "Writing up the review" }} />
      {review.error && <AIErrorNotice error={review.error} onRetry={runReview} />}
      {reviewText && (
        <div className="rounded-lg bg-ep3-light p-4 space-y-2">
          <p className="text-sm font-semibold text-navy">The review</p>
          <p className="text-base text-navy leading-relaxed">{reviewText.overall}</p>
          {reviewText.strengths?.length > 0 && (
            <ul className="list-disc pl-5 text-base text-navy leading-relaxed space-y-1">
              {reviewText.strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          )}
          {notes.length > 0 && <p className="text-base text-navy leading-relaxed">The {notes.length === 1 ? "change is" : `${notes.length} changes are`} pinned to the part of the plan they refer to, below.</p>}
          {reviewText.nextStep && (
            <p className="text-base text-navy leading-relaxed">
              <strong className="font-semibold">Before you present:</strong> {reviewText.nextStep}
            </p>
          )}
        </div>
      )}
      <PlanPage state={state} active={focus} onOpen={openPart} notes={notes} onApply={applyNote} onDismiss={(n) => setNotes((all) => all.filter((x) => x !== n))} />
    </div>
  );

  return (
    <>
      <div className="print:hidden">
        <div className="bg-ep3-light border-b border-navy/10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 py-5">
            <Link href="/episode/3-audience" className="inline-flex items-center gap-1.5 text-sm font-medium text-navy/80 hover:text-navy mb-3 py-1">
              <ArrowLeft className="w-4 h-4" /> Back to Audience
            </Link>
            <div className="flex items-start justify-between gap-4 flex-wrap">
              <div className="flex items-start gap-4 min-w-0">
                <Slant className="bg-ep3 w-12 h-12 shrink-0 mt-0.5">
                  <Target className="w-5 h-5 text-navy" />
                </Slant>
                <div>
                  <h1 className="text-2xl sm:text-3xl text-navy leading-tight">Content Tool</h1>
                  <p className="text-base text-navy/80 mt-1.5 max-w-2xl leading-relaxed">
                    Why, Who, a Should Statement, three messages with their proof, and your Watchout: 13
                    items that can convince anyone of anything.
                  </p>
                </div>
              </div>
              <SaveIndicator status={status} />
            </div>
            {!resumeOffer && (
              <nav className="flex gap-2 flex-wrap mt-4" aria-label="Stages">
                <QuietButton active={stage === 0} onClick={() => goStage(0)}>
                  Start
                </QuietButton>
                {STAGES.map((s) => (
                  <QuietButton key={s.n} active={stage === s.n} aria-current={stage === s.n ? "step" : undefined} onClick={() => goStage(s.n)}>
                    {s.short}
                  </QuietButton>
                ))}
              </nav>
            )}
          </div>
        </div>

        {status.kind === "error" && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 pt-4">
            <p className="text-sm text-red-800 bg-red-50 border border-red-200 rounded-md p-3">
              Not saved to your account: {status.message} This browser keeps a copy, so refreshing the page will not lose your work.
            </p>
          </div>
        )}

        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 lg:py-8 pb-28 lg:pb-8">
          {!ready ? (
            <p className="text-base text-navy inline-flex items-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin" /> Looking for your plan...
            </p>
          ) : resumeOffer ? (
            <div className="max-w-xl rounded-lg border border-navy/25 bg-white p-5 space-y-3">
              <p className="font-head font-extrabold tracking-wide text-lg text-navy">Pick up where you left off?</p>
              <p className="text-base text-navy leading-relaxed">
                {resumeOffer.title}{" "}
                <span className="text-muted-ink">
                  (last changed {new Date(resumeOffer.updated_at).toLocaleDateString("en-IE", { day: "numeric", month: "short" })})
                </span>
              </p>
              <div className="flex gap-2 flex-wrap">
                <PrimaryButton onClick={() => resume(resumeOffer)}>Continue this plan</PrimaryButton>
                <QuietButton onClick={startNew}>Start a new plan</QuietButton>
              </div>
              <p className="text-sm text-muted-ink">
                All your plans are kept in your{" "}
                <Link href="/story-bank" className="underline underline-offset-2 text-navy">
                  Story Bank
                </Link>
                .
              </p>
            </div>
          ) : (
            <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(340px,420px)] items-start">
              <main className="min-w-0 space-y-6">
                {arrived && <ArrivedNote from={arrived.from} what={arrived.what} onDismiss={() => setArrived(null)} />}

                {stage === 0 && (
                  <div className="space-y-6">
                    <div>
                      <h2 className="text-xl sm:text-2xl text-navy">Start from what you have</h2>
                      <p className="text-base text-navy/80 mt-1.5 leading-relaxed max-w-2xl">
                        Paste an abstract, a summary or any description of your project. The more
                        you give, the more specific the help. Then choose how you want to work.
                      </p>
                    </div>
                    <div className="rounded-lg border border-navy/15 bg-white p-4 sm:p-5 space-y-3">
                      <WorkField
                        id="plan-documents"
                        label="Your project, in your words"
                        value={state.documents}
                        onChange={(documents) => update({ documents })}
                        rows={9}
                        maxLength={8000}
                        example={EXAMPLES.work}
                        placeholder="Paste your abstract, summary or project description here..."
                      />
                      <div className="flex gap-2 flex-wrap">
                        {profile.description.trim() && state.documents.trim() !== profile.description.trim() && (
                          <QuietButton onClick={() => update({ documents: profile.description })}>Start from My work</QuietButton>
                        )}
                        <QuietButton onClick={openBank}>Bring something from my Story Bank</QuietButton>
                      </div>
                      {bankError && <AIErrorNotice error={bankError} onRetry={openBank} />}
                      {bank && (
                        <div className="rounded-md bg-ep3-light p-3 space-y-2">
                          {bankLines.length === 0 ? (
                            <p className="text-base text-navy">
                              Nothing saved yet that fits a plan. Saved Should Statements, metaphors and opening lines will appear here.
                            </p>
                          ) : (
                            <>
                              <p className="text-sm font-semibold text-navy">Tap a line to bring it into this plan</p>
                              {bankLines.map((l) => (
                                <button
                                  key={l.id}
                                  type="button"
                                  onClick={() => bringIn(l)}
                                  disabled={brought(l.text)}
                                  className="flex w-full items-start gap-2 text-left rounded-md border border-navy/25 bg-white px-3 py-2.5 text-base text-navy leading-relaxed disabled:opacity-70"
                                >
                                  {brought(l.text) && <Check className="w-4 h-4 mt-1 shrink-0" />}
                                  <span>
                                    <span className="block text-sm text-muted-ink">{TOOL_LABELS[l.tool] || l.tool}</span>
                                    {l.text}
                                  </span>
                                </button>
                              ))}
                            </>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                      <div className="rounded-lg border border-navy/25 bg-white p-5 space-y-3 flex flex-col">
                        <p className="font-head font-extrabold tracking-wide text-lg text-navy">Draft it for me</p>
                        <p className="text-base text-navy/80 leading-relaxed flex-1">
                          Your coach writes a first version of the whole plan from your description,
                          clearly marked as a draft. You then improve it part by part, in your own
                          words. It will ask you for the stories: only you have those.
                        </p>
                        <PrimaryButton onClick={draftForMe} busy={drafting.running} disabled={state.documents.trim().length < 40}>
                          Draft my plan
                        </PrimaryButton>
                        {state.documents.trim().length < 40 && <p className="text-sm text-muted-ink">Add a few sentences about your project first.</p>}
                      </div>
                      <div className="rounded-lg border border-navy/25 bg-white p-5 space-y-3 flex flex-col">
                        <p className="font-head font-extrabold tracking-wide text-lg text-navy">I will write it myself</p>
                        <p className="text-base text-navy/80 leading-relaxed flex-1">
                          You write each part and your coach offers suggestions beside your text,
                          to use, edit or ignore. Start anywhere: if you already know your three
                          messages, go straight to them.
                        </p>
                        <QuietButton className="min-h-11 text-base" onClick={() => goStage(1)}>
                          Start writing <ArrowRight className="w-4 h-4" />
                        </QuietButton>
                      </div>
                    </div>
                    <CoachStatus stage={drafting.stage} lines={{ sending: "Reading your project", thinking: "Working out your Why", writing: "Drafting your plan: watch it fill in" }} />
                    {drafting.error && <AIErrorNotice error={drafting.error} onRetry={draftForMe} />}
                  </div>
                )}

                {stage === 1 && <WhyWhoStage state={state} update={update} focus={focus} />}
                {stage === 2 && <ShouldStage state={state} update={update} focus={focus} />}
                {stage === 3 && <MessagesStage state={state} update={update} focus={focus} />}
                {stage === 4 && <WatchoutStage state={state} update={update} focus={focus} />}

                {stage > 0 && (
                  <div className="flex items-center justify-between gap-3 pt-2">
                    <QuietButton onClick={() => goStage(stage - 1)}>
                      <ArrowLeft className="w-4 h-4" /> {stage === 1 ? "Start" : STAGES[stage - 2].short}
                    </QuietButton>
                    {stage < 4 ? (
                      <PrimaryButton onClick={() => goStage(stage + 1)}>
                        {STAGES[stage].short} <ArrowRight className="w-4 h-4" />
                      </PrimaryButton>
                    ) : (
                      <PrimaryButton className="lg:hidden" onClick={() => setSheet(true)}>
                        See my plan
                      </PrimaryButton>
                    )}
                  </div>
                )}
              </main>

              <aside className="hidden lg:block lg:sticky lg:top-20 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto rounded-lg border border-navy/15 bg-white p-4">
                {planPane}
              </aside>
            </div>
          )}
        </div>

        {/* On a phone the plan is a sheet that pulls up from the bottom. */}
        {ready && !resumeOffer && (
          <div className="lg:hidden fixed bottom-0 inset-x-0 z-40 border-t border-navy/20 bg-white p-3">
            <button type="button" onClick={() => setSheet(true)} className="w-full min-h-12 rounded-md bg-navy text-white text-base font-semibold">
              Your plan: {prog.done} of {prog.total} items
            </button>
          </div>
        )}
        {sheet && (
          <div className="lg:hidden fixed inset-0 z-50 bg-navy/40" role="dialog" aria-modal="true" aria-label="Your plan">
            <div className="absolute inset-x-0 bottom-0 top-12 bg-white rounded-t-xl overflow-y-auto p-4">
              <div className="flex justify-end">
                <button type="button" onClick={() => setSheet(false)} className="min-h-11 px-3 inline-flex items-center gap-1.5 text-base font-medium text-navy">
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
              {planPane}
            </div>
          </div>
        )}

        {/* Cue card: the Should Statement and the three soundbites, large, for the minute before they speak. */}
        {cue && (
          <div className="fixed inset-0 z-[60] bg-navy text-white overflow-y-auto" role="dialog" aria-modal="true" aria-label="Cue card">
            <div className="max-w-3xl mx-auto px-5 py-6 sm:py-10 space-y-8">
              <div className="flex justify-end">
                <button type="button" onClick={() => setCue(false)} className="min-h-11 px-3 inline-flex items-center gap-1.5 text-base font-medium text-white border border-white/40 rounded-md">
                  <X className="w-4 h-4" /> Close
                </button>
              </div>
              {should.trim() && (
                <div>
                  <p className="text-base text-on-navy">Should Statement</p>
                  <p className="font-head font-extrabold tracking-wide text-3xl sm:text-5xl leading-tight mt-2">{should}</p>
                </div>
              )}
              {state.messages.map((m, i) =>
                m.soundbite.trim() ? (
                  <div key={i} className={cn("border-l-4 pl-4", ["border-ep1", "border-ep2", "border-ep3"][i])}>
                    <p className="text-base text-on-navy">Soundbite {i + 1}</p>
                    <p className="text-2xl sm:text-3xl font-semibold leading-snug mt-1">{m.soundbite}</p>
                  </div>
                ) : null
              )}
            </div>
          </div>
        )}
      </div>

      {/* The one-page plan, for printing or saving as a PDF. */}
      <div className="hidden print:block text-navy">
        <div className="flex items-end justify-between border-b-2 border-navy pb-2 mb-3">
          <p className="font-head font-extrabold tracking-wide text-xl">Content Tool plan</p>
          <p className="text-sm">
            {[profile.name, profile.organisation].filter(Boolean).join(", ")}
            {profile.name || profile.organisation ? " · " : ""}Story Studio, storystudio.ie
          </p>
        </div>
        <PlanPage state={state} print />
      </div>
    </>
  );
}

function SaveIndicator({ status }: { status: SaveStatus }) {
  if (status.kind === "saving")
    return (
      <p className="inline-flex items-center gap-1.5 text-sm text-navy/80">
        <Loader2 className="w-4 h-4 animate-spin" /> Saving...
      </p>
    );
  if (status.kind === "saved")
    return (
      <p className="inline-flex items-center gap-1.5 text-sm text-navy/80">
        <Check className="w-4 h-4" /> Saved to your account at {status.at}
      </p>
    );
  if (status.kind === "error")
    return (
      <p className="inline-flex items-center gap-1.5 text-sm text-red-800">
        <CloudOff className="w-4 h-4" /> Kept on this device only
      </p>
    );
  return null;
}

export { partLabel };
