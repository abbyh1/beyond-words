import { blankDraft } from '../utils/draft';
import type { Journey } from '../types';

const day = (month: number, d: number) => Date.UTC(2026, month, d, 12);

function sample(id: string, savedAt: number, patch: Partial<Journey>): Journey {
  return { ...blankDraft(), createdAt: savedAt, ...patch, id, savedAt };
}

/** Sample episodes from the design mockups. Loaded only in dev via `?seed`. */
export const SAMPLE_JOURNEYS: Journey[] = [
  sample('sample_cage', day(10, 18), {
    title: 'Long lecture, no way to shift',
    painMetaphor: 'Cage',
    painNote: 'A tight, locked-up ache in my lower back.',
    context: 'I was sitting in class for a long period of time and felt unable to move comfortably',
    people: ['Friends'],
    selfLens: 'Invisible',
    lensNote: 'Trapped, and a little embarrassed.',
    approach: 'Holding It Together',
    handlingNote: "The hardest part was feeling like I didn't have permission to move.",
    nextFromSupporters: ['Understanding'],
    nextNote: 'Take a break in a quiet space',
  }),
  sample('sample_storm', day(10, 9), {
    title: 'Flare that came in waves',
    painMetaphor: 'Storm',
    context: 'I woke up to a flare that kept coming in waves all morning, right before a group project meeting',
    lensNote: 'On edge.',
    nextPractices: ['Adjusting plans'],
  }),
  sample('sample_weight', day(9, 27), {
    title: 'Carrying everything across campus',
    painMetaphor: 'Heavy Weight',
    context: 'Walking between back-to-back classes with all my books',
    lensNote: 'Worn down, and restricted in what I could keep up with.',
    nextPractices: ['Rest'],
  }),
  sample('sample_fire', day(9, 12), {
    title: 'Burning after a short walk',
    painMetaphor: 'Fire',
    painNote: 'Sharp and hot along my shins.',
    nextPractices: ['Gentle movement'],
  }),
];

/** Dev only: `?seed` replaces saved journeys and episode maps with the samples. */
export function seedSampleData() {
  localStorage.setItem('bw_past', JSON.stringify(SAMPLE_JOURNEYS));
  ['bw_episodes_v1', 'bw_connections_v1', 'bw_ai_dismissed_v1'].forEach((k) => localStorage.removeItem(k));
}
