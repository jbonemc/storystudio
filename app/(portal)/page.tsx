"use client";

import Link from "next/link";
import { ArrowRight, Download, FileText } from "lucide-react";
import { episodes } from "@/lib/episodes/data";
import { TOOL_ICONS as ICONS, FallbackToolIcon } from "@/lib/episodes/icons";
import Walkthrough, { useWalkthrough } from "@/components/portal/Walkthrough";
import { createClient } from "@/lib/supabase/client";
import { EP, LINK_CARD, SectionTitle, Slant, WRAP, type EpisodeNumber } from "@/components/tool/kit";
import { cn } from "@/lib/utils";

const RESOURCES = [
  { name: "Story Studio Handbook", file: "story-studio-handbook.pdf", description: "The complete Story Studio reference guide" },
  { name: "Episode 1: Language", file: "episode-1-language.pdf", description: "Building blocks: visual, emotional, and logical language" },
  { name: "Episode 2: Story", file: "episode-2--story.pdf", description: "Story structures: PIP, setup-conflict-resolution, past-event-present" },
  { name: "Episode 3: Audience", file: "episode-3--audience-.pdf", description: "Sharing your story: delivery, interviews, and adaptation" },
  { name: "Content Tool", file: "content-tool.pdf", description: "The 13-item communication planning template" },
];

// A suggested order for working alone: say what you do, find what it stands
// for, build the plan, then practise it.
const ROUTE = [
  { title: "Describe your work once", body: "Every tool opens with it already filled in.", action: "Open My work", href: "/my-work", colour: "bg-navy" },
  { title: "Find your Should Statement", body: "The one sentence that says what your work is fighting for.", action: "Open the builder", href: "/episode/2-story/should-statement", colour: "bg-ep2" },
  { title: "Build your plan", body: "Why, Who, three messages with their proof, and your Watchout.", action: "Open the Content Tool", href: "/episode/3-audience/content-tool", colour: "bg-ep3" },
  { title: "Practise it out loud", body: "Answer real questions and get coaching on what you said.", action: "Open Interview Prep", href: "/episode/3-audience/interview-prep", colour: "bg-ep3" },
];

const HOW = [
  { title: "Review", desc: "Revisit core ideas from each episode: visual, emotional, and logical language; story structure; audience adaptation.", colour: "bg-ep1" },
  { title: "Practise", desc: "Use AI tools to apply what you learned. Generate metaphors, analyse language, build your plan, prep for interviews.", colour: "bg-ep2" },
  { title: "Download", desc: "Take worksheets, the Content Tool template, and interview guides with you. Keep building your skills after the course.", colour: "bg-ep3" },
];

export default function DashboardPage() {
  const tour = useWalkthrough();

  return (
    <div>
      <Walkthrough open={tour.open} onClose={tour.close} />

      {/* Navy opening. The three slants are the logo's own shape, large. */}
      <div className="bg-navy text-white relative overflow-hidden">
        <div className="absolute inset-y-0 right-0 hidden md:flex items-stretch gap-5 pr-10 lg:pr-24" aria-hidden>
          <span className="ss-skew block w-20 lg:w-28 bg-ep1" />
          <span className="ss-skew block w-20 lg:w-28 bg-ep2" />
          <span className="ss-skew block w-20 lg:w-28 bg-ep3" />
        </div>
        <div className={cn(WRAP, "relative pt-12 pb-24 sm:pt-16 sm:pb-28")}>
          <h1 className="text-3xl sm:text-5xl leading-tight max-w-xl">Three episodes. Nine AI tools. Unlimited practice.</h1>
          <p className="text-base sm:text-lg text-on-navy mt-4 max-w-md leading-relaxed">
            Your participant portal. Review, practise, download.
          </p>
          <button
            type="button"
            onClick={tour.show}
            className="mt-6 inline-flex items-center min-h-11 px-5 rounded-md border border-white/60 text-base font-semibold text-white hover:bg-white/10 transition-colors"
          >
            Take the tour
          </button>
        </div>
      </div>

      {/* The three episodes, each in its own colour, sitting over the navy. */}
      <div className={cn(WRAP, "-mt-14 relative")}>
        <div className="grid md:grid-cols-3 gap-4">
          {episodes.map((ep) => {
            const n = ep.number as EpisodeNumber;
            return (
              <Link key={ep.slug} href={`/episode/${ep.slug}`} className={cn(EP[n].solid, "group flex flex-col rounded-lg p-5 sm:p-6 border border-transparent hover:border-navy transition-colors")}>
                <span className="text-sm font-semibold text-navy">Episode {ep.number}</span>
                <h2 className="text-2xl sm:text-3xl text-navy mt-1">{ep.title}</h2>
                <p className="text-base text-navy mt-1">{ep.subtitle}</p>
                <ul className="space-y-2 mt-5">
                  {ep.tools.map((tool) => {
                    const Icon = ICONS[tool.icon] || FallbackToolIcon;
                    return (
                      <li key={tool.id} className="flex items-center gap-2.5 rounded-md bg-white/60 px-3 py-2 text-sm font-medium text-navy">
                        <Icon className="w-4 h-4 shrink-0" />
                        {tool.title}
                      </li>
                    );
                  })}
                </ul>
                <span className="mt-auto pt-5 inline-flex items-center gap-1.5 text-sm font-semibold text-navy underline underline-offset-4 decoration-2">
                  Open {ep.title} <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* A suggested route for someone working alone after the course */}
      <section className={cn(WRAP, "pt-14 sm:pt-16")}>
        <SectionTitle>Not sure where to start?</SectionTitle>
        <p className="text-base text-navy mt-2 max-w-2xl leading-relaxed">
          Follow this route. Each tool hands what you make to the next one, and everything you keep
          is waiting in your Story Bank.
        </p>
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-6">
          {ROUTE.map((r) => (
            <Link key={r.href} href={r.href} className={LINK_CARD}>
              <span className={`ss-skew ${r.colour} w-8 h-3`} aria-hidden />
              <span className="font-head font-extrabold tracking-wide text-lg text-navy mt-3">{r.title}</span>
              <span className="text-base text-navy mt-1 leading-relaxed flex-1">{r.body}</span>
              <span className="text-sm font-semibold text-navy mt-3 underline underline-offset-4 decoration-2">{r.action}</span>
            </Link>
          ))}
        </div>
      </section>

      <section className={cn(WRAP, "py-14 sm:py-16")}>
        <SectionTitle>How the portal works</SectionTitle>
        <div className="grid sm:grid-cols-3 gap-6 sm:gap-8 mt-6">
          {HOW.map((item) => (
            <div key={item.title}>
              <span className={`ss-skew block ${item.colour} w-8 h-3`} aria-hidden />
              <h3 className="text-lg text-navy mt-3">{item.title}</h3>
              <p className="text-base text-navy mt-1 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      <ResourcesSection />
    </div>
  );
}

function ResourcesSection() {
  const supabase = createClient();

  async function handleDownload(file: string, name: string) {
    const { data, error } = await supabase.storage
      .from("resources")
      .createSignedUrl(file, 60);

    if (error || !data?.signedUrl) {
      alert("Unable to download. Please try again.");
      return;
    }

    const a = document.createElement("a");
    a.href = data.signedUrl;
    a.download = name + ".pdf";
    a.click();
  }

  return (
    <section className="bg-ep1-light border-t border-navy/10">
      <div className={cn(WRAP, "py-14 sm:py-16")}>
        <SectionTitle note="PDFs to keep">Resources</SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6">
          {RESOURCES.map((resource) => (
            <button key={resource.file} type="button" onClick={() => handleDownload(resource.file, resource.name)} className={LINK_CARD}>
              <span className="flex items-start justify-between gap-3 w-full">
                <Slant className="bg-ep1 w-10 h-10 shrink-0">
                  <FileText className="w-5 h-5 text-navy" />
                </Slant>
                <Download className="w-4 h-4 text-navy mt-1" />
              </span>
              <span className="font-head font-extrabold tracking-wide text-lg text-navy mt-3">{resource.name}</span>
              <span className="text-base text-navy mt-1 leading-relaxed">{resource.description}</span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
