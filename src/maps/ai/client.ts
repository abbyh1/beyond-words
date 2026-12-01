import { features } from '../../config/features';
import type { Episode, RecordedKey, ReflectionTopic } from '../model';
import { pickIdeas, pickQuestion, questionId, type FillContext } from './questionBank';
import { suggestsCrisis } from './safety';
import type { ReflectRequest } from './types';
import { parseIdeasResponse, parseQuestionResponse } from './validate';

export type Source = 'ai' | 'bank';

export type QuestionResult =
  | { kind: 'question'; id: string; text: string; source: Source; angle?: string }
  | { kind: 'exhausted' }
  | { kind: 'crisis' };

export type IdeasResult = { kind: 'ideas'; ideas: string[]; source: Source } | { kind: 'crisis' };

const TIMEOUT_MS = 8000;

/** Which recorded excerpts each topic needs. Only these are sent. */
const EXCERPTS_FOR: Record<ReflectionTopic, RecordedKey[]> = {
  feelings: ['feelings', 'body'],
  help: ['situation', 'reflection'],
  support: ['people', 'feelings'],
};

export function excerptsFor(episode: Episode, topic: ReflectionTopic, seed?: RecordedKey) {
  const keys = seed && !EXCERPTS_FOR[topic].includes(seed) ? [seed, ...EXCERPTS_FOR[topic]] : EXCERPTS_FOR[topic];
  return keys
    .map((key) => {
      const e = episode.recorded[key];
      const text = [e.response, ...e.additions.map((a) => a.text)].filter(Boolean).join(' ');
      return { key, text: text.slice(0, 600) };
    })
    .filter((x) => x.text);
}

export function endpoint(): string | null {
  if (!features.ai) return null;
  const url = import.meta.env.VITE_REFLECT_URL as string | undefined;
  return url && url.trim() ? url.trim() : null;
}

async function post(body: ReflectRequest): Promise<unknown> {
  const url = endpoint();
  if (!url) throw new Error('AI endpoint not configured');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    if (!res.ok) throw new Error(`reflect ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
}

/** The server runs the same crisis check and answers { crisis: true }. */
const isCrisis = (raw: unknown) => !!raw && typeof raw === 'object' && (raw as { crisis?: unknown }).crisis === true;

function userText(req: ReflectRequest): string[] {
  return [...req.recordedExcerpts.map((e) => e.text), ...req.thread.map((t) => t.answer)];
}

/** Ask for one open question. Falls back to the prepared bank on any failure. */
export async function askQuestion(req: ReflectRequest, opts: { avoidAngle?: string } = {}): Promise<QuestionResult> {
  if (suggestsCrisis(...userText(req))) return { kind: 'crisis' };
  const ctx: FillContext = { metaphor: req.metaphor, metaphorQuality: req.metaphorQuality };
  const exclude = [...req.dismissedQuestions, ...req.thread.map((t) => t.question)];

  if (endpoint()) {
    try {
      const raw = await post(req);
      if (isCrisis(raw)) return { kind: 'crisis' };
      const checked = parseQuestionResponse(raw, req.metaphor);
      if (checked.ok && !exclude.some((q) => q.toLowerCase() === checked.value.toLowerCase())) {
        return { kind: 'question', id: questionId(checked.value), text: checked.value, source: 'ai' };
      }
    } catch {
      // fall through to the bank
    }
  }

  const q = pickQuestion(req.topic, ctx, exclude, { followup: req.mode === 'followup', avoidAngle: opts.avoidAngle });
  return q ? { kind: 'question', id: q.id, text: q.text, source: 'bank', angle: q.angle } : { kind: 'exhausted' };
}

/** Ask for up to two ideas. Falls back to prepared ideas on any failure. */
export async function askIdeas(req: ReflectRequest, exclude: string[]): Promise<IdeasResult> {
  if (suggestsCrisis(...userText(req))) return { kind: 'crisis' };
  const ctx: FillContext = { metaphor: req.metaphor, metaphorQuality: req.metaphorQuality };
  const skip = [...exclude, ...(req.existingStrategies ?? [])].map((s) => s.toLowerCase());

  if (endpoint()) {
    try {
      const raw = await post(req);
      if (isCrisis(raw)) return { kind: 'crisis' };
      const checked = parseIdeasResponse(raw, req.metaphor);
      if (checked.ok) {
        const ideas = checked.value.filter((i) => !skip.includes(i.toLowerCase())).slice(0, 2);
        if (ideas.length) return { kind: 'ideas', ideas, source: 'ai' };
      }
    } catch {
      // fall through to the bank
    }
  }
  return { kind: 'ideas', ideas: pickIdeas(req.topic, ctx, skip), source: 'bank' };
}
