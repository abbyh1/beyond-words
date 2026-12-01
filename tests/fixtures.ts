import { blankDraft } from '../src/utils/draft';
import type { Journey } from '../src/types';

export function journey(patch: Partial<Journey> = {}): Journey {
  return { ...blankDraft(), createdAt: Date.UTC(2026, 10, 18), id: 'j_1', savedAt: Date.UTC(2026, 10, 18, 12), ...patch };
}

export const cageJourney = journey({
  id: 'j_cage',
  title: 'Long lecture, no way to shift',
  context: 'I was sitting in class for a long period of time and felt unable to move comfortably',
  painMetaphor: 'Cage',
  painNote: 'A tight, locked-up ache in my lower back.',
  places: ['Public space'],
  people: ['Friends', 'Coworkers'],
  placeNote: '',
  selfLens: 'Invisible',
  supportersLens: null,
  societyLens: 'Burden',
  lensNote: 'Trapped, and a little embarrassed.',
  approach: 'Holding It Together',
  approachNote: '',
  handlingNote: 'The hardest part was feeling like I did not have permission to move.',
  nextPractices: ['Rest', 'Talking to someone'],
  nextFromSystems: ['Quiet space'],
  nextFromSelf: ['Rest'],
  nextNote: 'Ask for a more comfortable place to sit',
});
