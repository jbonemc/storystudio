"use client";

// Stage one of the Interview Prep Coach: the briefing sheet. One page with the
// three messages across the top, the likely questions with answers to edit
// into their own words, the blocking and bridging lines, and delivery tips for
// the format. It prints as a cue card.

import { Printer } from "lucide-react";
import { QuietButton, ResultCard, Slant } from "@/components/tool/kit";

export interface Briefing {
  /** Messages the coach inferred, when the participant gave none. */
  messages?: string[];
  likelyQuestions?: { question?: string; suggestedAnswer?: string }[];
  blockingBridging?: { scenario?: string; block?: string; bridge?: string }[];
  deliveryTips?: string[];
}

interface Props {
  briefing: Briefing;
  /** The three messages to show across the top. */
  messages: string[];
  /** True when the coach suggested the messages because none were given. */
  inferred?: boolean;
  /** e.g. "Live radio, about 5 minutes, hostile interviewer". */
  setup: string;
  /** e.g. "live radio": used in the delivery tips heading. */
  format: string;
  topic: string;
  /** Still being written: nothing can be edited yet. */
  writing?: boolean;
  /** Called when the participant rewrites a suggested answer. */
  onAnswer?: (index: number, text: string) => void;
}

const ORDINALS = ["First", "Second", "Third"];

export function BriefingSheet({ briefing, messages, inferred, setup, format, topic, writing, onAnswer }: Props) {
  const questions = (briefing.likelyQuestions || []).filter((q) => q && q.question);
  const blocks = (briefing.blockingBridging || []).filter((b) => b && b.scenario);
  const tips = (briefing.deliveryTips || []).filter(Boolean);
  const shown = messages.filter((m) => m && m.trim());

  return (
    <>
      <article className="rounded-lg border border-navy/15 bg-white overflow-hidden">
        <header className="bg-navy text-white px-4 sm:px-6 py-4 sm:py-5">
          <p className="text-sm font-semibold flex items-center gap-3">
            <Slant className="bg-ep3 w-3 h-6 shrink-0" />
            Your briefing
          </p>
          <p className="font-head font-extrabold text-xl sm:text-2xl leading-snug mt-2">{setup}</p>
        </header>

        {shown.length > 0 && (
          <section className="bg-ep3-light px-4 sm:px-6 py-5 border-b border-navy/10">
            <h2 className="text-base text-navy">Your three messages</h2>
            <p className="text-sm text-navy/80 mt-1">
              {inferred ? "You gave none, so these are suggestions drawn from your topic. Change them in the set-up panel." : "Every answer finishes on one of these."}
            </p>
            <ol className="grid gap-3 sm:grid-cols-3 mt-3">
              {shown.map((m, i) => (
                <li key={i} className="rounded-md bg-white border border-navy/20 p-3">
                  <p className="text-sm font-semibold text-navy">{ORDINALS[i] || "Also"}</p>
                  <p className="text-base sm:text-lg font-medium text-navy leading-snug mt-1">{m}</p>
                </li>
              ))}
            </ol>
          </section>
        )}

        <div className="px-4 sm:px-6 py-5 space-y-8">
          {questions.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="text-lg text-navy">The questions to expect</h2>
                <p className="text-sm text-muted-ink mt-1">The answers are a starting point. Edit each one into words you would really say.</p>
              </div>
              {questions.map((q, i) => (
                <ResultCard
                  key={i}
                  episode={3}
                  size="body"
                  label={<span className="text-base sm:text-lg font-semibold leading-snug">{q.question}</span>}
                  text={q.suggestedAnswer || ""}
                  onText={writing || !onAnswer ? undefined : (t) => onAnswer(i, t)}
                  context={`A spoken answer in a ${format} interview to the question "${q.question}". Topic: ${topic.slice(0, 600)}`}
                  writing={writing && i === questions.length - 1 && !blocks.length}
                />
              ))}
            </section>
          )}

          {blocks.length > 0 && (
            <section className="space-y-3">
              <div>
                <h2 className="text-lg text-navy">If it gets difficult: block, then bridge</h2>
                <p className="text-sm text-muted-ink mt-1">“It works when it is done quickly, warmly and with a smile.”</p>
              </div>
              <div className="grid gap-3 md:grid-cols-2">
                {blocks.map((b, i) => (
                  <div key={i} className="rounded-md border border-navy/20 overflow-hidden">
                    <p className="bg-ep3-light px-3 py-2.5 text-base font-semibold text-navy leading-snug">
                      <span className="block text-sm font-medium">If they ask</span>
                      {b.scenario}
                    </p>
                    <dl className="px-3 py-3 space-y-2.5">
                      {b.block && (
                        <div>
                          <dt className="text-sm font-semibold text-navy">Block</dt>
                          <dd className="text-base text-navy leading-relaxed">{b.block}</dd>
                        </div>
                      )}
                      {b.bridge && (
                        <div className="border-l-4 border-ep3 pl-3">
                          <dt className="text-sm font-semibold text-navy">Bridge</dt>
                          <dd className="text-base text-navy leading-relaxed">{b.bridge}</dd>
                        </div>
                      )}
                    </dl>
                  </div>
                ))}
              </div>
            </section>
          )}

          {tips.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-lg text-navy">On the day: {format}</h2>
              <ul className="space-y-2.5">
                {tips.map((t, i) => (
                  <li key={i} className="flex gap-3 text-base text-navy leading-relaxed">
                    <span className="ss-skew block w-2.5 h-5 bg-ep3 border border-navy/40 shrink-0 mt-0.5" aria-hidden />
                    {t}
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      </article>

      {/* The printed cue card: the same content, laid out for paper. */}
      {!writing && (
        <div id="ss-cue-card" className="hidden text-navy">
          <style>{`@media print {
  body *:not(:has(#ss-cue-card)):not(#ss-cue-card):not(#ss-cue-card *) { display: none !important; }
  #ss-cue-card { display: block !important; font-size: 11pt; line-height: 1.4; }
  #ss-cue-card h1 { font-size: 15pt; margin: 0 0 2pt; }
  #ss-cue-card h2 { font-size: 11pt; margin: 12pt 0 4pt; border-bottom: 1pt solid #0D1B4A; padding-bottom: 2pt; }
  #ss-cue-card p, #ss-cue-card li { margin: 0 0 4pt; }
  #ss-cue-card ol, #ss-cue-card ul { margin: 0; padding-left: 14pt; }
  #ss-cue-card .cue-item { break-inside: avoid; margin-bottom: 7pt; }
}`}</style>
          <h1>Cue card: {setup}</h1>
          <p>{topic.slice(0, 300)}</p>
          {shown.length > 0 && (
            <>
              <h2>Your three messages</h2>
              <ol>
                {shown.map((m, i) => (
                  <li key={i}>
                    <strong>{m}</strong>
                  </li>
                ))}
              </ol>
            </>
          )}
          {questions.length > 0 && (
            <>
              <h2>The questions to expect</h2>
              {questions.map((q, i) => (
                <div key={i} className="cue-item">
                  <p>
                    <strong>{q.question}</strong>
                  </p>
                  <p>{q.suggestedAnswer}</p>
                </div>
              ))}
            </>
          )}
          {blocks.length > 0 && (
            <>
              <h2>If it gets difficult: block, then bridge</h2>
              {blocks.map((b, i) => (
                <div key={i} className="cue-item">
                  <p>
                    <strong>If they ask:</strong> {b.scenario}
                  </p>
                  <p>
                    <strong>Block:</strong> {b.block}
                  </p>
                  <p>
                    <strong>Bridge:</strong> {b.bridge}
                  </p>
                </div>
              ))}
            </>
          )}
          {tips.length > 0 && (
            <>
              <h2>On the day: {format}</h2>
              <ul>
                {tips.map((t, i) => (
                  <li key={i}>{t}</li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </>
  );
}

/** Prints the cue card. The sheet above must be on the page. */
export function PrintCueCard() {
  return (
    <QuietButton onClick={() => window.print()}>
      <Printer className="w-4 h-4" /> Print as a cue card
    </QuietButton>
  );
}
