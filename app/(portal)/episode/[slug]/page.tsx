"use client";

import { useState } from "react";
import { notFound, useParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ChevronDown } from "lucide-react";
import { getEpisode, type Episode } from "@/lib/episodes/data";
import { TOOL_ICONS, FallbackToolIcon } from "@/lib/episodes/icons";
import { DownloadCard } from "@/components/portal/DownloadCard";
import { EP, LINK_CARD, PageHeader, SectionTitle, Slant, WRAP, type EpisodeNumber } from "@/components/tool/kit";
import { cn } from "@/lib/utils";

function CoreIdeas({ episode }: { episode: Episode }) {
  const n = episode.number as EpisodeNumber;
  const [open, setOpen] = useState<number | null>(null);

  return (
    <section className={cn(WRAP, "py-12 sm:py-14")}>
      <SectionTitle note="Press one to read it in full">Core ideas</SectionTitle>
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-6 items-start">
        {episode.coreIdeas.map((idea, idx) => {
          const active = open === idx;
          return (
            <button
              key={idx}
              type="button"
              aria-expanded={active}
              onClick={() => setOpen(active ? null : idx)}
              className={cn(
                "w-full text-left rounded-lg border p-5 transition-colors",
                active ? cn("border-navy", EP[n].light) : "border-navy/15 bg-white hover:border-navy"
              )}
            >
              <span className={cn("ss-skew block w-8 h-3", EP[n].solid)} aria-hidden />
              <span className="block font-head font-extrabold tracking-wide text-lg text-navy mt-3">{idea.title}</span>
              <span className={cn("block text-base text-navy mt-1 leading-relaxed", !active && "line-clamp-2")}>{idea.description}</span>
              <span className="mt-3 inline-flex items-center gap-1 text-sm font-semibold text-navy">
                {active ? "Close" : "Read it"}
                <ChevronDown className={cn("w-4 h-4 transition-transform", active && "rotate-180")} />
              </span>
            </button>
          );
        })}
      </div>
    </section>
  );
}

export default function EpisodePage() {
  const params = useParams();
  const slug = params.slug as string;
  const episode = getEpisode(slug);
  if (!episode) notFound();
  const n = episode.number as EpisodeNumber;

  return (
    <div>
      <PageHeader
        tone="solid"
        episode={n}
        kicker={`Episode ${episode.number}: ${episode.subtitle}`}
        title={episode.title}
        idea={episode.description}
        back={{ href: "/", label: "All episodes" }}
      />

      <section className={cn(WRAP, "pt-10 sm:pt-12")}>
        <SectionTitle>Tools</SectionTitle>
        <div className="grid sm:grid-cols-2 gap-4 mt-6">
          {episode.tools.map((tool) => {
            const Icon = TOOL_ICONS[tool.icon] || FallbackToolIcon;
            return (
              <Link key={tool.id} href={tool.href} className={cn(LINK_CARD, "sm:p-6")}>
                <Slant className={cn(EP[n].solid, "w-12 h-12 shrink-0 self-start")}>
                  <Icon className="w-5 h-5 text-navy" />
                </Slant>
                <span className="font-head font-extrabold tracking-wide text-xl text-navy mt-4">{tool.title}</span>
                <span className="text-base text-navy mt-1 leading-relaxed flex-1">{tool.description}</span>
                <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-semibold text-navy underline underline-offset-4 decoration-2">
                  Open the tool <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <CoreIdeas episode={episode} />

      <section className={cn(EP[n].light, "border-t border-navy/10")}>
        <div className={cn(WRAP, "py-12 sm:py-14")}>
          <SectionTitle>Downloads</SectionTitle>
          <div className="grid sm:grid-cols-2 gap-4 mt-6">
            {episode.downloads.map((dl, idx) => (
              <DownloadCard key={idx} download={dl} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
