import type {
  DailyGameState,
  DailyPuzzle,
  GuessAttempt,
  TranscriptLine,
} from '../types/game';
import { isCharacterGuessCorrect, resolveCharacterName } from './characters';
import { getAppUrl } from './appConfig';
import { formatShortDate } from './dateUtils';

/** Extra context lines for transcripts with speaker names. */
export const MAX_EXTRA_LINES = 5;
/** Subtitle lines carry no speaker clues, so those takes allow more context. */
export const SUBTITLE_MAX_EXTRA_LINES = 7;
export const MAX_ATTEMPTS = 3;
export const SHARE_APP_URL = getAppUrl();

/** True when the take's opening line has a known speaker, i.e. the bonus round is playable. */
export function puzzleHasSpeakers(puzzle: DailyPuzzle): boolean {
  return Boolean(puzzle.lines[puzzle.startLineIndex]?.speaker);
}

export function createInitialGameState(puzzle: DailyPuzzle): DailyGameState {
  const startLine = puzzle.lines[puzzle.startLineIndex];
  const bonusEnabled = puzzleHasSpeakers(puzzle);
  return {
    dateKey: puzzle.dateKey,
    puzzleNumber: puzzle.puzzleNumber,
    ...(puzzle.puzzleId !== undefined ? { puzzleId: puzzle.puzzleId } : {}),
    beforeCount: 0,
    afterCount: 0,
    speakerOrder: startLine?.speaker ? [startLine.speaker] : [],
    bonusEnabled,
    maxExtraLines: bonusEnabled ? MAX_EXTRA_LINES : SUBTITLE_MAX_EXTRA_LINES,
    attempts: [],
    status: 'playing',
    bonusGuess: null,
    bonusCorrect: null,
    completedAt: null,
  };
}

/** True when saved progress belongs to this exact puzzle (same day and same quote). */
export function isSavedStateForPuzzle(
  state: DailyGameState,
  puzzle: DailyPuzzle,
): boolean {
  if (state.puzzleNumber !== puzzle.puzzleNumber) return false;
  if (state.puzzleId === undefined || puzzle.puzzleId === undefined) return true;
  return state.puzzleId === puzzle.puzzleId;
}

/** Saved states from before this flag existed always had a bonus round. */
export function isBonusRoundEnabled(state: DailyGameState): boolean {
  return state.bonusEnabled !== false;
}

export function getMaxExtraLines(state: DailyGameState): number {
  return state.maxExtraLines ?? MAX_EXTRA_LINES;
}

export function isBonusRoundPending(state: DailyGameState): boolean {
  return (
    state.status !== 'playing' && isBonusRoundEnabled(state) && state.bonusGuess === null
  );
}

export function isGameFullyCompleted(state: DailyGameState): boolean {
  return (
    state.status !== 'playing' && (!isBonusRoundEnabled(state) || state.bonusGuess !== null)
  );
}

export function getExtraLinesUsed(state: DailyGameState): number {
  return state.beforeCount + state.afterCount;
}

export function getTotalLinesRevealed(state: DailyGameState): number {
  return 1 + getExtraLinesUsed(state);
}

export function canAddPreviousLine(state: DailyGameState, puzzle: DailyPuzzle): boolean {
  return (
    state.status === 'playing' &&
    getExtraLinesUsed(state) < getMaxExtraLines(state) &&
    puzzle.startLineIndex - state.beforeCount - 1 >= 0
  );
}

export function canAddNextLine(state: DailyGameState, puzzle: DailyPuzzle): boolean {
  return (
    state.status === 'playing' &&
    getExtraLinesUsed(state) < getMaxExtraLines(state) &&
    puzzle.startLineIndex + state.afterCount + 1 < puzzle.lines.length
  );
}

function appendSpeakerOrder(order: string[], speaker: string): string[] {
  return !speaker || order.includes(speaker) ? order : [...order, speaker];
}

export function addPreviousLine(
  state: DailyGameState,
  puzzle: DailyPuzzle,
): DailyGameState {
  if (!canAddPreviousLine(state, puzzle)) return state;
  const nextBefore = state.beforeCount + 1;
  const newLine = puzzle.lines[puzzle.startLineIndex - nextBefore];
  return {
    ...state,
    beforeCount: nextBefore,
    speakerOrder: newLine
      ? appendSpeakerOrder(state.speakerOrder, newLine.speaker)
      : state.speakerOrder,
  };
}

export function addNextLine(
  state: DailyGameState,
  puzzle: DailyPuzzle,
): DailyGameState {
  if (!canAddNextLine(state, puzzle)) return state;
  const nextAfter = state.afterCount + 1;
  const newLine = puzzle.lines[puzzle.startLineIndex + nextAfter];
  return {
    ...state,
    afterCount: nextAfter,
    speakerOrder: newLine
      ? appendSpeakerOrder(state.speakerOrder, newLine.speaker)
      : state.speakerOrder,
  };
}

export function getRevealedLines(
  state: DailyGameState,
  puzzle: DailyPuzzle,
): TranscriptLine[] {
  const start = Math.max(0, puzzle.startLineIndex - state.beforeCount);
  const end = Math.min(puzzle.lines.length - 1, puzzle.startLineIndex + state.afterCount);
  return puzzle.lines.slice(start, end + 1);
}

export function getFullContextWindow(
  puzzle: DailyPuzzle,
  maxExtraLines: number = MAX_EXTRA_LINES,
): TranscriptLine[] {
  const start = Math.max(0, puzzle.startLineIndex - maxExtraLines);
  const end = Math.min(puzzle.lines.length - 1, puzzle.startLineIndex + maxExtraLines);
  return puzzle.lines.slice(start, end + 1);
}

export function getAnonymizedSpeakerLabel(
  realSpeaker: string,
  speakerOrder: string[],
): string {
  const idx = speakerOrder.indexOf(realSpeaker);
  if (idx === -1) return 'Speaker ?';
  return `Speaker ${String.fromCharCode(65 + idx)}`;
}

export interface SubmitGuessResult {
  nextState: DailyGameState;
  attempt?: GuessAttempt;
  error?: string;
}

export function submitGuess(
  state: DailyGameState,
  puzzle: DailyPuzzle,
  season: number,
  episode: number,
  episodeTitle: string,
  nowIso: string = new Date().toISOString(),
): SubmitGuessResult {
  if (state.status !== 'playing') {
    return { nextState: state, error: 'This take has already been completed.' };
  }
  if (state.attempts.length >= MAX_ATTEMPTS) {
    return { nextState: state, error: 'All 3 attempts have been used.' };
  }
  const duplicate = state.attempts.some(
    (a) => a.season === season && a.episode === episode,
  );
  if (duplicate) {
    return {
      nextState: state,
      error: `You already guessed Season ${season}, Episode ${episode}. Pick another episode!`,
    };
  }

  const seasonCorrect = season === puzzle.season;
  const episodeCorrect = seasonCorrect && episode === puzzle.episode;
  const linesUsed = getTotalLinesRevealed(state);

  const attempt: GuessAttempt = {
    attemptNumber: state.attempts.length + 1,
    season,
    episode,
    episodeTitle,
    linesUsed,
    seasonCorrect,
    episodeCorrect,
  };

  const attempts = [...state.attempts, attempt];
  const won = seasonCorrect && episodeCorrect;
  const lost = !won && attempts.length >= MAX_ATTEMPTS;
  const status = won ? 'won' : lost ? 'lost' : 'playing';

  return {
    attempt,
    nextState: {
      ...state,
      attempts,
      status,
      completedAt: status !== 'playing' ? nowIso : null,
    },
  };
}

export interface SubmitBonusGuessResult {
  nextState: DailyGameState;
  bonusCorrect?: boolean;
  error?: string;
}

export function submitBonusGuess(
  state: DailyGameState,
  puzzle: DailyPuzzle,
  rawCharacterGuess: string,
  nowIso: string = new Date().toISOString(),
): SubmitBonusGuessResult {
  if (state.status === 'playing') {
    return {
      nextState: state,
      error: 'Finish guessing the episode before entering the bonus round.',
    };
  }
  if (!isBonusRoundEnabled(state)) {
    return {
      nextState: state,
      error: 'This take has no bonus round because its speakers are unknown.',
    };
  }
  if (state.bonusGuess !== null) {
    return {
      nextState: state,
      error: 'This take’s bonus round has already been completed.',
    };
  }

  const trimmed = rawCharacterGuess.replace(/\s+/g, ' ').trim();
  if (!trimmed) {
    return {
      nextState: state,
      error: 'Please enter or select a character name.',
    };
  }

  const startingLine = puzzle.lines[puzzle.startLineIndex];
  const actualSpeaker = startingLine?.speaker ?? '';

  const resolvedFromCatalog = resolveCharacterName(trimmed);
  const matchesActualDirectly =
    actualSpeaker.length > 0 &&
    trimmed.toLowerCase() === actualSpeaker.toLowerCase();

  if (!resolvedFromCatalog && !matchesActualDirectly) {
    return {
      nextState: state,
      error: 'Please select a character from the autocomplete suggestions.',
    };
  }

  const canonicalGuess = resolvedFromCatalog ?? actualSpeaker;
  const bonusCorrect = isCharacterGuessCorrect(canonicalGuess, actualSpeaker);

  return {
    bonusCorrect,
    nextState: {
      ...state,
      bonusGuess: canonicalGuess,
      bonusCorrect,
      completedAt: nowIso,
    },
  };
}

export function toItalicText(text: string): string {
  return text.replace(/[A-Za-z]/g, (ch) => {
    const code = ch.charCodeAt(0);
    if (code >= 65 && code <= 90) {
      return String.fromCodePoint(0x1d608 + (code - 65));
    }
    return String.fromCodePoint(0x1d622 + (code - 97));
  });
}

function unwrapSingleOuterQuotes(text: string): string {
  const match = text.match(/^(?:"([^"]+)"|“([^“”]+)”)$/);
  return (match?.[1] ?? match?.[2] ?? text).trim();
}

export function buildShareSummary(
  state: DailyGameState,
  puzzle?: DailyPuzzle | null,
): string {
  const maxLines = 1 + getMaxExtraLines(state);
  const outcome =
    state.status === 'won'
      ? `${state.attempts.length}/${MAX_ATTEMPTS} tries`
      : `X/${MAX_ATTEMPTS} tries`;

  const matchingPuzzle =
    puzzle && puzzle.puzzleNumber === state.puzzleNumber ? puzzle : null;
  const formattedDate = formatShortDate(
    matchingPuzzle?.dateKey ?? state.dateKey,
  );
  const dateLabel = formattedDate ? ` · ${formattedDate}` : '';

  const header = `Phil's Guess-osophy #${state.puzzleNumber}${dateLabel} 🏡🎩 (${outcome})`;
  const lines: string[] = [header];

  const rawStartingLine = matchingPuzzle
    ? matchingPuzzle.lines[matchingPuzzle.startLineIndex]?.text
        .replace(/\s+/g, ' ')
        .trim()
    : '';
  const cleanQuote = rawStartingLine
    ? unwrapSingleOuterQuotes(rawStartingLine)
    : '';

  const resultLines = state.attempts.map((a) => {
    const seasonBox = a.seasonCorrect ? '🟩' : '🟥';
    const epBox = a.episodeCorrect ? '🟩' : '🟥';
    return `Try ${a.attemptNumber}: 🎬${a.linesUsed}/${maxLines} ${seasonBox}${epBox}`;
  });

  if (state.bonusCorrect !== null) {
    const bonusBox = state.bonusCorrect ? '🟩' : '🟥';
    resultLines.push(`Bonus (Who said it): 🗣️${bonusBox}`);
  }

  if (cleanQuote) {
    lines.push('', `“${toItalicText(cleanQuote)}”`);
    if (resultLines.length > 0) {
      lines.push('');
    }
  }

  lines.push(...resultLines);
  if (SHARE_APP_URL) {
    lines.push('', SHARE_APP_URL);
  }

  return lines.join('\n');
}
