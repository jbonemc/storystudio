// Every AI job the portal can run: its model tier, its prompt, and how to pick
// the result out of the model's JSON. The jobs live in ./jobs, one file per
// group of tools. The shared system prompt (Story Studio method, facts rule,
// house style) lives in ./system.ts.

import type { ToolDef } from "./jobs/helpers";
import { CONTENT_JOBS } from "./jobs/content";
import { METAPHOR_JOBS } from "./jobs/metaphor";
import { LANGUAGE_JOBS } from "./jobs/language";
import { IDEA_JOBS } from "./jobs/ideas";
import { PRACTICE_JOBS } from "./jobs/practice";
import { AUDIENCE_JOBS } from "./jobs/audience";
import { SHARED_JOBS } from "./jobs/shared";

export type { ToolDef, PlanContext } from "./jobs/helpers";
export { planBlock } from "./jobs/helpers";

export const TOOLS: Record<string, ToolDef> = {
  ...CONTENT_JOBS,
  ...METAPHOR_JOBS,
  ...LANGUAGE_JOBS,
  ...IDEA_JOBS,
  ...PRACTICE_JOBS,
  ...AUDIENCE_JOBS,
  ...SHARED_JOBS,
};
