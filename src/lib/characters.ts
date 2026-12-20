import charactersData from '../data/characters.json';

export const ALL_CHARACTERS: string[] = charactersData as string[];

/**
 * Full-name and well-known nickname aliases for characters whose canonical
 * transcript label in the dataset uses their first name or short form.
 */
export const CHARACTER_ALIASES: Record<string, string[]> = {
  Phil: ['Phil Dunphy', 'Philip Dunphy'],
  Claire: ['Claire Dunphy', 'Claire Pritchett'],
  Haley: ['Haley Dunphy', 'Haley Gwendolyn Dunphy'],
  Alex: ['Alex Dunphy', 'Alexandra Dunphy'],
  Luke: ['Luke Dunphy'],
  Jay: ['Jay Pritchett', 'Jay Francis Pritchett'],
  Gloria: ['Gloria Pritchett', 'Gloria Delgado', 'Gloria Delgado-Pritchett'],
  Manny: ['Manny Delgado', 'Manuel Delgado'],
  Joe: ['Joe Pritchett', 'Fulgencio Joseph Pritchett'],
  Mitchell: ['Mitchell Pritchett', 'Mitch', 'Mitch Pritchett'],
  Cameron: ['Cameron Tucker', 'Cam', 'Cam Tucker', 'Fizbo'],
  Lily: ['Lily Tucker-Pritchett', 'Lily Pritchett'],
  Dylan: ['Dylan Marshall'],
  DeDe: ['DeDe Pritchett', 'Dede'],
  Pepper: ['Pepper Saltzman'],
  Javier: ['Javier Delgado'],
  Andy: ['Andy Bailey'],
  Frank: ['Frank Dunphy'],
  Ronnie: ['Ronnie LeClaire'],
  Rainer: ['Rainer Shine'],
  Arvin: ['Arvin Fennerman'],
  Gil: ['Gil Thorpe'],
};

/**
 * Equivalence groups for spelling and naming variations across transcript sources.
 */
const EQUIVALENT_CHARACTER_GROUPS: string[][] = [
  ['Mitchell', 'Mitch'],
  ['Cameron', 'Cam'],
  ['DeDe', 'Dede'],
];

function normalizeText(value: string): string {
  return value.replace(/\s+/g, ' ').trim().toLowerCase();
}

export interface CharacterSuggestion {
  name: string;
  subtitle: string | null;
}

export function getCharacterSubtitle(name: string): string | null {
  const aliases = CHARACTER_ALIASES[name];
  return aliases && aliases.length > 0 ? aliases[0] : null;
}

export function filterCharacterSuggestions(
  query: string,
  limit: number = 80,
): CharacterSuggestion[] {
  const normalizedQuery = normalizeText(query);

  if (!normalizedQuery) {
    return ALL_CHARACTERS.slice(0, limit).map((name) => ({
      name,
      subtitle: getCharacterSubtitle(name),
    }));
  }

  const scored: Array<{ name: string; score: number; index: number }> = [];

  ALL_CHARACTERS.forEach((name, index) => {
    const lowerName = name.toLowerCase();
    const aliases = CHARACTER_ALIASES[name] ?? [];
    const lowerAliases = aliases.map((a) => a.toLowerCase());

    let score = -1;

    if (lowerName === normalizedQuery) {
      score = 0;
    } else if (lowerAliases.some((a) => a === normalizedQuery)) {
      score = 1;
    } else if (lowerName.startsWith(normalizedQuery)) {
      score = 2;
    } else if (lowerAliases.some((a) => a.startsWith(normalizedQuery))) {
      score = 3;
    } else if (
      lowerName.split(/[\s&-]+/).some((part) => part.startsWith(normalizedQuery))
    ) {
      score = 4;
    } else if (
      lowerAliases.some((a) =>
        a.split(/[\s&-]+/).some((part) => part.startsWith(normalizedQuery)),
      )
    ) {
      score = 5;
    } else if (lowerName.includes(normalizedQuery)) {
      score = 6;
    } else if (lowerAliases.some((a) => a.includes(normalizedQuery))) {
      score = 7;
    }

    if (score >= 0) {
      scored.push({ name, score, index });
    }
  });

  scored.sort((a, b) => a.score - b.score || a.index - b.index);

  return scored.slice(0, limit).map(({ name }) => ({
    name,
    subtitle: getCharacterSubtitle(name),
  }));
}

/**
 * Resolves user text input to a canonical series character name if it matches
 * a character name or known full-name alias (case-insensitively).
 */
export function resolveCharacterName(rawInput: string): string | null {
  const normalized = normalizeText(rawInput);
  if (!normalized) return null;

  const directMatch = ALL_CHARACTERS.find(
    (name) => normalizeText(name) === normalized,
  );
  if (directMatch) return directMatch;

  for (const [canonical, aliases] of Object.entries(CHARACTER_ALIASES)) {
    if (aliases.some((alias) => normalizeText(alias) === normalized)) {
      return canonical;
    }
  }

  return null;
}

export function isCharacterGuessCorrect(
  guessedCharacter: string,
  actualSpeaker: string,
): boolean {
  const normGuess = normalizeText(guessedCharacter);
  const normActual = normalizeText(actualSpeaker);

  if (!normGuess || !normActual) return false;
  if (normGuess === normActual) return true;

  return EQUIVALENT_CHARACTER_GROUPS.some((group) => {
    const normalizedGroup = group.map(normalizeText);
    return (
      normalizedGroup.includes(normGuess) && normalizedGroup.includes(normActual)
    );
  });
}
