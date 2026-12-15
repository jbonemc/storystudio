import { cn } from "@/lib/utils";

// Story Studio's own icons, drawn for the portal in December 2026: navy plus one
// episode pastel, on a transparent ground. They sit straight on the page, so
// never put a tile or slant behind one. Files are in public/icons; the two
// "-on-navy" versions are for the navigation bar.
export type IconName =
  | "metaphor-generator" | "language-analyser" | "opposites-device"
  | "prisming-tool" | "should-statement-builder"
  | "content-tool" | "interview-prep-coach" | "audience-and-persuasion-planner" | "q-and-a-drill"
  | "my-work" | "my-work-on-navy" | "story-bank" | "story-bank-on-navy" | "download"
  | "language-episode" | "story-episode" | "audience-episode";

export const EPISODE_ICON: Record<number, IconName> = {
  1: "language-episode",
  2: "story-episode",
  3: "audience-episode",
};

/** Always decorative: the name of the thing is written beside it. */
export function Icon({ name, className }: { name: IconName; className?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={`/icons/${name}.svg`} alt="" width={64} height={64} className={cn("shrink-0", className)} />;
}
