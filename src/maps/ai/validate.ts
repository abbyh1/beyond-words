/**
 * Post-generation checks shared by the server and the client. Anything that fails is discarded
 * and replaced from the local question bank.
 */

export type Rejection = 'shape' | 'blocked' | 'not_question' | 'too_long' | 'new_metaphor' | 'multiple';

/** Diagnostic, clinical, prescriptive or emotion-labelling language. Kept small and readable. */
const BLOCKLIST: { pattern: RegExp; why: string }[] = [
  { pattern: /\bdiagnos\w*/i, why: 'diagnosis' },
  { pattern: /\b(disorder|syndrome|condition|pathology|symptoms?)\b/i, why: 'clinical label' },
  { pattern: /\b(depress\w*|ptsd|trauma\w*|catastrophi\w*|neuropath\w*|fibromyalgia|arthritis|migraine)\b/i, why: 'clinical label' },
  { pattern: /\b(medication|medicine|meds|drugs?|pills?|dose|dosage|mg|ibuprofen|paracetamol|acetaminophen|opioids?|painkillers?|prescri\w*)\b/i, why: 'medication' },
  { pattern: /\b(treat|treatment|therapy|cure|heal|clinical|physiotherap\w*)\b/i, why: 'treatment' },
  { pattern: /\b(relieve|reduce|fix|manage|lower)\s+(your|the)\s+pain\b/i, why: 'treatment claim' },
  { pattern: /\b(severe|severity|mild|moderate|worse than|scale of)\b/i, why: 'severity' },
  { pattern: /\b(you should|you must|you need to|you have to|make sure you|it is important that you)\b/i, why: 'prescriptive' },
  // Statements about how the user feels. Open questions ("How did you feel…?") are fine.
  { pattern: /\b(it sounds like you|you (?:seem|sound)(?:ed)?|you(?:'re| are| were| must be| might be) feeling|you (?:must|probably|clearly) (?:feel|felt))\b/i, why: 'labels emotions' },
  { pattern: /\b(you were|you are|you're) (angry|sad|anxious|afraid|scared|ashamed|depressed|frustrated|upset)\b/i, why: 'labels emotions' },
];

export function blockedReason(text: string): string | null {
  const hit = BLOCKLIST.find((b) => b.pattern.test(text));
  return hit ? hit.why : null;
}

/** Reject phrases that hand the user a metaphor they didn't choose. */
export function introducesNewMetaphor(text: string, metaphor: string): boolean {
  const own = metaphor.toLowerCase();
  const named = text.toLowerCase().match(/\byour ([a-z]+(?: [a-z]+)?) (?:metaphor|image)\b/);
  if (named && !own.includes(named[1]) && !named[1].includes(own)) return true;
  const likeA = text.toLowerCase().match(/\b(?:feels?|felt|was|is|seems?) like an? ([a-z]+)/);
  if (likeA && !own.includes(likeA[1])) return true;
  return false;
}

export type Checked<T> = { ok: true; value: T } | { ok: false; reason: Rejection };

/** One short, open question that ends with "?". */
export function checkQuestion(text: unknown, metaphor: string): Checked<string> {
  if (typeof text !== 'string') return { ok: false, reason: 'shape' };
  const q = text.replace(/\s+/g, ' ').trim();
  if (!q) return { ok: false, reason: 'shape' };
  if (q.length > 220) return { ok: false, reason: 'too_long' };
  if (!q.endsWith('?')) return { ok: false, reason: 'not_question' };
  if ((q.match(/\?/g) ?? []).length > 1) return { ok: false, reason: 'multiple' };
  if (blockedReason(q)) return { ok: false, reason: 'blocked' };
  if (introducesNewMetaphor(q, metaphor)) return { ok: false, reason: 'new_metaphor' };
  return { ok: true, value: q };
}

/** One to four short, gentle ideas. */
export function checkIdea(text: unknown, metaphor: string): Checked<string> {
  if (typeof text !== 'string') return { ok: false, reason: 'shape' };
  const idea = text.replace(/\s+/g, ' ').trim().replace(/^[-•*\d.)\s]+/, '');
  if (!idea) return { ok: false, reason: 'shape' };
  if (idea.length > 140) return { ok: false, reason: 'too_long' };
  if (blockedReason(idea)) return { ok: false, reason: 'blocked' };
  if (introducesNewMetaphor(idea, metaphor)) return { ok: false, reason: 'new_metaphor' };
  return { ok: true, value: idea };
}

/** Parse a model reply into `{ question }`. Accepts raw JSON text or an object. */
export function parseQuestionResponse(raw: unknown, metaphor: string): Checked<string> {
  const obj = typeof raw === 'string' ? safeJson(raw) : raw;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'shape' };
  return checkQuestion((obj as Record<string, unknown>).question, metaphor);
}

/** Parse a model reply into `{ ideas }`. Invalid ideas are dropped; none left is a failure. */
export function parseIdeasResponse(raw: unknown, metaphor: string): Checked<string[]> {
  const obj = typeof raw === 'string' ? safeJson(raw) : raw;
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) return { ok: false, reason: 'shape' };
  const list = (obj as Record<string, unknown>).ideas;
  if (!Array.isArray(list)) return { ok: false, reason: 'shape' };
  const ideas = list.slice(0, 4).map((i) => checkIdea(i, metaphor)).filter((c): c is { ok: true; value: string } => c.ok).map((c) => c.value);
  return ideas.length ? { ok: true, value: ideas } : { ok: false, reason: 'blocked' };
}

function safeJson(text: string): unknown {
  // Models sometimes wrap JSON in a code fence; take the first {...} block.
  const match = text.match(/\{[\s\S]*\}/);
  if (!match) return null;
  try {
    return JSON.parse(match[0]);
  } catch {
    return null;
  }
}
