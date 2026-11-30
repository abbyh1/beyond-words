import { describe, expect, it } from 'vitest';
import { emptyState, isDismissed, mapsReducer, type MapsState } from '../src/maps/store';
import type { EpisodeConnection, Strategy } from '../src/maps/model';
import { cageJourney, journey } from './fixtures';

const AT = '2026-11-20T10:00:00.000Z';

function seeded(): MapsState {
  return mapsReducer(emptyState(), { type: 'sync', journeys: [cageJourney] });
}
const ep = (s: MapsState) => s.episodes.j_cage;

const aiIdea = (text: string): Strategy => ({ id: 'ai1', text, source: 'ai', helpful: null, createdAt: AT });

describe('mapsReducer', () => {
  it('sync adds new journeys and never overwrites existing episodes', () => {
    let s = seeded();
    s = mapsReducer(s, { type: 'editRecorded', episodeId: 'j_cage', key: 'feelings', text: 'Mine', at: AT });
    s = mapsReducer(s, { type: 'sync', journeys: [cageJourney, journey({ id: 'j_2' })] });
    expect(ep(s).recorded.feelings.response).toBe('Mine');
    expect(s.episodes.j_2).toBeDefined();
  });

  it('edit keeps the original wording in history', () => {
    const before = ep(seeded()).recorded.feelings.response;
    const s = mapsReducer(seeded(), { type: 'editRecorded', episodeId: 'j_cage', key: 'feelings', text: 'Trapped.', at: AT });
    expect(ep(s).recorded.feelings.response).toBe('Trapped.');
    expect(ep(s).recorded.feelings.history).toEqual([{ text: before, editedAt: AT }]);
  });

  it('add more detail appends and never overwrites', () => {
    const s = mapsReducer(seeded(), { type: 'addDetail', episodeId: 'j_cage', key: 'situation', text: 'Three hours.', at: AT });
    expect(ep(s).recorded.situation.response).toBe(ep(seeded()).recorded.situation.response);
    expect(ep(s).recorded.situation.additions).toEqual([{ text: 'Three hours.', addedAt: AT }]);
  });

  it('first words on an empty node become the response', () => {
    let s = mapsReducer(emptyState(), { type: 'sync', journeys: [journey()] });
    s = mapsReducer(s, { type: 'addDetail', episodeId: 'j_1', key: 'people', text: 'Alone', at: AT });
    expect(s.episodes.j_1.recorded.people.response).toBe('Alone');
    expect(s.episodes.j_1.recorded.people.additions).toEqual([]);
  });

  it('AI ideas enter strategies only when saved', () => {
    const before = ep(seeded()).strategies.length;
    let s = mapsReducer(seeded(), { type: 'dismissIdea', text: 'Plan a short stretch' });
    expect(ep(s).strategies.length).toBe(before);
    expect(isDismissed(s, 'ideas', '  plan a SHORT stretch ')).toBe(true);
    s = mapsReducer(s, { type: 'saveAiIdea', episodeId: 'j_cage', strategy: aiIdea('Keep a phrase ready') });
    const saved = ep(s).strategies.slice(-1)[0];
    expect(saved.source).toBe('ai');
    expect(saved.text).toBe('Keep a phrase ready');
  });

  it('does not add a duplicate strategy', () => {
    const s = mapsReducer(seeded(), { type: 'saveAiIdea', episodeId: 'j_cage', strategy: aiIdea('rest') });
    expect(ep(s).strategies.length).toBe(ep(seeded()).strategies.length);
  });

  it('"Tried it?" toggles and pressing again clears', () => {
    const id = ep(seeded()).strategies[0].id;
    let s = mapsReducer(seeded(), { type: 'setHelpful', episodeId: 'j_cage', strategyId: id, value: 'helped' });
    expect(ep(s).strategies[0].helpful).toBe('helped');
    s = mapsReducer(s, { type: 'setHelpful', episodeId: 'j_cage', strategyId: id, value: 'a_little' });
    expect(ep(s).strategies[0].helpful).toBe('a_little');
    s = mapsReducer(s, { type: 'setHelpful', episodeId: 'j_cage', strategyId: id, value: 'a_little' });
    expect(ep(s).strategies[0].helpful).toBeNull();
  });

  it('remove can be undone in place', () => {
    const original = ep(seeded()).strategies;
    const removed = original[1];
    let s = mapsReducer(seeded(), { type: 'removeStrategy', episodeId: 'j_cage', strategyId: removed.id });
    expect(ep(s).strategies.find((x) => x.id === removed.id)).toBeUndefined();
    s = mapsReducer(s, { type: 'restoreStrategy', episodeId: 'j_cage', strategy: removed, index: 1 });
    expect(ep(s).strategies).toEqual(original);
  });

  it('saved reflections can be edited, hidden and removed', () => {
    let s = mapsReducer(seeded(), {
      type: 'saveReflection',
      episodeId: 'j_cage',
      reflection: { id: 'r1', topic: 'feelings', entries: [{ question: 'Q?', answer: 'A', aiGenerated: true }], showAsStar: true, savedAt: AT },
    });
    s = mapsReducer(s, { type: 'updateReflection', episodeId: 'j_cage', reflectionId: 'r1', entries: [{ question: 'Q?', answer: 'B', aiGenerated: true }] });
    expect(ep(s).savedReflections[0].entries[0].answer).toBe('B');
    expect(ep(s).savedReflections[0].showAsStar).toBe(true);
    s = mapsReducer(s, { type: 'removeReflection', episodeId: 'j_cage', reflectionId: 'r1' });
    expect(ep(s).savedReflections).toEqual([]);
  });

  it('a dismissed connection is never suggested again', () => {
    const c: EpisodeConnection = { id: 'c1', episodeIds: ['a', 'b'], theme: 't', evidence: [], status: 'suggested' };
    let s = mapsReducer(emptyState(), { type: 'suggestConnection', connection: c });
    s = mapsReducer(s, { type: 'setConnectionStatus', connectionId: 'c1', status: 'dismissed' });
    s = mapsReducer(s, { type: 'suggestConnection', connection: { ...c, id: 'c2', episodeIds: ['b', 'a'] } });
    expect(s.connections).toHaveLength(1);
    expect(s.connections[0].status).toBe('dismissed');
  });
});
