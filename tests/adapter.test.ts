import { describe, expect, it } from 'vitest';
import { toEpisode } from '../src/maps/adapter';
import { RECORDED_KEYS } from '../src/maps/model';
import { cageJourney, journey } from './fixtures';

describe('toEpisode', () => {
  it('maps a full journey onto recorded nodes', () => {
    const e = toEpisode(cageJourney);
    expect(e.id).toBe('j_cage');
    expect(e.metaphor).toBe('Cage');
    expect(e.metaphorQuality).toBe('restriction');
    expect(e.title).toBe('Long lecture, no way to shift');
    expect(e.recorded.situation.response).toBe(
      'I was sitting in class for a long period of time and felt unable to move comfortably. At public space.',
    );
    expect(e.recorded.situation.sourceStep).toBe(2);
    expect(e.recorded.people.response).toBe('With friends and coworkers.');
    expect(e.recorded.feelings.response).toBe(
      'I saw myself as Invisible; others saw me as Burden. Trapped, and a little embarrassed.',
    );
    expect(e.recorded.feelings.sourceStep).toBe(3);
    expect(e.recorded.body.response).toBe('A tight, locked-up ache in my lower back.');
    expect(e.recorded.body.sourceStep).toBe(1);
    expect(e.recorded.reflection.response).toContain('My approach: Holding It Together.');
    expect(e.recorded.reflection.response).toContain('permission to move.');
    expect(e.recorded.reflection.sourceStep).toBe(4);
  });

  it('turns next-care-move choices into user strategies, without duplicates', () => {
    const e = toEpisode(cageJourney);
    expect(e.strategies.map((s) => s.text)).toEqual([
      'Rest', 'Talking to someone', 'Quiet space', 'Ask for a more comfortable place to sit',
    ]);
    expect(e.strategies.every((s) => s.source === 'user' && s.helpful === null)).toBe(true);
    expect(new Set(e.strategies.map((s) => s.id)).size).toBe(e.strategies.length);
  });

  it('keeps every recorded node for an empty journey', () => {
    const e = toEpisode(journey());
    RECORDED_KEYS.forEach((k) => {
      expect(e.recorded[k].response).toBe('');
      expect(e.recorded[k].history).toEqual([]);
      expect(e.recorded[k].additions).toEqual([]);
    });
    expect(e.metaphor).toBe('Episode');
    expect(e.title).toBe('Untitled episode');
    expect(e.metaphorQuality).toBeUndefined();
    expect(e.strategies).toEqual([]);
    expect(e.savedReflections).toEqual([]);
  });

  it('keeps custom metaphors without inventing a quality', () => {
    const e = toEpisode(journey({ painMetaphor: 'Glass jar' }));
    expect(e.metaphor).toBe('Glass jar');
    expect(e.metaphorQuality).toBeUndefined();
  });

  it('does not change the journey and is deterministic', () => {
    const copy = JSON.parse(JSON.stringify(cageJourney));
    expect(toEpisode(cageJourney)).toEqual(toEpisode(cageJourney));
    expect(cageJourney).toEqual(copy);
  });

  it('tolerates journeys saved before some fields existed', () => {
    const old = { ...journey(), places: undefined, nextFromSelf: undefined } as unknown as Parameters<typeof toEpisode>[0];
    expect(() => toEpisode(old)).not.toThrow();
  });
});
