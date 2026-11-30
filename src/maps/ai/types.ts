import type { RecordedKey, ReflectionTopic } from '../model';

export type ReflectMode = 'question' | 'followup' | 'ideas' | 'connection';

/** Body of POST /api/reflect. Only what the request needs; never the whole history. */
export interface ReflectRequest {
  mode: ReflectMode;
  topic: ReflectionTopic;
  metaphor: string;
  metaphorQuality?: string;
  recordedExcerpts: { key: RecordedKey; text: string }[];
  /** Questions and answers so far in this reflection (followup only). */
  thread: { question: string; answer: string }[];
  /** Questions the user marked as not fitting, or already asked; avoid repeating them. */
  dismissedQuestions: string[];
  /** ideas only: strategies the user already has, so ideas don't repeat them. */
  existingStrategies?: string[];
  /** connection only: the second episode's metaphor and the shared theme. */
  connection?: { otherMetaphor: string; theme: string };
}

export interface QuestionResponse { question: string }
export interface IdeasResponse { ideas: string[] }
