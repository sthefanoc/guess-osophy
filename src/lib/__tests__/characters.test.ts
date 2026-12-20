import { describe, expect, it } from 'vitest';
import {
  ALL_CHARACTERS,
  filterCharacterSuggestions,
  isCharacterGuessCorrect,
  resolveCharacterName,
} from '../characters';

describe('characters catalog & autocomplete', () => {
  it('always lists the main cast first', () => {
    expect(ALL_CHARACTERS.slice(0, 5)).toEqual(['Phil', 'Claire', 'Haley', 'Alex', 'Luke']);
    expect(ALL_CHARACTERS).toEqual(
      expect.arrayContaining(['Jay', 'Gloria', 'Manny', 'Mitchell', 'Cameron', 'Lily', 'Joe']),
    );
  });

  it('filters suggestions by prefix, substring, and full-name aliases', () => {
    const philMatches = filterCharacterSuggestions('Phi');
    expect(philMatches[0]?.name).toBe('Phil');
    expect(philMatches[0]?.subtitle).toBe('Phil Dunphy');

    const dunphyMatches = filterCharacterSuggestions('Dunphy').map((m) => m.name);
    expect(dunphyMatches).toEqual(expect.arrayContaining(['Phil', 'Claire', 'Haley', 'Alex', 'Luke']));

    const camMatches = filterCharacterSuggestions('cam');
    expect(camMatches[0]?.name).toBe('Cameron');
  });

  it('resolves canonical names case-insensitively and via full-name aliases', () => {
    expect(resolveCharacterName('phil')).toBe('Phil');
    expect(resolveCharacterName('Phil Dunphy')).toBe('Phil');
    expect(resolveCharacterName('gloria delgado-pritchett')).toBe('Gloria');
    expect(resolveCharacterName('Mitch')).toBe('Mitchell');
    expect(resolveCharacterName('cam tucker')).toBe('Cameron');
    expect(resolveCharacterName('Not A Real Character')).toBeNull();
  });

  it('handles nickname equivalence groups fairly', () => {
    expect(isCharacterGuessCorrect('Mitchell', 'Mitch')).toBe(true);
    expect(isCharacterGuessCorrect('Cam', 'Cameron')).toBe(true);
    expect(isCharacterGuessCorrect('Phil', 'Claire')).toBe(false);
  });
});
