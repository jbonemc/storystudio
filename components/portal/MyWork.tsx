"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { useProfile } from "@/lib/workspace";
import { DraftNote, Panel, Slant, TextField, WorkField } from "@/components/tool/kit";
import { EXAMPLES } from "@/lib/examples";

/** The one place a participant describes their work. Every tool opens with it filled in. */
export function MyWork() {
  const { profile, setProfile, status, ready } = useProfile();
  const set = (patch: Partial<typeof profile>) => setProfile((p) => ({ ...p, ...patch }));

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex items-start gap-4">
        <Slant className="bg-navy w-12 h-12 shrink-0 mt-0.5">
          <UserRound className="w-5 h-5 text-white" />
        </Slant>
        <div>
          <h1 className="text-2xl sm:text-3xl text-navy leading-tight">My work</h1>
          <p className="text-base text-navy/80 mt-1.5 leading-relaxed">
            Describe your work once. Every tool then opens with it already filled in, and you can
            change it inside any tool without changing it here.
          </p>
        </div>
      </div>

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
          <Link href="/" className="text-sm font-medium text-navy underline underline-offset-2">
            Back to the tools
          </Link>
        </div>
      </Panel>

      <p className="text-sm text-muted-ink leading-relaxed">
        This is kept with your account so it is here next time, on any device. Only you can see it.
        It is sent to the AI coach when you use a tool, so leave out anything confidential.
      </p>
    </div>
  );
}
