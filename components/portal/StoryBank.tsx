"use client";

// The Story Bank: everything the participant has kept, grouped by the tool it
// came from, with their best single lines gathered at the top.

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Bookmark, Check, Copy, Download, Loader2, Trash2 } from "lucide-react";
import { listSaved, deleteSaved, toAIError, type AIRequestError, type SavedItem } from "@/lib/aiClient";
import { AIErrorNotice } from "@/components/portal/AIErrorNotice";
import { TOOL_LABELS, savedItemText } from "@/lib/savedText";
import { isInternalRow } from "@/lib/workspace";
import { Slant, toolHref } from "@/components/tool/kit";

function download(filename: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

const date = (iso: string) => new Date(iso).toLocaleDateString("en-IE", { day: "numeric", month: "short", year: "numeric" });

// Where each kind of saved item was made, and its episode colour.
const SOURCE: Record<string, { toolId: string; colour: string }> = {
  "content-tool": { toolId: "content-tool", colour: "bg-ep3" },
  metaphor: { toolId: "metaphor-generator", colour: "bg-ep1" },
  language: { toolId: "language-analyser", colour: "bg-ep1" },
  opposites: { toolId: "opposites", colour: "bg-ep1" },
  opening: { toolId: "opposites", colour: "bg-ep1" },
  prism: { toolId: "prisming", colour: "bg-ep2" },
  "should-statement": { toolId: "should-statement", colour: "bg-ep2" },
  "interview-prep": { toolId: "interview-prep", colour: "bg-ep3" },
  practice: { toolId: "interview-prep", colour: "bg-ep3" },
  "audience-planner": { toolId: "audience-planner", colour: "bg-ep3" },
};

// The single lines worth saying out loud: statements, metaphors, openings, soundbites.
const LINE_KEYS = /^(metaphor|statement|line|opening|chosen|introduction|soundbite|customShouldStatement|selectedShouldStatement)$/;
function bestLines(data: unknown, out: string[] = [], key = ""): string[] {
  if (typeof data === "string") {
    const t = data.trim();
    if (LINE_KEYS.test(key) && t.length > 12 && t.length < 420 && !/^\[.*\]$/.test(t)) out.push(t);
  } else if (Array.isArray(data)) data.forEach((d) => bestLines(d, out, key));
  else if (data && typeof data === "object") Object.entries(data).forEach(([k, v]) => bestLines(v, out, k));
  return out;
}

const btn = "inline-flex items-center gap-1.5 min-h-10 px-3 rounded-md border border-navy/25 bg-white hover:border-navy text-sm font-medium text-navy disabled:opacity-60";

export function StoryBank() {
  const [items, setItems] = useState<SavedItem[] | null>(null);
  const [error, setError] = useState<AIRequestError | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      // Remembered drafts and the My work profile are kept in the same table; they are not Story Bank items.
      setItems((await listSaved()).filter((it) => !isInternalRow(it.tool)));
    } catch (err) {
      setError(toAIError(err));
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const groups = useMemo(() => {
    const g = new Map<string, SavedItem[]>();
    (items || []).forEach((it) => g.set(it.tool, [...(g.get(it.tool) || []), it]));
    return [...g.entries()];
  }, [items]);

  const lines = useMemo(() => {
    const seen = new Set<string>();
    const out: { text: string; tool: string }[] = [];
    (items || []).forEach((it) =>
      bestLines(it.data).forEach((text) => {
        if (seen.has(text)) return;
        seen.add(text);
        out.push({ text, tool: it.tool });
      })
    );
    return out.slice(0, 40);
  }, [items]);

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      // Copying is blocked in this browser: leave the button as it is.
    }
  };

  const handleDelete = async (it: SavedItem) => {
    if (!window.confirm(`Delete "${it.title}" from your Story Bank? This cannot be undone.`)) return;
    setDeleting(it.id);
    try {
      await deleteSaved(it.id);
      setItems((prev) => (prev || []).filter((x) => x.id !== it.id));
    } catch (err) {
      setError(toAIError(err));
    } finally {
      setDeleting(null);
    }
  };

  const downloadAll = () => {
    const text = (items || [])
      .map((it) => `${TOOL_LABELS[it.tool] || it.tool}: ${it.title} (${date(it.updated_at)})\n${"-".repeat(40)}\n${savedItemText(it.tool, it.data)}`)
      .join("\n\n\n");
    download("story-bank.txt", `MY STORY BANK\nStory Studio, storystudio.ie\n\n${text}\n`);
  };

  return (
    <div>
      <div className="bg-navy text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 flex items-start justify-between gap-4 flex-wrap">
          <div className="flex items-start gap-4">
            <Slant className="bg-ep2 w-12 h-12 shrink-0 mt-0.5">
              <Bookmark className="w-5 h-5 text-navy" />
            </Slant>
            <div>
              <h1 className="text-2xl sm:text-3xl leading-tight">My Story Bank</h1>
              <p className="text-base text-on-navy mt-1.5 max-w-xl leading-relaxed">
                Everything you have kept from the tools: your plans, metaphors, opening lines and
                practice sessions. &ldquo;Note down good lines when you hear them.&rdquo; This is where they live.
              </p>
            </div>
          </div>
          {items && items.length > 0 && (
            <button type="button" onClick={downloadAll} className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-md border border-white/50 text-sm font-medium text-white hover:bg-white/10">
              <Download className="w-4 h-4" /> Download everything
            </button>
          )}
        </div>
      </div>

      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-8 space-y-10">
        {error && <AIErrorNotice error={error} onRetry={load} />}

        {!items && !error && (
          <p className="text-base text-navy inline-flex items-center gap-2">
            <Loader2 className="w-4 h-4 animate-spin" /> Loading your saved work...
          </p>
        )}

        {items && items.length === 0 && (
          <div className="rounded-lg border border-dashed border-navy/25 bg-ep2-light p-6 text-base text-navy leading-relaxed">
            Nothing saved yet. Use the <strong>Save to Story Bank</strong> button in any tool, or start with the{" "}
            <Link href="/episode/3-audience/content-tool" className="underline underline-offset-2 font-medium">
              Content Tool
            </Link>
            , which saves your plan as you go.
          </div>
        )}

        {lines.length > 0 && (
          <section className="space-y-3">
            <div>
              <h2 className="text-xl text-navy">My best lines</h2>
              <p className="text-base text-navy/80 mt-1">Your statements, metaphors, openings and soundbites in one place. Tap one to copy it.</p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {lines.map((l, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => copy(`line${i}`, l.text)}
                  className="group flex gap-3 text-left rounded-lg border border-navy/15 bg-white hover:border-navy p-4"
                >
                  <span className={`ss-skew ${SOURCE[l.tool]?.colour || "bg-navy"} w-2.5 shrink-0 self-stretch`} aria-hidden />
                  <span className="min-w-0">
                    <span className="block text-lg text-navy leading-snug">{l.text}</span>
                    <span className="mt-2 flex items-center gap-1.5 text-sm text-muted-ink">
                      {copied === `line${i}` ? (
                        <>
                          <Check className="w-4 h-4" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" /> {TOOL_LABELS[l.tool] || l.tool}
                        </>
                      )}
                    </span>
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {groups.map(([tool, list]) => {
          const src = SOURCE[tool];
          return (
            <section key={tool} className="space-y-3">
              <div className="flex items-center gap-3">
                <span className={`ss-skew ${src?.colour || "bg-navy"} w-6 h-3`} aria-hidden />
                <h2 className="text-xl text-navy">
                  {TOOL_LABELS[tool] || tool} <span className="text-base font-normal text-muted-ink">({list.length})</span>
                </h2>
              </div>
              {list.map((it) => {
                const isOpen = open === it.id;
                const text = savedItemText(it.tool, it.data);
                return (
                  <div key={it.id} className="rounded-lg border border-navy/15 bg-white">
                    <button
                      type="button"
                      onClick={() => setOpen(isOpen ? null : it.id)}
                      className="w-full min-h-12 text-left px-4 py-3 flex items-center justify-between gap-3"
                      aria-expanded={isOpen}
                    >
                      <span className="text-base font-semibold text-navy line-clamp-1">{it.title}</span>
                      <span className="text-sm text-muted-ink shrink-0">{date(it.updated_at)}</span>
                    </button>
                    {isOpen && (
                      <div className="px-4 pb-4 space-y-3">
                        <pre className="whitespace-pre-wrap font-sans text-base text-navy leading-relaxed bg-ep2-light rounded-md p-4">{text}</pre>
                        <div className="flex gap-2 flex-wrap">
                          {it.tool === "content-tool" ? (
                            <Link href={`/episode/3-audience/content-tool?plan=${it.id}`} className="inline-flex items-center gap-1.5 min-h-10 px-3 rounded-md bg-navy text-white text-sm font-semibold">
                              Open in the Content Tool <ArrowRight className="w-4 h-4" />
                            </Link>
                          ) : (
                            src && (
                              <Link href={toolHref(src.toolId)} className={btn}>
                                Go to the tool <ArrowRight className="w-4 h-4" />
                              </Link>
                            )
                          )}
                          <button type="button" onClick={() => copy(it.id, `${it.title}\n\n${text}`)} className={btn}>
                            {copied === it.id ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            {copied === it.id ? "Copied" : "Copy"}
                          </button>
                          <button
                            type="button"
                            onClick={() => download(`${it.title.slice(0, 40).replace(/[^\w ]+/g, "").trim() || "story-bank-item"}.txt`, `${it.title}\n\n${text}\n`)}
                            className={btn}
                          >
                            <Download className="w-4 h-4" /> Download
                          </button>
                          <button type="button" onClick={() => handleDelete(it)} disabled={deleting === it.id} className={`${btn} text-red-800`}>
                            <Trash2 className="w-4 h-4" /> {deleting === it.id ? "Deleting..." : "Delete"}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}
      </div>
    </div>
  );
}
