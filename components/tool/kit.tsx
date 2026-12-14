"use client";

// The shared screen pieces every tool is built from: the two-pane layout, the
// work box (remembered, speakable, with a worked example), the line that says
// what the coach is doing, the result card (edit, shorter, plainer, bolder,
// pin, copy) and the "use this in..." handover.

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Cloud,
  CloudOff,
  Copy,
  Loader2,
  Mic,
  Pencil,
  Pin,
  PinOff,
  Square,
  Undo2,
} from "lucide-react";
import { callAI, streamAI, toAIError, type AIRequestError, type AIStage } from "@/lib/aiClient";
import { leaveHandover, type Handover, type SaveStatus } from "@/lib/workspace";
import { episodes } from "@/lib/episodes/data";
import { cn } from "@/lib/utils";

// ── Brand ───────────────────────────────────────────────────────────────────

export type EpisodeNumber = 1 | 2 | 3;

/** Each tool takes its episode colour. Class names are written out so Tailwind keeps them. */
export const EP: Record<EpisodeNumber, { solid: string; light: string; border: string; ring: string; text: string; accent: string }> = {
  1: { solid: "bg-ep1", light: "bg-ep1-light", border: "border-ep1", ring: "ring-ep1", text: "text-ep1", accent: "[--ss-accent:var(--color-ep1)]" },
  2: { solid: "bg-ep2", light: "bg-ep2-light", border: "border-ep2", ring: "ring-ep2", text: "text-ep2", accent: "[--ss-accent:var(--color-ep2)]" },
  3: { solid: "bg-ep3", light: "bg-ep3-light", border: "border-ep3", ring: "ring-ep3", text: "text-ep3", accent: "[--ss-accent:var(--color-ep3)]" },
};

const TOOL_INDEX = new Map(episodes.flatMap((e) => e.tools.map((t) => [t.id, { ...t, episode: e }] as const)));
export const toolHref = (id: string) => TOOL_INDEX.get(id)?.href || "/";
export const toolTitle = (id: string) => TOOL_INDEX.get(id)?.title || id;

/** The Story Studio parallelogram, used as the one recurring shape. */
export function Slant({ className, children }: { className?: string; children?: ReactNode }) {
  return (
    <span className={cn("ss-skew inline-flex items-center justify-center", className)}>
      <span className="inline-flex [transform:skewX(11deg)]">{children}</span>
    </span>
  );
}

// ── Layout ──────────────────────────────────────────────────────────────────

/** Every page lines up on this one width, so content sits under the logo. */
export const WRAP = "max-w-6xl mx-auto px-4 sm:px-6";

/**
 * The one page banner, the same size on every page: navy, with the page's one
 * pastel as an 8px edge, a label and the parallelogram stack. Anything that
 * varies (a long description, a status, stage buttons) sits in the strip below
 * it, so the banner itself never changes height from page to page.
 */
interface PageHeaderProps {
  episode?: EpisodeNumber;
  title: string;
  /** The caps label above the title, e.g. "Episode 2 / Story". */
  label: string;
  /** One short line under the title. */
  idea?: ReactNode;
  back: { href: string; label: string };
  /** Sits in the strip under the banner, on the right: e.g. the draft status. */
  aside?: ReactNode;
  /** Sits in the strip under the banner, on the left: e.g. stage buttons. */
  children?: ReactNode;
}

export function PageHeader({ episode = 2, title, label, idea, back, aside, children }: PageHeaderProps) {
  return (
    <>
      <div className={cn("bg-navy text-white border-t-2 border-navy-light border-b-8 overflow-hidden", EP[episode].border)}>
        <div className={cn(WRAP, "relative flex flex-col justify-center py-6 min-h-52 sm:min-h-60")}>
          <div className="absolute inset-y-0 right-4 sm:right-6 hidden md:flex items-stretch gap-3" aria-hidden>
            <span className={cn("ss-skew block w-10", EP[episode].solid)} />
            <span className={cn("ss-skew block w-10 opacity-60", EP[episode].solid)} />
            <span className={cn("ss-skew block w-10 opacity-30", EP[episode].solid)} />
          </div>
          <div className="relative md:pr-48">
            <Link href={back.href} className="inline-flex items-center gap-1.5 text-sm font-semibold text-on-navy hover:text-white py-1">
              <ArrowLeft className="w-4 h-4" /> {back.label}
            </Link>
            <p className={cn("ss-label mt-4", EP[episode].text)}>{label}</p>
            <h1 className="ss-h1 mt-2">{title}</h1>
            {idea && <p className="text-base text-on-navy mt-3 max-w-2xl leading-normal md:line-clamp-2">{idea}</p>}
          </div>
        </div>
      </div>
      {(children || aside) && (
        <div className="ss-strip bg-white border-b-2 border-navy">
          <div className={cn(WRAP, "ss-strip-inner py-2 min-h-14 flex items-center justify-between gap-x-4 gap-y-2 flex-wrap")}>
            <div className="ss-strip-left min-w-0">{children}</div>
            {aside}
          </div>
        </div>
      )}
    </>
  );
}

interface ShellProps {
  toolId: string;
  /** One line under the title: what this tool is for. */
  idea: string;
  /** No longer drawn: the banner carries the episode mark instead. */
  icon?: React.ComponentType<{ className?: string }>;
  /** The slim left panel: what the participant gives the tool. */
  input: ReactNode;
  /** The wide side: the results. */
  children: ReactNode;
  /** Small note beside the title, e.g. the draft status. */
  aside?: ReactNode;
}

export function ToolShell({ toolId, idea, input, children, aside }: ShellProps) {
  const tool = TOOL_INDEX.get(toolId);
  const ep = (tool?.episode.number || 1) as EpisodeNumber;
  return (
    <div className={EP[ep].accent}>
      <PageHeader
        episode={ep}
        label={`Episode ${ep} / ${tool?.episode.title || ""}`}
        title={tool?.title || ""}
        idea={idea}
        aside={aside}
        back={{ href: `/episode/${tool?.episode.slug || ""}`, label: `Back to ${tool?.episode.title}` }}
      />
      <div className={cn(WRAP, "py-8 lg:py-12 grid gap-8 lg:gap-12 lg:grid-cols-[minmax(300px,360px)_minmax(0,1fr)] items-start")}>
        <aside className="lg:sticky lg:top-20 space-y-4">{input}</aside>
        <main className="min-w-0 space-y-6">{children}</main>
      </div>
    </div>
  );
}

/** A card that is a link: the brand's content card (2px navy border, 8px episode bar). */
export const LINK_CARD = "ss-card group flex flex-col px-6 pb-6 pt-8 sm:px-7 sm:pb-7 sm:pt-9 text-left";

export function Panel({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded border-2 border-navy bg-white p-5 sm:p-6", className)}>{children}</div>;
}

/** Shown on the wide side before there is a result. */
export function Waiting({ episode, title, children }: { episode: EpisodeNumber; title: string; children?: ReactNode }) {
  return (
    <div className={cn("rounded border-2 border-dashed border-navy/40 p-6 sm:p-8", EP[episode].light)}>
      <p className="ss-title text-navy">{title}</p>
      {children && <div className="text-base text-navy/80 mt-2 leading-relaxed max-w-xl space-y-2">{children}</div>}
    </div>
  );
}

// ── Buttons ─────────────────────────────────────────────────────────────────

export function PrimaryButton({
  className,
  busy,
  children,
  ref,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { busy?: boolean; ref?: React.Ref<HTMLButtonElement> }) {
  return (
    <button
      type="button"
      ref={ref}
      {...props}
      disabled={props.disabled || busy}
      className={cn(
        "inline-flex items-center justify-center gap-2 min-h-12 px-6 rounded bg-navy text-white text-base font-semibold hover:bg-navy-light transition-colors disabled:opacity-45 disabled:cursor-not-allowed",
        className
      )}
    >
      {busy && <Loader2 className="w-4 h-4 animate-spin" />}
      {children}
    </button>
  );
}

export function QuietButton({
  className,
  active,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { active?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      className={cn(
        "inline-flex items-center justify-center gap-1.5 min-h-10 px-3.5 rounded border-2 border-navy text-sm font-semibold transition-colors disabled:opacity-45 disabled:cursor-not-allowed",
        active ? "bg-navy text-white" : "bg-white text-navy hover:bg-navy hover:text-white",
        className
      )}
    >
      {children}
    </button>
  );
}

// ── Speaking instead of typing ──────────────────────────────────────────────

interface RecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null;
  onend: (() => void) | null;
  onerror: ((e: { error?: string }) => void) | null;
  start: () => void;
  stop: () => void;
}

function getRecognition(): (new () => RecognitionLike) | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: new () => RecognitionLike; webkitSpeechRecognition?: new () => RecognitionLike };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

/**
 * Dictation using the browser's own speech-to-text. Sends each finished phrase
 * to onText, and the phrase in progress to onInterim. Not shown in browsers
 * without dictation (Firefox), where typing still works.
 */
export function useDictation(onText: (text: string) => void, onInterim?: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [problem, setProblem] = useState("");
  const rec = useRef<RecognitionLike | null>(null);
  const cbs = useRef({ onText, onInterim });
  cbs.current = { onText, onInterim };

  useEffect(() => {
    setSupported(!!getRecognition());
    return () => rec.current?.stop();
  }, []);

  const stop = useCallback(() => rec.current?.stop(), []);
  const start = useCallback(() => {
    const Recognition = getRecognition();
    if (!Recognition) return;
    setProblem("");
    const r = new Recognition();
    r.lang = "en-IE";
    r.continuous = true;
    r.interimResults = true;
    r.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const res = e.results[i];
        if (res.isFinal) cbs.current.onText(res[0].transcript.trim());
        else interim += res[0].transcript;
      }
      cbs.current.onInterim?.(interim.trim());
    };
    r.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        setProblem("The microphone is blocked for this site. Allow it in your browser, or type instead.");
      } else if (e.error && e.error !== "no-speech" && e.error !== "aborted") {
        setProblem("Dictation stopped. Press the microphone to carry on, or type instead.");
      }
    };
    r.onend = () => {
      setListening(false);
      cbs.current.onInterim?.("");
      rec.current = null;
    };
    rec.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      setProblem("Dictation could not start. Type instead.");
    }
  }, []);

  return { supported, listening, problem, start, stop };
}

export function MicButton({ onText, className }: { onText: (text: string) => void; className?: string }) {
  const { supported, listening, problem, start, stop } = useDictation(onText);
  if (!supported) return null;
  return (
    <span className={cn("inline-flex items-center gap-2", className)}>
      <button
        type="button"
        onClick={listening ? stop : start}
        aria-pressed={listening}
        title="Speak instead of typing. Your browser turns your speech into text; in Chrome that is done by Google."
        className={cn(
          "inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded border-2 border-navy text-sm font-semibold transition-colors",
          listening ? "bg-navy text-white" : "bg-white text-navy hover:bg-navy hover:text-white"
        )}
      >
        {listening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
        {listening ? "Stop" : "Say it"}
      </button>
      {listening && <span className="text-sm text-navy" aria-live="polite">Listening...</span>}
      {problem && <span className="text-sm text-red-800">{problem}</span>}
    </span>
  );
}

// ── The work box ────────────────────────────────────────────────────────────

interface WorkFieldProps {
  id: string;
  label: string;
  hint?: ReactNode;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  maxLength?: number;
  /** One click fills the box with this. */
  example?: string;
  /** Set when the text came from "My work", to say so. */
  fromProfile?: boolean;
  mic?: boolean;
}

export function WorkField({ id, label, hint, value, onChange, placeholder, rows = 6, maxLength = 3000, example, fromProfile, mic = true }: WorkFieldProps) {
  const add = useCallback((t: string) => onChange(value ? `${value.replace(/\s+$/, "")} ${t}` : t), [onChange, value]);
  return (
    <div>
      <label htmlFor={id} className="block text-base font-semibold text-navy">
        {label}
      </label>
      {hint && <p className="text-sm text-muted-ink mt-1 leading-relaxed">{hint}</p>}
      <textarea
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        rows={rows}
        maxLength={maxLength}
        className="mt-2 w-full rounded border-2 border-navy/30 focus:border-navy bg-white px-3 py-2.5 text-base text-navy leading-relaxed placeholder:text-muted-ink/70 focus-visible:outline-2 focus-visible:outline-navy resize-y"
      />
      {fromProfile && (
        <p className="text-sm text-muted-ink mt-1">
          Filled in from{" "}
          <Link href="/my-work" className="underline underline-offset-2 text-navy">
            My work
          </Link>
          . Change it here for this tool only.
        </p>
      )}
      <div className="flex items-center gap-2 flex-wrap mt-2">
        {mic && <MicButton onText={add} />}
        {example && !value.trim() && (
          <button type="button" onClick={() => onChange(example)} className="min-h-10 px-1 text-sm font-semibold text-navy underline underline-offset-2">
            Show me an example
          </button>
        )}
      </div>
    </div>
  );
}

export function TextField({ id, label, hint, value, onChange, placeholder }: { id: string; label: string; hint?: string; value: string; onChange: (v: string) => void; placeholder?: string }) {
  return (
    <div>
      <label htmlFor={id} className="block text-sm font-semibold text-navy">
        {label}
      </label>
      {hint && <p className="text-sm text-muted-ink mt-0.5">{hint}</p>}
      <input
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="mt-1.5 w-full min-h-12 rounded border-2 border-navy/30 focus:border-navy bg-white px-3 text-base text-navy placeholder:text-muted-ink/70 focus-visible:outline-2 focus-visible:outline-navy"
      />
    </div>
  );
}

/** A row of choices where one is picked. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <fieldset>
      <legend className="block text-sm font-semibold text-navy mb-1.5">{label}</legend>
      <div className="flex flex-wrap gap-2">
        {options.map((o) => (
          <QuietButton key={o.value} active={o.value === value} aria-pressed={o.value === value} onClick={() => onChange(o.value)}>
            {o.label}
          </QuietButton>
        ))}
      </div>
    </fieldset>
  );
}

export function DraftNote({ status }: { status: SaveStatus }) {
  if (status === "loading" || status === "idle") return null;
  const account = status === "account";
  return (
    <p className="inline-flex items-center gap-1.5 text-sm text-navy/80" aria-live="polite">
      {status === "saving" ? <Loader2 className="w-4 h-4 animate-spin" /> : account ? <Cloud className="w-4 h-4" /> : <CloudOff className="w-4 h-4" />}
      {status === "saving" ? "Saving your draft..." : account ? "Draft saved to your account" : "Draft kept on this device only"}
    </p>
  );
}

// ── Running an AI job ───────────────────────────────────────────────────────

/**
 * Runs one AI job and exposes the answer as it is written. `data` holds the
 * partial answer while it streams and the checked answer once it is done.
 */
export function useAIJob<T>() {
  const [data, setData] = useState<T | null>(null);
  const [stage, setStage] = useState<AIStage | null>(null);
  const [error, setError] = useState<AIRequestError | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);

  const run = useCallback(async (type: string, params: Record<string, unknown>, opts: { keep?: boolean } = {}): Promise<T | null> => {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setError(null);
    if (!opts.keep) setData(null);
    setStage("sending");
    try {
      const result = await streamAI<T>(type, params, {
        signal: ctrl.signal,
        onStage: (s) => !ctrl.signal.aborted && setStage(s),
        onPartial: (p) => !ctrl.signal.aborted && setData(p),
      });
      if (ctrl.signal.aborted) return null;
      setData(result);
      setStage(null);
      return result;
    } catch (err) {
      if (ctrl.signal.aborted) return null;
      setStage(null);
      setError(toAIError(err));
      return null;
    }
  }, []);

  const reset = useCallback(() => {
    abort.current?.abort();
    setData(null);
    setStage(null);
    setError(null);
  }, []);

  return { data, setData, stage, running: stage !== null, error, setError, run, reset };
}

const DEFAULT_LINES: Record<AIStage, string> = {
  sending: "Reading what you wrote",
  thinking: "Thinking it through",
  writing: "Writing it down",
};

/** One plain line saying what the coach is doing while an answer is on its way. */
export function CoachStatus({ stage, lines }: { stage: AIStage | null; lines?: Partial<Record<AIStage, string>> }) {
  if (!stage) return null;
  return (
    <p className="flex items-center gap-3 text-base font-semibold text-navy" role="status" aria-live="polite">
      <span className="flex gap-1" aria-hidden>
        {[0, 1, 2].map((i) => (
          <span key={i} className="ss-skew block w-2.5 h-4 bg-navy animate-pulse" style={{ animationDelay: `${i * 180}ms` }} />
        ))}
      </span>
      {(lines && lines[stage]) || DEFAULT_LINES[stage]}...
    </p>
  );
}

// ── The result card ─────────────────────────────────────────────────────────

const RESHAPES = [
  { how: "shorter", label: "Shorter" },
  { how: "plainer", label: "Plainer" },
  { how: "bolder", label: "Bolder" },
] as const;

interface ResultCardProps {
  episode: EpisodeNumber;
  /** The line itself. */
  text: string;
  /** Called when the participant edits or reshapes it. Omit to make it read-only. */
  onText?: (text: string) => void;
  /** Small label above the line. */
  label?: ReactNode;
  /** "headline" is the biggest type in the portal. */
  size?: "body" | "large" | "headline";
  quote?: boolean;
  pinned?: boolean;
  onPin?: () => void;
  /** Told to the AI when reshaping, so it knows what the line is for. */
  context?: string;
  /** Still being written: hide the actions until it is finished. */
  writing?: boolean;
  /** Mapping, notes and anything else that belongs under the line. */
  children?: ReactNode;
  /** "Use this in..." buttons and other actions. */
  actions?: ReactNode;
  className?: string;
}

export function ResultCard({ episode, text, onText, label, size = "large", quote, pinned, onPin, context, writing, children, actions, className }: ResultCardProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(text);
  const [busy, setBusy] = useState<string | null>(null);
  const [before, setBefore] = useState<string | null>(null);
  const [problem, setProblem] = useState("");
  const [copied, setCopied] = useState(false);

  const reshape = async (how: string) => {
    if (!onText) return;
    setBusy(how);
    setProblem("");
    try {
      const next = await callAI<string>("reshapeText", { text, how, context });
      setBefore(text);
      onText(next);
    } catch (err) {
      setProblem(toAIError(err).message);
    } finally {
      setBusy(null);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setProblem("Could not copy. Select the text and copy it yourself.");
    }
  };

  const type =
    size === "headline"
      ? "ss-say text-2xl sm:text-3xl leading-snug"
      : size === "large"
        ? "text-lg sm:text-xl leading-relaxed"
        : "text-base leading-relaxed";

  return (
    <article className={cn("rounded border-2 border-navy bg-white", pinned && cn("ring-4", EP[episode].ring), className)}>
      <div className="p-4 sm:p-6">
        {(label || onPin) && (
          <div className="flex items-start justify-between gap-3 mb-3">
            <div className="ss-label text-navy min-w-0 pt-1">{label}</div>
            {onPin && !writing && (
              <button
                type="button"
                onClick={onPin}
                aria-pressed={!!pinned}
                className={cn(
                  "shrink-0 inline-flex items-center gap-1.5 min-h-10 px-3.5 rounded border-2 border-navy text-sm font-semibold transition-colors",
                  pinned ? "bg-navy text-white" : "bg-white text-navy hover:bg-navy hover:text-white"
                )}
              >
                {pinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
                {pinned ? "Unpin" : "Pin"}
              </button>
            )}
          </div>
        )}

        {editing ? (
          <div className="space-y-2">
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              rows={Math.max(3, Math.ceil(draft.length / 60))}
              autoFocus
              aria-label="Edit this line"
              className="w-full rounded-md border border-navy/40 px-3 py-2.5 text-base text-navy leading-relaxed focus-visible:outline-2 focus-visible:outline-navy"
            />
            <div className="flex gap-2">
              <PrimaryButton
                onClick={() => {
                  if (draft.trim() && draft !== text) {
                    setBefore(text);
                    onText?.(draft.trim());
                  }
                  setEditing(false);
                }}
              >
                Keep my wording
              </PrimaryButton>
              <QuietButton onClick={() => setEditing(false)}>Cancel</QuietButton>
            </div>
          </div>
        ) : (
          <p className={cn("text-navy whitespace-pre-wrap", type)}>
            {quote && "“"}
            {text}
            {quote && !writing && "”"}
            {writing && <span className="inline-block w-2 h-5 ml-1 align-middle bg-navy/60 animate-pulse" aria-hidden />}
          </p>
        )}

        {children && <div className="mt-4">{children}</div>}
      </div>

      {!writing && !editing && (
        <div className={cn("flex items-center gap-2 flex-wrap px-4 sm:px-6 py-3 border-t-2 border-navy", EP[episode].light)}>
          {onText && (
            <>
              <QuietButton
                onClick={() => {
                  setDraft(text);
                  setEditing(true);
                }}
              >
                <Pencil className="w-4 h-4" /> Edit
              </QuietButton>
              {RESHAPES.map((r) => (
                <QuietButton key={r.how} onClick={() => reshape(r.how)} disabled={!!busy}>
                  {busy === r.how && <Loader2 className="w-4 h-4 animate-spin" />}
                  {r.label}
                </QuietButton>
              ))}
              {before !== null && (
                <QuietButton
                  onClick={() => {
                    onText(before);
                    setBefore(null);
                  }}
                >
                  <Undo2 className="w-4 h-4" /> Undo
                </QuietButton>
              )}
            </>
          )}
          <QuietButton onClick={copy}>
            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
            {copied ? "Copied" : "Copy"}
          </QuietButton>
          {actions && <span className="flex items-center gap-2 flex-wrap sm:ml-auto">{actions}</span>}
          {problem && <p className="basis-full text-sm text-red-800">{problem}</p>}
        </div>
      )}
    </article>
  );
}

// ── Carry it forward ────────────────────────────────────────────────────────

interface UseInProps extends Omit<Handover, "from"> {
  /** Button text, e.g. "Use in my Content Tool plan". */
  label: string;
  /** The tool it is leaving from, shown at the other end. */
  from: string;
}

/** Carries a line into another tool and opens it there. */
export function UseIn({ label, ...handover }: UseInProps) {
  const router = useRouter();
  return (
    <QuietButton
      onClick={() => {
        leaveHandover(handover);
        router.push(toolHref(handover.to));
      }}
    >
      {label} <ArrowRight className="w-4 h-4" />
    </QuietButton>
  );
}

/** Says where a carried line came from, at the receiving end. */
export function ArrivedNote({ from, what, onDismiss }: { from: string; what: string; onDismiss?: () => void }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded border-2 border-navy/30 focus:border-navy bg-white px-3 py-2.5 text-sm text-navy">
      <span>
        {what} carried over from the <strong>{from}</strong>.
      </span>
      {onDismiss && (
        <button type="button" onClick={onDismiss} className="underline underline-offset-2 shrink-0">
          OK
        </button>
      )}
    </div>
  );
}

/** One line of coaching on what to do with the result away from the screen. */
export function NextStep({ episode, children }: { episode: EpisodeNumber; children: ReactNode }) {
  return (
    <div className={cn("flex items-start gap-4 rounded border-l-8 p-5 sm:p-6", EP[episode].light, EP[episode].border)}>
      <div>
        <p className="ss-label text-navy">What to do next, away from the screen</p>
        <p className="text-base text-navy mt-1 leading-relaxed">{children}</p>
      </div>
    </div>
  );
}

/** A small heading inside the results side. */
export function SectionTitle({ children, note, page }: { children: ReactNode; note?: ReactNode; page?: boolean }) {
  return (
    <div className="flex items-baseline justify-between gap-3 flex-wrap">
      <h2 className={cn("text-navy", page ? "ss-h2" : "ss-h3")}>{children}</h2>
      {note && <span className="text-sm text-muted-ink">{note}</span>}
    </div>
  );
}
