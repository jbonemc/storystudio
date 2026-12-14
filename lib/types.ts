export interface MessageData {
  text: string;
  story: string;
  storyAdvice: string;
  statistic: string;
  statisticAdvice: string;
  soundbite: string;
  soundbiteAdvice: string;
}

export interface AudienceState {
  who: string;
  think: string;
  care: string;
  barriers: string;
}

export interface AppState {
  step: number;
  documents: string;
  documentSummary: string;
  behaviourChange: string;
  shouldStatements: string[];
  selectedShouldStatement: string;
  customShouldStatement: string;
  suggestedMessages: string[];
  selectedMessages: string[];
  messageExplanations: string[];
  messages: MessageData[];
  /** WHO: the audience this plan is for. */
  audience: AudienceState;
  /** WATCHOUT: what could trip them up, and how they will handle it. */
  watchouts: string[];
  isLoading: boolean;
  /** 2 = the four-stage Content Tool (step 0 is the start screen, 1 to 4 the stages). */
  version?: number;
  /** For each part of the plan: is the text the AI's draft, or the participant's own words? */
  origins?: Record<string, "ai" | "mine">;
  /** Lines carried in from other tools (a metaphor, an opening) to use in the talk. */
  keptLines?: string[];
}

export const TOTAL_STEPS = 10;

export const STEP_LABELS = [
  "Upload",
  "Why",
  "Who",
  "Should Statement",
  "Key Messages",
  "Stories",
  "Statistics",
  "Soundbites",
  "Watchout",
  "Summary"
];
