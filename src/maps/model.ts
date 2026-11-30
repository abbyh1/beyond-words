/** Normalised episode model for the My Pain Episode Maps page. */

/** 'signals' is reserved for future wearable data and is disabled. */
export type NodeCategory = 'metaphor' | 'recorded' | 'ai' | 'strategy' | 'signals';

export type RecordedKey = 'situation' | 'people' | 'feelings' | 'body' | 'reflection';
export const RECORDED_KEYS: RecordedKey[] = ['situation', 'people', 'feelings', 'body', 'reflection'];

export interface RecordedEntry {
  /** The user's own words. */
  response: string;
  /** Toolkit step it came from. */
  sourceStep: number;
  /** Previous versions, kept on edit. */
  history: { text: string; editedAt: string }[];
  /** "Add more detail" appends here; it never overwrites. */
  additions: { text: string; addedAt: string }[];
  /** When the response was first recorded. */
  recordedAt: string;
}

export type Helpful = 'helped' | 'a_little' | 'not_really';

export interface Strategy {
  id: string;
  text: string;
  /** 'ai' only after the user explicitly saved an AI idea. */
  source: 'user' | 'ai';
  helpful: Helpful | null;
  createdAt: string;
}

export type ReflectionTopic = 'feelings' | 'help' | 'support';

export interface ReflectionEntry {
  question: string;
  answer: string;
  /** True when the question came from the model; false for the local prepared bank. */
  aiGenerated: boolean;
}

export interface SavedReflection {
  id: string;
  topic: ReflectionTopic;
  entries: ReflectionEntry[];
  showAsStar: boolean;
  savedAt: string;
}

export interface Episode {
  id: string;
  /** e.g. "Cage" (from Step 1). */
  metaphor: string;
  /** e.g. "restriction" — used to phrase AI questions. */
  metaphorQuality?: string;
  title: string;
  createdAt: string;
  recorded: Record<RecordedKey, RecordedEntry>;
  strategies: Strategy[];
  savedReflections: SavedReflection[];
}

export interface EpisodeConnection {
  id: string;
  episodeIds: [string, string];
  /** e.g. "feeling restricted". */
  theme: string;
  evidence: { episodeId: string; key: RecordedKey; quote: string }[];
  status: 'suggested' | 'confirmed' | 'dismissed';
  userInterpretation?: string;
}
