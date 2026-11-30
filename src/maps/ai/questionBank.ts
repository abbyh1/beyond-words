import type { ReflectionTopic } from '../model';
import { normalise } from '../store';

/**
 * Prepared questions and ideas used when AI is off, unavailable, or its output fails validation.
 * `{m}` is the user's own metaphor (lower case) and `{q}` its quality. Entries that need `{q}`
 * are skipped for custom metaphors. Each has an angle so "doesn't fit" can offer a different one.
 */
export interface BankQuestion { id: string; angle: string; text: string }

export const QUESTIONS: Record<ReflectionTopic, BankQuestion[]> = {
  feelings: [
    { id: 'f_speak', angle: 'metaphor', text: 'If the {m} could speak, what do you imagine it would say about that day?' },
    { id: 'f_moments', angle: 'moments', text: 'You described your pain as a {m}. Are there particular moments when that feeling of {q} becomes more noticeable?' },
    { id: 'f_closer', angle: 'moments', text: 'You described your pain as a {m}. Are there moments when it feels closer, or further away?' },
    { id: 'f_body', angle: 'body', text: 'Where in your body did the {m} feel most present?' },
    { id: 'f_change', angle: 'change', text: 'Has the {m} changed in any way since that day?' },
    { id: 'f_word', angle: 'words', text: 'Is there a word or image from that day that you keep coming back to?' },
    { id: 'f_others', angle: 'people', text: 'What do you wish the people around you had understood about the {m} in that moment?' },
  ],
  help: [
    { id: 'h_loosen', angle: 'moments', text: 'Thinking about that day, was there a moment when the {m} eased, even a little?' },
    { id: 'h_ready', angle: 'before', text: 'What, if anything, might you want to have ready before a day like that one?' },
    { id: 'h_before', angle: 'past', text: 'Is there something that has made the {m} a little easier before, even in a small way?' },
    { id: 'h_setting', angle: 'place', text: 'If you could change one thing about the setting that day, what might it be?' },
    { id: 'h_permission', angle: 'self', text: 'What would you like to give yourself permission to do next time?' },
  ],
  support: [
    { id: 's_who', angle: 'people', text: 'Who, if anyone, would you want to know about the {m}?' },
    { id: 's_sentence', angle: 'words', text: 'If you could tell someone around you one sentence about that day, what might it be?' },
    { id: 's_kind', angle: 'what', text: 'What kind of support would have felt right in that moment, if any?' },
    { id: 's_easier', angle: 'people', text: 'Is there someone who makes the {m} feel a little easier to be with?' },
    { id: 's_ask', angle: 'asking', text: 'What makes it harder or easier to ask for what you need?' },
  ],
};

export const FOLLOWUPS: BankQuestion[] = [
  { id: 'fu_more', angle: 'followup', text: 'What else comes up when you think about that?' },
  { id: 'fu_moment', angle: 'followup', text: 'Is there a moment from that day that shows this most clearly?' },
  { id: 'fu_words', angle: 'followup', text: 'How is it to put that into words now?' },
  { id: 'fu_remember', angle: 'followup', text: 'What would you want to remember about this?' },
];

export const CONNECTION_QUESTION = {
  id: 'c_connected',
  text: 'You described feeling {theme} in both of these experiences. Do these experiences feel connected to you?',
};

export const IDEAS: Record<'help' | 'support', string[]> = {
  help: [
    'Plan a short stretch or change of position before long periods of sitting',
    'Keep a simple phrase ready to let someone know I need a moment',
    'Ask for a seat near the door so moving feels easier',
    'Bring something comfortable to sit on for long days',
    'Build a small pause into long days',
    'Notice what was happening the next time the {m} shows up',
  ],
  support: [
    'Share one sentence about the {m} with someone I trust',
    'Agree on a quiet signal with a friend for when I need a break',
    'Ask someone to check in with me after long days',
    'Let a teacher or manager know a little about what helps',
  ],
};

export interface FillContext { metaphor: string; metaphorQuality?: string; theme?: string }

export function fill(template: string, ctx: FillContext): string | null {
  if (template.includes('{q}') && !ctx.metaphorQuality) return null;
  if (template.includes('{theme}') && !ctx.theme) return null;
  return template
    .replace(/\{m\}/g, ctx.metaphor.toLowerCase())
    .replace(/\{q\}/g, ctx.metaphorQuality ?? '')
    .replace(/\{theme\}/g, ctx.theme ?? '');
}

/**
 * Next prepared question for a topic, skipping anything already shown or dismissed.
 * With `avoidAngle`, prefers a different angle (used after "doesn't fit").
 * Returns null when everything has been used.
 */
export function pickQuestion(
  topic: ReflectionTopic, ctx: FillContext, exclude: string[], opts: { followup?: boolean; avoidAngle?: string } = {},
): { id: string; text: string; angle: string } | null {
  const seen = new Set(exclude.map(normalise));
  const pool = opts.followup ? [...FOLLOWUPS, ...QUESTIONS[topic]] : QUESTIONS[topic];
  const candidates = pool
    .map((q) => ({ ...q, text: fill(q.text, ctx) }))
    .filter((q): q is BankQuestion => !!q.text && !seen.has(normalise(q.text)));
  if (!candidates.length) return null;
  return candidates.find((q) => q.angle !== opts.avoidAngle) ?? candidates[0];
}

export function pickIdeas(topic: ReflectionTopic, ctx: FillContext, exclude: string[], count = 2): string[] {
  const seen = new Set(exclude.map(normalise));
  const pool = topic === 'support' ? [...IDEAS.support, ...IDEAS.help] : [...IDEAS.help, ...IDEAS.support];
  return pool
    .map((t) => fill(t, ctx))
    .filter((t): t is string => !!t && !seen.has(normalise(t)))
    .slice(0, count);
}

/** Stable short id for a question's text, for event logging without free text. */
export function questionId(text: string): string {
  let h = 5381;
  const n = normalise(text);
  for (let i = 0; i < n.length; i += 1) h = ((h << 5) + h + n.charCodeAt(i)) >>> 0;
  return `q_${h.toString(36)}`;
}
