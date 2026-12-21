import { describe, expect, it } from 'vitest';
import { DATASET_INFO } from '../dataset';
import { ALL_EPISODES, SEASONS, getEpisodesForSeason } from '../puzzleLoader';

describe('bundled dataset & episode catalog', () => {
  it('ships all 250 Modern Family episodes across 11 seasons', () => {
    expect(ALL_EPISODES).toHaveLength(250);
    expect(SEASONS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    expect(getEpisodesForSeason(1)[0]?.title).toBe('Pilot');
    expect(getEpisodesForSeason(11).at(-1)?.title).toBe('Finale (Part 2)');
  });

  it('has complete credits and air dates for every episode', () => {
    for (const ep of ALL_EPISODES) {
      expect(ep.title).not.toBe('');
      expect(ep.director).not.toBe('');
      expect(ep.writers.length).toBeGreaterThan(0);
      expect(ep.airDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    }
  });

  it('describes the transcript build with a stable progress namespace and a cache-busting version', () => {
    expect(['sample', 'mf']).toContain(DATASET_INFO.id);
    expect(DATASET_INFO.version).toMatch(/^[0-9a-f]{10}$/);
    expect(DATASET_INFO.puzzleCandidates).toBeGreaterThan(0);
  });
});
