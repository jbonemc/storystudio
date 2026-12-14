"use client";

// Language Analyser: a marked-up page. The participant's own text is the
// centre of the screen, coloured by language type, and they improve it
// sentence by sentence where it sits. The balance bar is counted in the
// browser from the highlights (components/tool/language/markup.ts), so it is
// the same every time for the same text.

import { useMemo, useState } from "react";
import { BarChart3, PenLine, Pencil, Undo2 } from "lucide-react";
import { useDraft, useHandover } from "@/lib/workspace";
import { EXAMPLES } from "@/lib/examples";
import { cn } from "@/lib/utils";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { SaveButton } from "@/components/portal/SaveButton";
import {
  ArrivedNote,
  CoachStatus,
  DraftNote,
  MicButton,
  NextStep,
  Panel,
  PrimaryButton,
  QuietButton,
  SectionTitle,
  Slant,
  TextField,
  ToolShell,
  Waiting,
  WorkField,
  useAIJob,
} from "@/components/tool/kit";
import {
  LANG_TYPES,
  balance,
  balanceOf,
  cleanJargon,
  cleanSpans,
  markUp,
  pieces,
  sameBalance,
  sentences,
  stillThere,
  swapTerm,
  uncoloured,
  type Balance,
  type Jargon,
  type LangType,
  type Span,
} from "@/components/tool/language/markup";

const TOOL = "language-analyser";
const EPISODE = 1;
const MIN_LENGTH = 20;

// The three colours are the three episode colours, with navy text on each.
// Colour never carries the meaning alone: each type has its own underline.
const STYLE: Record<LangType, { label: string; does: string; line: string; mark: string; fill: string }> = {
  visual: {
    label: "Visual",
    does: "begs us to see",
    line: "solid underline",
    mark: "bg-ep1 underline decoration-solid decoration-2 decoration-navy underline-offset-4",
    fill: "bg-ep1",
  },
  emotional: {
    label: "Emotional",
    does: "urges us to feel",
    line: "wavy underline",
    mark: "bg-ep2 underline decoration-wavy decoration-1 decoration-navy underline-offset-4",
    fill: "bg-ep2",
  },
  logical: {
    label: "Logical",
    does: "urges us to believe",
    line: "double underline",
    mark: "bg-ep3 underline decoration-double decoration-1 decoration-navy underline-offset-4",
    fill: "bg-ep3",
  },
};

type Show = LangType | "all";

interface Rewrite {
  /** The text the rewrite was made from. */
  from: string;
  text: string;
  spans: Span[];
  changes: string[];
}

interface Snapshot {
  text: string;
  analysed: string;
  spans: Span[];
  jargon: Jargon[];
  what: string;
}

interface Draft {
  text: string;
  audience: string;
  /** The text as it stood when it was last marked up. "" until the first analysis. */
  analysed: string;
  spans: Span[];
  jargon: Jargon[];
  overall: string;
  /** The balance at the first analysis, so the bar can show how far it has moved. */
  started: Balance | null;
  rewrite: Rewrite | null;
  /** The last change made on the page, so it can be undone. */
  undo: Snapshot | null;
}

const EMPTY: Draft = { text: "", audience: "", analysed: "", spans: [], jargon: [], overall: "", started: null, rewrite: null, undo: null };

interface Analysis {
  spans?: Partial<Span>[];
  jargon?: Partial<Jargon>[];
  overall?: string;
}
interface RewriteAnswer {
  rewrite?: string;
  spans?: Partial<Span>[];
  changes?: string[];
}
interface SentenceOption {
  kind?: string;
  label?: string;
  sentence?: string;
  highlight?: string;
}

const OPTION_LABELS: Record<string, string> = { visual: "Add a picture", emotional: "Add the human stake", plain: "Say it plainly" };

const balanceLine = (b: Balance) => `Visual ${b.visual}%, emotional ${b.emotional}%, logical ${b.logical}%, plain ${b.plain}%`;

// ── The marked-up text ──────────────────────────────────────────────────────

interface MarkedTextProps {
  text: string;
  spans: Span[];
  jargon?: Jargon[];
  show: Show;
  /** The sentence being reworked, by where it starts. */
  picked?: number | null;
  /** Makes each sentence tappable. */
  onPick?: (start: number, end: number) => void;
  className?: string;
}

function MarkedText({ text, spans, jargon = [], show, picked, onPick, className }: MarkedTextProps) {
  const m = useMemo(() => markUp(text, spans, jargon), [text, spans, jargon]);
  const parts = useMemo(() => sentences(text), [text]);

  const run = (from: number, to: number) =>
    pieces(text, from, to, m).map((p, i) => {
      const inner =
        p.jargon >= 0 && jargon[p.jargon] ? (
          <span className="border-b-2 border-dotted border-navy" title={`Jargon. In plain English: ${jargon[p.jargon].plain}`}>
            {p.text}
          </span>
        ) : (
          p.text
        );
      if (p.type && (show === "all" || show === p.type)) {
        return (
          <mark key={i} className={cn("text-navy rounded-sm px-0.5 box-decoration-clone", STYLE[p.type].mark)}>
            {inner}
            <span className="sr-only"> ({STYLE[p.type].label.toLowerCase()})</span>
          </mark>
        );
      }
      return <span key={i}>{inner}</span>;
    });

  const out: React.ReactNode[] = [];
  let at = 0;
  parts.forEach((s) => {
    if (s.start > at) out.push(<span key={`gap${at}`}>{text.slice(at, s.start)}</span>);
    if (onPick) {
      const bare = uncoloured(s.start, s.end, m);
      out.push(
        <span
          key={`s${s.start}`}
          role="button"
          tabIndex={0}
          title="Rework this sentence"
          aria-pressed={picked === s.start}
          onClick={() => onPick(s.start, s.end)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              onPick(s.start, s.end);
            }
          }}
          className={cn(
            "cursor-pointer rounded-sm py-1 outline-offset-2 hover:outline-2 hover:outline-navy/50 focus-visible:outline-2 focus-visible:outline-navy",
            picked === s.start && "outline-2 outline-navy"
          )}
        >
          {run(s.start, s.end)}
          {bare && (
            <>
              <PenLine className="inline w-4 h-4 ml-1 -mt-1 text-navy" aria-hidden />
              <span className="sr-only"> (no colour yet)</span>
            </>
          )}
        </span>
      );
    } else {
      out.push(<span key={`s${s.start}`}>{run(s.start, s.end)}</span>);
    }
    at = s.end;
  });
  if (at < text.length) out.push(<span key={`gap${at}`}>{text.slice(at)}</span>);

  return <div className={cn("whitespace-pre-wrap break-words text-navy", className)}>{out}</div>;
}

// ── The balance bar ─────────────────────────────────────────────────────────

function Bar({ value, className }: { value: Balance; className?: string }) {
  return (
    <div
      role="img"
      aria-label={`Balance of language. ${balanceLine(value)}.`}
      className={cn("flex w-full overflow-hidden rounded-sm border border-navy bg-white", className)}
    >
      {LANG_TYPES.map((t) => (
        <span key={t} className={cn("block h-full border-r border-navy transition-[width] duration-700", STYLE[t].fill, !value[t] && "border-r-0")} style={{ width: `${value[t]}%` }} />
      ))}
    </div>
  );
}

function BalancePanel({ now, started, show, onShow, hasJargon }: { now: Balance; started: Balance | null; show: Show; onShow: (s: Show) => void; hasJargon: boolean }) {
  return (
    <Panel className="space-y-4">
      <SectionTitle note="Counted from the highlights below, word by word.">The balance of your language</SectionTitle>
      <Bar value={now} className="h-6" />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {LANG_TYPES.map((t) => (
          <button
            key={t}
            type="button"
            aria-pressed={show === t}
            onClick={() => onShow(show === t ? "all" : t)}
            className={cn(
              "min-h-11 rounded-md border px-3 py-2 text-left transition-colors",
              show === t ? "border-navy ring-2 ring-navy" : "border-navy/25 hover:border-navy",
              show !== "all" && show !== t && "opacity-60"
            )}
          >
            <span className="flex items-center gap-2 text-base font-semibold text-navy">
              <span className={cn("rounded-sm px-1.5 text-sm", STYLE[t].mark)} aria-hidden>
                Aa
              </span>
              {STYLE[t].label} {now[t]}%
            </span>
            <span className="block text-sm text-muted-ink mt-0.5">
              {STYLE[t].does} ({STYLE[t].line})
            </span>
          </button>
        ))}
        <div className="min-h-11 rounded-md border border-dashed border-navy/25 px-3 py-2">
          <span className="flex items-center gap-2 text-base font-semibold text-navy">
            <span className="rounded-sm border border-navy/40 bg-white px-1.5 text-sm" aria-hidden>
              Aa
            </span>
            Plain {now.plain}%
          </span>
          <span className="block text-sm text-muted-ink mt-0.5">no colour: abstract or general</span>
        </div>
      </div>
      <p className="text-sm text-muted-ink leading-relaxed">
        {show === "all" ? "Tap a type to see it on its own." : `Showing ${STYLE[show].label.toLowerCase()} language only. Tap it again to see all three.`}
        {hasJargon && (
          <>
            {" "}
            <span className="border-b-2 border-dotted border-navy text-navy">Dotted underline</span> marks jargon.
          </>
        )}
      </p>
      {started && !sameBalance(started, now) && (
        <div className="space-y-1.5 border-t border-navy/10 pt-3">
          <p className="text-sm font-semibold text-navy">When you started</p>
          <Bar value={started} className="h-3" />
          <p className="text-sm text-muted-ink">{balanceLine(started)}.</p>
        </div>
      )}
    </Panel>
  );
}

// ── The screen ──────────────────────────────────────────────────────────────

export function LanguageAnalyser() {
  const { draft: saved, setDraft, status, clearDraft } = useDraft<Draft>(TOOL, EMPTY);
  const draft: Draft = { ...EMPTY, ...saved };
  const job = useAIJob<Analysis>();
  const sentenceJob = useAIJob<SentenceOption[]>();
  const rewriteJob = useAIJob<RewriteAnswer>();
  const [arrived, setArrived] = useState("");
  const [show, setShow] = useState<Show>("all");
  const [editing, setEditing] = useState(false);
  const [picked, setPicked] = useState<{ start: number; end: number } | null>(null);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...EMPTY, ...d, ...patch }));

  const analyse = async (text: string, audience: string) => {
    if (text.trim().length < MIN_LENGTH) return;
    setEditing(false);
    setPicked(null);
    sentenceJob.reset();
    const result = await job.run("analyseLanguage", { text, audience: audience || undefined });
    if (!result) return;
    const spans = cleanSpans(result.spans);
    const now = balanceOf(text, spans);
    setDraft((d) => ({
      ...EMPTY,
      ...d,
      analysed: text,
      spans,
      jargon: cleanJargon(result.jargon),
      overall: result.overall || "",
      started: d.started || now,
      undo: null,
    }));
    job.setData(null);
  };

  // A line carried over from another tool is marked up straight away.
  useHandover(TOOL, (h) => {
    if (h.kind !== "text" || !h.text.trim()) return;
    setDraft((d) => ({ ...EMPTY, audience: d?.audience || "", text: h.text }));
    setArrived(h.from);
    rewriteJob.reset();
    // A moment later, so the request is not cut off while the page is still settling.
    window.setTimeout(() => analyse(h.text, ""), 50);
  });

  const snapshot = (what: string): Snapshot => ({ text: draft.text, analysed: draft.analysed, spans: draft.spans, jargon: draft.jargon, what });

  // While an answer is being written, the last item in the list is unfinished: leave it out.
  const streaming = job.running && job.data ? job.data : null;
  const liveSpans = useMemo(() => {
    if (!streaming) return draft.spans;
    const list = cleanSpans(streaming.spans);
    return streaming.jargon === undefined ? list.slice(0, -1) : list;
  }, [streaming, draft.spans]);
  const liveJargon = useMemo(() => {
    if (!streaming) return draft.jargon;
    const list = cleanJargon(streaming.jargon);
    return streaming.overall === undefined ? list.slice(0, -1) : list;
  }, [streaming, draft.jargon]);
  const overall = streaming ? streaming.overall || "" : draft.overall;

  const page = useMemo(() => markUp(draft.text, liveSpans, liveJargon), [draft.text, liveSpans, liveJargon]);
  const now = useMemo(() => balance(draft.text, page), [draft.text, page]);
  const jargonOnPage = liveJargon.filter((_j, n) => page.jargonAt.includes(n));

  const marked = draft.analysed !== "";
  const showPage = marked || job.running;
  const stale = marked && !job.running && draft.text !== draft.analysed;
  const longEnough = draft.text.trim().length >= MIN_LENGTH;
  const quiet = !job.running && !sentenceJob.running;

  // ── One sentence at a time ──
  const pickedSentence = picked ? draft.text.slice(picked.start, picked.end) : "";
  const pick = (start: number, end: number) => {
    if (picked && picked.start === start) {
      setPicked(null);
      sentenceJob.reset();
      return;
    }
    setPicked({ start, end });
    sentenceJob.run("rewriteSentence", { sentence: draft.text.slice(start, end), text: draft.text, audience: draft.audience || undefined });
  };
  const takeOption = (o: SentenceOption) => {
    if (!picked || !o.sentence) return;
    const text = draft.text.slice(0, picked.start) + o.sentence.trim() + draft.text.slice(picked.end);
    const added: Span[] = (o.kind === "visual" || o.kind === "emotional") && o.highlight ? [{ text: o.highlight, type: o.kind }] : [];
    set({ text, analysed: text, spans: stillThere(text, [...draft.spans, ...added]), undo: snapshot("the sentence you swapped") });
    setPicked(null);
    sentenceJob.reset();
  };

  // ── Jargon ──
  const swapJargon = (j: Jargon) => {
    const text = swapTerm(draft.text, j.term, j.plain);
    const spans = stillThere(
      text,
      draft.spans.map((s) => ({ ...s, text: swapTerm(s.text, j.term, j.plain) }))
    );
    set({ text, analysed: text, spans, jargon: draft.jargon.filter((x) => x.term !== j.term), undo: snapshot(`"${j.term}"`) });
    setPicked(null);
    sentenceJob.reset();
  };

  // ── The whole text rewritten ──
  const rewrite = async () => {
    const from = draft.text;
    const result = await rewriteJob.run("rewriteLanguage", { text: from, audience: draft.audience || undefined });
    if (!result || !result.rewrite) return;
    set({ rewrite: { from, text: result.rewrite, spans: cleanSpans(result.spans), changes: (result.changes || []).filter(Boolean) } });
    rewriteJob.setData(null);
  };
  const writing = rewriteJob.running && rewriteJob.data ? rewriteJob.data : null;
  const after: Rewrite | null = writing
    ? {
        from: draft.text,
        text: writing.rewrite || "",
        spans: writing.changes === undefined ? cleanSpans(writing.spans).slice(0, -1) : cleanSpans(writing.spans),
        changes: (writing.changes || []).filter(Boolean),
      }
    : draft.rewrite;
  const beforeBalance = useMemo(() => (after ? balanceOf(after.from, draft.spans) : null), [after, draft.spans]);
  const afterBalance = useMemo(() => (after ? balanceOf(after.text, after.spans) : null), [after]);
  const swapInRewrite = () => {
    if (!draft.rewrite) return;
    const r = draft.rewrite;
    set({ text: r.text, analysed: r.text, spans: r.spans, jargon: [], rewrite: null, undo: snapshot("the rewritten version") });
    setPicked(null);
    sentenceJob.reset();
  };

  const undo = () => {
    if (!draft.undo) return;
    const u = draft.undo;
    set({ text: u.text, analysed: u.analysed, spans: u.spans, jargon: u.jargon, undo: null });
    setPicked(null);
    sentenceJob.reset();
  };

  const startAgain = () => {
    if (!window.confirm("Clear this tool and start again? Anything saved to your Story Bank stays.")) return;
    clearDraft();
    job.reset();
    sentenceJob.reset();
    rewriteJob.reset();
    setPicked(null);
    setEditing(false);
    setArrived("");
    setShow("all");
  };

  const options = (sentenceJob.data || []).filter((o) => o && o.sentence);

  return (
    <ToolShell
      toolId={TOOL}
      icon={BarChart3}
      idea="Visual language begs us to see. Emotional language urges us to feel. Logical language urges us to believe. See which of the three your text is using, then fix it one sentence at a time."
      aside={<DraftNote status={status} />}
      input={
        <Panel className="space-y-5">
          {showPage ? (
            <div>
              <p className="text-base font-semibold text-navy">Your text is on the page</p>
              <p className="text-sm text-muted-ink mt-1 leading-relaxed">
                Tap a sentence to rework it, or press Edit to change the words yourself. Then analyse it again and watch the bar move.
              </p>
            </div>
          ) : (
            <WorkField
              id="language-text"
              label="What do you want to check?"
              hint="Paste or say a paragraph: a pitch, an abstract, an email, the opening of a talk."
              value={draft.text}
              onChange={(text) => set({ text })}
              example={EXAMPLES.language}
              rows={9}
            />
          )}
          <TextField
            id="language-audience"
            label="Who is it for? (optional)"
            hint="Used to spot jargon and to pitch the rewrites."
            value={draft.audience}
            onChange={(audience) => set({ audience })}
            placeholder="e.g. a hospital board, none of them scientists"
          />
          <PrimaryButton className="w-full" onClick={() => analyse(draft.text, draft.audience)} busy={job.running} disabled={!longEnough}>
            {marked ? "Analyse it again" : "Mark up my text"}
          </PrimaryButton>
          {(showPage || draft.text) && (
            <button type="button" className="text-sm font-medium text-navy underline underline-offset-2 min-h-10" onClick={startAgain}>
              Start again
            </button>
          )}
        </Panel>
      }
    >
      {arrived && <ArrivedNote from={arrived} what="This text was" onDismiss={() => setArrived("")} />}
      {job.error && <AIErrorNotice error={job.error} onRetry={() => analyse(draft.text, draft.audience)} />}
      <CoachStatus stage={job.stage} lines={{ sending: "Reading your text", thinking: "Reading your text", writing: "Marking it up, phrase by phrase" }} />

      {showPage && (
        <>
          <BalancePanel now={now} started={draft.started} show={show} onShow={setShow} hasJargon={jargonOnPage.length > 0} />

          <Panel className="space-y-4">
            <div className="flex items-center justify-between gap-3 flex-wrap">
              <h2 className="text-lg text-navy">Your text</h2>
              <div className="flex items-center gap-2 flex-wrap">
                {draft.undo && quiet && !editing && (
                  <QuietButton onClick={undo}>
                    <Undo2 className="w-4 h-4" /> Undo {draft.undo.what}
                  </QuietButton>
                )}
                {!editing && (
                  <QuietButton
                    disabled={job.running}
                    onClick={() => {
                      setEditing(true);
                      setPicked(null);
                      sentenceJob.reset();
                    }}
                  >
                    <Pencil className="w-4 h-4" /> Edit
                  </QuietButton>
                )}
              </div>
            </div>

            {editing ? (
              <div className="space-y-3">
                <textarea
                  value={draft.text}
                  onChange={(e) => set({ text: e.target.value })}
                  rows={Math.max(6, Math.ceil(draft.text.length / 55))}
                  maxLength={3000}
                  autoFocus
                  aria-label="Your text"
                  className="w-full rounded-md border border-navy/40 bg-white px-3 py-2.5 text-lg text-navy leading-relaxed focus-visible:outline-2 focus-visible:outline-navy resize-y"
                />
                <div className="flex items-center gap-2 flex-wrap">
                  {draft.text !== draft.analysed && longEnough ? (
                    <>
                      <PrimaryButton onClick={() => analyse(draft.text, draft.audience)}>Analyse it again</PrimaryButton>
                      <QuietButton onClick={() => setEditing(false)}>Not yet</QuietButton>
                    </>
                  ) : (
                    <PrimaryButton onClick={() => setEditing(false)}>Done</PrimaryButton>
                  )}
                  <MicButton onText={(t) => set({ text: draft.text ? `${draft.text.replace(/\s+$/, "")} ${t}` : t })} />
                </div>
              </div>
            ) : (
              <>
                <p className="text-sm text-muted-ink">
                  Tap any sentence to rework it. A pen marks the ones with no colour yet, which need it most.
                </p>
                <MarkedText
                  text={draft.text}
                  spans={liveSpans}
                  jargon={liveJargon}
                  show={show}
                  picked={picked?.start ?? null}
                  onPick={job.running ? undefined : pick}
                  className="text-xl sm:text-2xl leading-[1.9]"
                />
              </>
            )}

            {stale && !editing && (
              <div className="flex items-center justify-between gap-3 flex-wrap rounded-md bg-ep1-light px-4 py-3">
                <p className="text-base text-navy">You have changed the words since they were marked up, so some colours may be missing.</p>
                <PrimaryButton onClick={() => analyse(draft.text, draft.audience)} disabled={!longEnough}>
                  Analyse it again
                </PrimaryButton>
              </div>
            )}

            {picked && !editing && (
              <div className="rounded-lg border border-navy bg-ep1-light p-4 sm:p-5 space-y-4">
                <div>
                  <p className="text-sm font-semibold text-navy">Rework this sentence</p>
                  <p className="text-base text-navy/80 mt-1 leading-relaxed">&ldquo;{pickedSentence}&rdquo;</p>
                </div>
                <CoachStatus stage={sentenceJob.stage} lines={{ sending: "Reading the sentence", thinking: "Reading the sentence", writing: "Trying it a few ways" }} />
                {sentenceJob.error && <AIErrorNotice error={sentenceJob.error} onRetry={() => picked && sentenceJob.run("rewriteSentence", { sentence: pickedSentence, text: draft.text, audience: draft.audience || undefined })} />}
                {options.map((o, i) => {
                  const type: LangType | null = o.kind === "visual" || o.kind === "emotional" ? o.kind : null;
                  return (
                    <div key={i} className="rounded-md border border-navy/15 bg-white p-4 space-y-3">
                      <p className="flex items-center gap-2 text-sm font-semibold text-navy">
                        <Slant className={cn("w-3 h-5 shrink-0 border border-navy", type ? STYLE[type].fill : "bg-white")} />
                        {OPTION_LABELS[o.kind || ""] || o.label || "Another way to say it"}
                      </p>
                      <MarkedText
                        text={o.sentence || ""}
                        spans={type && o.highlight && !sentenceJob.running ? [{ text: o.highlight, type }] : []}
                        show="all"
                        className="text-lg leading-loose"
                      />
                      {!sentenceJob.running && <QuietButton onClick={() => takeOption(o)}>Use this one</QuietButton>}
                    </div>
                  );
                })}
                {!sentenceJob.running && options.length > 0 && (
                  <p className="text-sm text-muted-ink leading-relaxed">
                    Each version keeps your facts. Check that any detail in it is true of your work, and fill in anything in [brackets] yourself.
                  </p>
                )}
                <QuietButton
                  onClick={() => {
                    setPicked(null);
                    sentenceJob.reset();
                  }}
                >
                  Leave it as it is
                </QuietButton>
              </div>
            )}
          </Panel>

          {overall && (
            <div className="flex items-start gap-4 rounded-lg border border-navy/15 bg-white p-4 sm:p-5">
              <Slant className="bg-ep1 w-3 h-10 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-navy">What the coach sees</p>
                <p className="text-lg text-navy mt-1 leading-relaxed">{overall}</p>
              </div>
            </div>
          )}

          {jargonOnPage.length > 0 && (
            <Panel className="space-y-3">
              <SectionTitle note="Simplifying does not cost you authority.">Jargon, and what to say instead</SectionTitle>
              <ul className="divide-y divide-navy/10">
                {jargonOnPage.map((j) => (
                  <li key={j.term} className="flex items-center justify-between gap-3 flex-wrap py-2.5">
                    <p className="text-base text-navy min-w-0">
                      <span className="border-b-2 border-dotted border-navy">{j.term}</span>
                      <span className="text-muted-ink"> could be </span>
                      <strong className="font-semibold">{j.plain}</strong>
                    </p>
                    {quiet && !editing && !streaming && <QuietButton onClick={() => swapJargon(j)}>Swap it in</QuietButton>}
                  </li>
                ))}
              </ul>
            </Panel>
          )}

          {marked && (
            <Panel className="space-y-4">
              <div>
                <h2 className="text-lg text-navy">See the whole thing rewritten</h2>
                <p className="text-base text-navy/80 mt-1 leading-relaxed">
                  A version with all three types of language, keeping your facts. Both versions are marked up, so you can see the balance change. Anything in [brackets] is for you to fill in.
                </p>
              </div>
              <PrimaryButton onClick={rewrite} busy={rewriteJob.running} disabled={job.running || !longEnough}>
                {draft.rewrite ? "Try another version" : "Rewrite it balanced"}
              </PrimaryButton>
              <CoachStatus stage={rewriteJob.stage} lines={{ sending: "Reading your text", thinking: "Reading your text", writing: "Rewriting it with all three types of language" }} />
              {rewriteJob.error && <AIErrorNotice error={rewriteJob.error} onRetry={rewrite} />}
              {after && after.text && (
                <>
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="rounded-md border border-navy/15 p-4 space-y-3">
                      <p className="text-sm font-semibold text-navy">Before</p>
                      {beforeBalance && <Bar value={beforeBalance} className="h-3" />}
                      {beforeBalance && <p className="text-sm text-muted-ink">{balanceLine(beforeBalance)}.</p>}
                      <MarkedText text={after.from} spans={draft.spans} show={show} className="text-base leading-loose" />
                    </div>
                    <div className="rounded-md border border-navy p-4 space-y-3">
                      <p className="text-sm font-semibold text-navy">After</p>
                      {afterBalance && <Bar value={afterBalance} className="h-3" />}
                      {afterBalance && <p className="text-sm text-muted-ink">{balanceLine(afterBalance)}.</p>}
                      <MarkedText text={after.text} spans={after.spans} show={show} className="text-base leading-loose" />
                    </div>
                  </div>
                  {after.changes.length > 0 && (
                    <div>
                      <p className="text-sm font-semibold text-navy">What changed, and why</p>
                      <ul className="mt-1.5 space-y-1.5 list-disc pl-5 text-base text-navy/80 leading-relaxed">
                        {after.changes.map((c, i) => (
                          <li key={i}>{c}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {!rewriteJob.running && draft.rewrite && (
                    <div className="flex items-center gap-3 flex-wrap">
                      <QuietButton onClick={swapInRewrite} disabled={job.running}>
                        Use this version
                      </QuietButton>
                      <span className="text-sm text-muted-ink">It replaces your text on the page above. You can undo it.</span>
                    </div>
                  )}
                </>
              )}
            </Panel>
          )}

          {marked && !job.running && (
            <>
              <SaveButton
                tool="language"
                title={`Language check: ${draft.text.trim().slice(0, 60)}`}
                data={{
                  text: draft.text,
                  audience: draft.audience,
                  balance: balanceLine(now),
                  whatTheCoachSees: draft.overall,
                  jargon: jargonOnPage.map((j) => `${j.term}: ${j.plain}`),
                  rewrittenVersion: draft.rewrite?.text || "",
                  spans: draft.spans,
                }}
              />
              <NextStep episode={EPISODE}>
                Read it aloud to someone and ask them to raise a hand each time you stray into abstract language. For every hand, simply ask yourself: &ldquo;What does that look like?&rdquo;
              </NextStep>
            </>
          )}
        </>
      )}

      {!showPage && !job.error && (
        <Waiting episode={EPISODE} title="Your text will appear here, marked up">
          <p>Every phrase that is visual, emotional or logical gets its own colour, and one bar shows the balance between them.</p>
          <p>Then tap any sentence that has no colour and choose a livelier way to say it.</p>
        </Waiting>
      )}
    </ToolShell>
  );
}
