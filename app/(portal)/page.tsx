"use client";

import Link from "next/link";
import { ArrowRight, Download } from "lucide-react";
import { episodes } from "@/lib/episodes/data";
import { TOOL_ICONS as ICONS, FallbackToolIcon } from "@/lib/episodes/icons";
import Walkthrough, { useWalkthrough } from "@/components/portal/Walkthrough";
import { createClient } from "@/lib/supabase/client";
import { EP, LINK_CARD, SectionTitle, WRAP, type EpisodeNumber } from "@/components/tool/kit";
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
  { title: "Describe your work once", body: "Every tool opens with it already filled in.", action: "Open My work", href: "/my-work", accent: "[--ss-accent:var(--color-navy)]" },
  { title: "Find your Should Statement", body: "The one sentence that says what your work is fighting for.", action: "Open the builder", href: "/episode/2-story/should-statement", accent: "[--ss-accent:var(--color-ep2)]" },
  { title: "Build your plan", body: "Why, Who, three messages with their proof, and your Watchout.", action: "Open the Content Tool", href: "/episode/3-audience/content-tool", accent: "[--ss-accent:var(--color-ep3)]" },
  { title: "Practise it out loud", body: "Answer real questions and get coaching on what you said.", action: "Open Interview Prep", href: "/episode/3-audience/interview-prep", accent: "[--ss-accent:var(--color-ep3)]" },
];

const HOW = [
  { title: "Review", desc: "Revisit core ideas from each episode: visual, emotional, and logical language; story structure; audience adaptation.", colour: "border-ep1" },
  { title: "Practise", desc: "Use AI tools to apply what you learned. Generate metaphors, analyse language, build your plan, prep for interviews.", colour: "border-ep2" },
  { title: "Download", desc: "Take worksheets, the Content Tool template, and interview guides with you. Keep building your skills after the course.", colour: "border-ep3" },
];

export default function DashboardPage() {
  const tour = useWalkthrough();

  return (
    <div>
      <Walkthrough open={tour.open} onClose={tour.close} />

      {/* Navy opening. The three slants are the logo's own shape, large. */}
      <div className="bg-navy text-white relative overflow-hidden border-t-2 border-navy-light">
        <div className="absolute inset-y-0 right-0 hidden md:flex items-stretch gap-4 pr-8 lg:pr-20" aria-hidden>
          <span className="ss-skew block w-16 lg:w-24 bg-ep1" />
          <span className="ss-skew block w-16 lg:w-24 bg-ep2" />
          <span className="ss-skew block w-16 lg:w-24 bg-ep3" />
        </div>
        <div className={cn(WRAP, "relative pt-12 pb-28 sm:pt-16 sm:pb-32")}>
          <p className="ss-label text-ep2">Your participant portal</p>
          <h1 className="ss-display mt-4 max-w-3xl">
            Three episodes.
            <br />
            Nine AI tools.
            <br />
            Unlimited practice.
          </h1>
          <p className="text-lg text-on-navy mt-6 max-w-md">Review, practise, download.</p>
          <button
            type="button"
            onClick={tour.show}
            className="mt-6 inline-flex items-center min-h-12 px-6 rounded bg-ep2 text-navy text-base font-semibold hover:bg-white transition-colors"
          >
            Take the tour
          </button>
        </div>
      </div>

      {/* The episode overview: the one place the three pastels appear together. */}
      <div className={cn(WRAP, "-mt-16 relative")}>
        <div className="grid md:grid-cols-3 gap-6">
          {episodes.map((ep) => {
            const n = ep.number as EpisodeNumber;
            return (
              <Link key={ep.slug} href={`/episode/${ep.slug}`} className={cn(LINK_CARD, EP[n].accent)}>
                <span className="ss-label text-muted-ink">Episode {ep.number}</span>
                <h2 className="ss-h2 text-navy mt-2">{ep.title}</h2>
                <p className="text-base text-navy mt-2 leading-normal">{ep.subtitle}</p>
                <ul className="mt-6 border-t-2 border-navy">
                  {ep.tools.map((tool) => {
                    const Icon = ICONS[tool.icon] || FallbackToolIcon;
                    return (
                      <li key={tool.id} className="flex items-center gap-3 py-2.5 border-b border-navy/20 text-base text-navy leading-snug">
                        <Icon className="w-4 h-4 shrink-0" />
                        {tool.title}
                      </li>
                    );
                  })}
                </ul>
                <span className="mt-auto pt-6">
                  <span className="ss-link inline-flex items-center gap-1.5 text-base">
                    Open {ep.title} <ArrowRight className="w-4 h-4" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      {/* A suggested route for someone working alone after the course */}
      <section className={cn(WRAP, "pt-16 sm:pt-24")}>
        <SectionTitle page>Not sure where to start?</SectionTitle>
        <p className="text-lg text-navy mt-4 max-w-2xl">
          Follow this route. Each tool hands what you make to the next one, and everything you keep
          is waiting in your Story Bank.
        </p>
        <ol className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6 mt-8">
          {ROUTE.map((r, i) => (
            <li key={r.href} className="flex">
              <Link href={r.href} className={cn(LINK_CARD, r.accent, "w-full")}>
                <span className="ss-label text-muted-ink">Step {i + 1}</span>
                <span className="ss-title text-navy mt-2">{r.title}</span>
                <span className="text-base text-navy mt-2 leading-normal flex-1">{r.body}</span>
                <span className="pt-6">
                  <span className="ss-link text-base">{r.action}</span>
                </span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className={cn(WRAP, "py-16 sm:py-24")}>
        <SectionTitle page>How the portal works</SectionTitle>
        <div className="grid sm:grid-cols-3 gap-8 mt-8">
          {HOW.map((item) => (
            <div key={item.title} className={cn("border-t-8 pt-4", item.colour)}>
              <h3 className="ss-h3 text-navy">{item.title}</h3>
              <p className="text-base text-navy mt-2">{item.desc}</p>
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
    <section className="border-t-2 border-navy bg-ep1-light [--ss-accent:var(--color-ep1)]">
      <div className={cn(WRAP, "py-16 sm:py-24")}>
        <SectionTitle page note="PDFs to keep">
          Resources
        </SectionTitle>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mt-8">
          {RESOURCES.map((resource) => (
            <button key={resource.file} type="button" onClick={() => handleDownload(resource.file, resource.name)} className={LINK_CARD}>
              <span className="ss-title text-navy">{resource.name}</span>
              <span className="text-base text-navy mt-2 leading-normal flex-1">{resource.description}</span>
              <span className="pt-6">
                <span className="ss-link inline-flex items-center gap-1.5 text-base">
                  <Download className="w-4 h-4" /> Download the PDF
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
