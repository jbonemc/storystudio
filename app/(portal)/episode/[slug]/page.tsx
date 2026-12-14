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
    <section className={cn(WRAP, "py-16 sm:py-24")}>
      <SectionTitle page note="Press one to read it in full">
        Core ideas
      </SectionTitle>
      <div className="mt-8 border-t-2 border-navy">
        {episode.coreIdeas.map((idea, idx) => {
          const active = open === idx;
          return (
            <div key={idx} className={cn("border-b-2 border-navy", active && EP[n].light)}>
              <button
                type="button"
                aria-expanded={active}
                onClick={() => setOpen(active ? null : idx)}
                className="w-full flex items-center justify-between gap-4 text-left py-4 px-2 sm:px-4"
              >
                <span className="ss-title text-navy">{idea.title}</span>
                <ChevronDown className={cn("w-5 h-5 shrink-0 text-navy transition-transform", active && "rotate-180")} />
              </button>
              {active && <p className="text-base text-navy max-w-3xl px-2 sm:px-4 pb-6">{idea.description}</p>}
            </div>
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
    <div className={EP[n].accent}>
      <PageHeader
        episode={n}
        label={`Episode ${episode.number}`}
        title={episode.title}
        idea={episode.subtitle}
        back={{ href: "/", label: "All episodes" }}
      />

      <section className={cn(WRAP, "pt-12 sm:pt-16")}>
        <p className="text-lg sm:text-xl text-navy max-w-3xl leading-relaxed">{episode.description}</p>
      </section>

      <section className={cn(WRAP, "pt-12 sm:pt-16")}>
        <SectionTitle page>Tools</SectionTitle>
        <div className="grid md:grid-cols-2 gap-6 mt-8">
          {episode.tools.map((tool) => {
            const Icon = TOOL_ICONS[tool.icon] || FallbackToolIcon;
            return (
              <Link key={tool.id} href={tool.href} className={LINK_CARD}>
                <span className="flex items-center gap-4">
                  <Slant className={cn(EP[n].solid, "w-11 h-11 shrink-0")}>
                    <Icon className="w-5 h-5 text-navy" />
                  </Slant>
                  <span className="ss-title text-navy">{tool.title}</span>
                </span>
                <span className="text-base text-navy mt-4 flex-1">{tool.description}</span>
                <span className="pt-6">
                  <span className="ss-link inline-flex items-center gap-1.5 text-base">
                    Open the tool <ArrowRight className="w-4 h-4" />
                  </span>
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      <CoreIdeas episode={episode} />

      <section className={cn(EP[n].light, "border-t-2 border-navy")}>
        <div className={cn(WRAP, "py-16 sm:py-24")}>
          <SectionTitle page>Downloads</SectionTitle>
          <div className="grid md:grid-cols-2 gap-6 mt-8">
            {episode.downloads.map((dl, idx) => (
              <DownloadCard key={idx} download={dl} />
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
