import { describe, expect, it } from 'vitest';
import { detectConnections, quoteAround } from '../src/maps/connections';
import { toEpisode } from '../src/maps/adapter';
import { SAMPLE_JOURNEYS } from '../src/maps/sampleJourneys';
import type { EpisodeConnection } from '../src/maps/model';

const episodes = SAMPLE_JOURNEYS.map(toEpisode);

describe('detectConnections', () => {
  it('finds the restricted theme between Cage and Heavy Weight, with exact quotes', () => {
    const [c] = detectConnections(episodes, []);
    expect(c.theme).toBe('restricted');
    expect([...c.episodeIds].sort()).toEqual(['sample_cage', 'sample_weight']);
    expect(c.evidence.map((e) => e.key)).toEqual(['situation', 'feelings']);
    expect(c.evidence[0].quote).toContain('unable to move comfortably');
    expect(c.evidence[1].quote).toContain('restricted in what I could keep up with');
    expect(c.status).toBe('suggested');
  });

  it('never suggests a pair again, whatever its status', () => {
    const [c] = detectConnections(episodes, []);
    const dismissed: EpisodeConnection = { ...c, status: 'dismissed' };
    const next = detectConnections(episodes, [dismissed], 5);
    expect(next.some((n) => [...n.episodeIds].sort().join() === [...c.episodeIds].sort().join())).toBe(false);
  });

  it('offers at most one open suggestion at a time by default', () => {
    const [c] = detectConnections(episodes, []);
    expect(detectConnections(episodes, [c])).toEqual([]);
  });

  it('finds nothing in empty episodes', () => {
    expect(detectConnections(episodes.map((e) => ({ ...e, recorded: toEpisode({ ...SAMPLE_JOURNEYS[3], painNote: '' }).recorded })), [])).toEqual([]);
  });
});

describe('quoteAround', () => {
  it('quotes the sentence with a leading ellipsis when mid-text', () => {
    expect(quoteAround('First part. Then I felt stuck here. End.', 20)).toBe('…then I felt stuck here.');
  });
});
