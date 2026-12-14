"use client";

import Link from "next/link";
import { useProfile } from "@/lib/workspace";
import { DraftNote, PageHeader, Panel, TextField, WorkField, WRAP } from "@/components/tool/kit";
import { cn } from "@/lib/utils";
import { EXAMPLES } from "@/lib/examples";

/** The one place a participant describes their work. Every tool opens with it filled in. */
export function MyWork() {
  const { profile, setProfile, status, ready } = useProfile();
  const set = (patch: Partial<typeof profile>) => setProfile((p) => ({ ...p, ...patch }));

  return (
    <div>
      <PageHeader
        label="Your portal"
        title="My work"
        idea="Describe your work once. Every tool then opens with it already filled in."
        back={{ href: "/", label: "All episodes" }}
      />
      <div className={cn(WRAP, "py-8 lg:py-12")}>
        <div className="max-w-3xl space-y-6">
      <Panel className="space-y-5">
        <WorkField
          id="my-work"
          label="What do you work on?"
          hint="A few plain sentences: what you do, who it is for and why it matters. Write it the way you would say it to a friend."
          value={profile.description}
          onChange={(description) => set({ description })}
          rows={8}
          example={EXAMPLES.work}
          placeholder="I work on..."
        />
        <div className="grid sm:grid-cols-2 gap-4">
          <TextField id="my-name" label="Your name" hint="As you would introduce yourself." value={profile.name} onChange={(name) => set({ name })} />
          <TextField id="my-org" label="Your organisation" value={profile.organisation} onChange={(organisation) => set({ organisation })} />
        </div>
        <div className="flex items-center justify-between gap-3 flex-wrap min-h-6">
          {ready ? <DraftNote status={status} /> : <span className="text-sm text-muted-ink">Loading...</span>}
          <Link href="/" className="ss-link text-sm">
            Back to the tools
          </Link>
        </div>
      </Panel>

      <p className="text-sm text-muted-ink leading-relaxed">
        This is kept with your account so it is here next time, on any device. Only you can see it.
        It is sent to the AI coach when you use a tool, so leave out anything confidential. You can
        change it inside any tool without changing it here.
      </p>
        </div>
      </div>
    </div>
  );
}
