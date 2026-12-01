import { METAPHORS, METAPHOR_QUALITY } from '../data/content';
import type { Journey } from '../types';
import type { Episode, RecordedEntry, RecordedKey, Strategy } from './model';

/** Join non-empty parts into one string, adding a full stop where a part has none. */
function sentences(parts: (string | null | undefined)[]): string {
  return parts
    .map((p) => (p ?? '').trim())
    .filter(Boolean)
    .map((p) => (/[.!?…]$/.test(p) ? p : `${p}.`))
    .join(' ');
}

function list(values: string[] | undefined): string {
  const v = (values ?? []).filter(Boolean);
  if (v.length <= 1) return v.join('');
  return `${v.slice(0, -1).join(', ')} and ${v[v.length - 1]}`;
}

function entry(response: string, sourceStep: number, recordedAt: string): RecordedEntry {
  return { response, sourceStep, history: [], additions: [], recordedAt };
}

export function metaphorQualityFor(metaphor: string | null | undefined): string | undefined {
  if (!metaphor) return undefined;
  const match = METAPHORS.find((m) => m.label.toLowerCase() === metaphor.toLowerCase());
  return match ? METAPHOR_QUALITY[match.key] : undefined;
}

/**
 * Build a normalised Episode from a journey saved by the toolkit.
 * Pure and deterministic: the same journey always gives the same episode.
 * It reads the journey only; it never changes it.
 */
export function toEpisode(journey: Journey): Episode {
  const at = new Date(journey.savedAt || journey.createdAt || 0).toISOString();

  const situation = sentences([
    journey.context,
    journey.places?.length ? `At ${list(journey.places).toLowerCase()}` : '',
    journey.placeNote,
  ]);

  const people = journey.people?.length ? sentences([`With ${list(journey.people).toLowerCase()}`]) : '';

  const lensParts: string[] = [];
  if (journey.selfLens) lensParts.push(`I saw myself as ${journey.selfLens}`);
  if (journey.supportersLens) lensParts.push(`my supporters as ${journey.supportersLens}`);
  if (journey.societyLens) lensParts.push(`others saw me as ${journey.societyLens}`);
  const lensSentence = lensParts.length
    ? lensParts.join('; ').replace(/^./, (c) => c.toUpperCase())
    : '';
  const feelings = sentences([lensSentence, journey.lensNote]);

  const body = sentences([journey.painNote]);

  const reflection = sentences([
    journey.approach ? `My approach: ${journey.approach}` : '',
    journey.approachNote,
    journey.handlingNote,
  ]);

  const recorded: Record<RecordedKey, RecordedEntry> = {
    situation: entry(situation, 2, at),
    people: entry(people, 2, at),
    feelings: entry(feelings, 3, at),
    body: entry(body, 1, at),
    reflection: entry(reflection, 4, at),
  };

  const strategyTexts = [
    ...(journey.nextPractices ?? []),
    ...(journey.nextFromSelf ?? []),
    ...(journey.nextFromSupporters ?? []),
    ...(journey.nextFromSystems ?? []),
    ...(journey.nextNote?.trim() ? [journey.nextNote.trim()] : []),
  ];
  const seen = new Set<string>();
  const strategies: Strategy[] = [];
  strategyTexts.forEach((text) => {
    const key = text.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    strategies.push({ id: `${journey.id}_s${strategies.length}`, text, source: 'user', helpful: null, createdAt: at });
  });

  return {
    id: journey.id,
    metaphor: journey.painMetaphor?.trim() || 'Episode',
    metaphorQuality: metaphorQualityFor(journey.painMetaphor),
    title: journey.title?.trim() || 'Untitled episode',
    createdAt: at,
    recorded,
    strategies,
    savedReflections: [],
  };
}
