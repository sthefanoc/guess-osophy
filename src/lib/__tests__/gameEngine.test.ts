import { describe, expect, it } from 'vitest';
import type { DailyPuzzle } from '../../types/game';
import {
  MAX_ATTEMPTS,
  MAX_EXTRA_LINES,
  SHARE_APP_URL,
  SUBTITLE_MAX_EXTRA_LINES,
  addNextLine,
  addPreviousLine,
  buildShareSummary,
  canAddNextLine,
  canAddPreviousLine,
  createInitialGameState,
  isSavedStateForPuzzle,
  getAnonymizedSpeakerLabel,
  getRevealedLines,
  getTotalLinesRevealed,
  isBonusRoundPending,
  isGameFullyCompleted,
  submitBonusGuess,
  submitGuess,
  toItalicText,
} from '../gameEngine';

function createMockPuzzle(): DailyPuzzle {
  return {
    puzzleNumber: 1,
    dateKey: '2026-12-13',
    season: 4,
    episode: 9,
    startLineIndex: 5,
    episodeMeta: {
      season: 4,
      episode: 9,
      title: 'When a Tree Falls',
      director: 'Steven Levitan',
      writers: ['Ben Karlin'],
      airDate: '2012-11-28',
      overall: null,
      usViewers: 9.5,
      prodCode: "",
    },
    lines: [
      { lineIndex: 0, speaker: 'Claire', text: 'Line zero.', scene: 1 },
      { lineIndex: 1, speaker: 'Luke', text: 'Line one.', scene: 1 },
      { lineIndex: 2, speaker: 'Gloria', text: 'Line two.', scene: 2 },
      { lineIndex: 3, speaker: 'Phil', text: 'Line three.', scene: 2 },
      { lineIndex: 4, speaker: 'Claire', text: 'Line four.', scene: 2 },
      {
        lineIndex: 5,
        speaker: 'Phil',
        text: 'Sometimes I just stand out here and admire the grill for hours.',
        scene: 2,
      },
      { lineIndex: 6, speaker: 'Claire', text: 'Line six.', scene: 2 },
      { lineIndex: 7, speaker: 'Luke', text: 'Line seven.', scene: 2 },
      { lineIndex: 8, speaker: 'Jay', text: 'Line eight.', scene: 2 },
      { lineIndex: 9, speaker: 'Manny', text: 'Line nine.', scene: 2 },
      { lineIndex: 10, speaker: 'Phil', text: 'Line ten.', scene: 2 },
    ],
  };
}

describe('gameEngine', () => {
  it('starts with 1 sentence revealed and anonymizes starting speaker as Speaker A', () => {
    const puzzle = createMockPuzzle();
    const state = createInitialGameState(puzzle);

    expect(getTotalLinesRevealed(state)).toBe(1);
    expect(getRevealedLines(state, puzzle)).toHaveLength(1);
    expect(getRevealedLines(state, puzzle)[0].lineIndex).toBe(5);
    expect(getAnonymizedSpeakerLabel('Phil', state.speakerOrder)).toBe('Speaker A');
    expect(isBonusRoundPending(state)).toBe(false);
    expect(isGameFullyCompleted(state)).toBe(false);
  });

  it('allows adding previous and next lines up to a maximum of 5 extra lines', () => {
    const puzzle = createMockPuzzle();
    let state = createInitialGameState(puzzle);

    state = addPreviousLine(state, puzzle); // line 4 (Claire -> Speaker B)
    state = addNextLine(state, puzzle); // line 6 (Claire -> still Speaker B)
    state = addNextLine(state, puzzle); // line 7 (Luke -> Speaker C)
    state = addPreviousLine(state, puzzle); // line 3 (Phil -> Speaker A)
    state = addNextLine(state, puzzle); // line 8 (Jay -> Speaker D)

    expect(state.beforeCount + state.afterCount).toBe(MAX_EXTRA_LINES);
    expect(getTotalLinesRevealed(state)).toBe(6);
    expect(canAddPreviousLine(state, puzzle)).toBe(false);
    expect(canAddNextLine(state, puzzle)).toBe(false);

    // Attempting to add a 6th extra line is a no-op
    const unchanged = addNextLine(state, puzzle);
    expect(getTotalLinesRevealed(unchanged)).toBe(6);

    // Speaker labels remain stable in order of first reveal
    expect(getAnonymizedSpeakerLabel('Phil', state.speakerOrder)).toBe('Speaker A');
    expect(getAnonymizedSpeakerLabel('Claire', state.speakerOrder)).toBe('Speaker B');
    expect(getAnonymizedSpeakerLabel('Luke', state.speakerOrder)).toBe('Speaker C');
    expect(getAnonymizedSpeakerLabel('Jay', state.speakerOrder)).toBe('Speaker D');
  });

  it('checks season and episode, unlocks bonus round, and builds share summary with bonus outcome', () => {
    const puzzle = createMockPuzzle();
    let state = createInitialGameState(puzzle);

    // Cannot submit bonus guess while still playing episode round
    expect(submitBonusGuess(state, puzzle, 'Phil').error).toMatch(/finish guessing/i);

    // Attempt 1: Wrong season (S2E9)
    const try1 = submitGuess(state, puzzle, 2, 9, 'E-mail Surveillance');
    expect(try1.error).toBeUndefined();
    expect(try1.attempt).toMatchObject({
      attemptNumber: 1,
      linesUsed: 1,
      seasonCorrect: false,
      episodeCorrect: false,
    });
    state = try1.nextState;
    expect(state.status).toBe('playing');

    // Add 2 extra lines before Attempt 2
    state = addPreviousLine(state, puzzle);
    state = addNextLine(state, puzzle);

    // Attempt 2: Right season (S4), wrong episode (E3)
    const try2 = submitGuess(state, puzzle, 4, 3, 'Launch Party');
    expect(try2.attempt).toMatchObject({
      attemptNumber: 2,
      linesUsed: 3,
      seasonCorrect: true,
      episodeCorrect: false,
    });
    state = try2.nextState;
    expect(state.status).toBe('playing');

    // Duplicate guess does not consume the 3rd attempt
    const dup = submitGuess(state, puzzle, 4, 3, 'Launch Party');
    expect(dup.error).toMatch(/already guessed/i);
    expect(dup.nextState.attempts).toHaveLength(2);

    // Attempt 3: Correct season and episode (S4E9)
    state = addNextLine(state, puzzle);
    const try3 = submitGuess(state, puzzle, 4, 9, 'When a Tree Falls');
    state = try3.nextState;
    expect(state.status).toBe('won');
    expect(state.attempts).toHaveLength(MAX_ATTEMPTS);
    expect(isBonusRoundPending(state)).toBe(true);
    expect(isGameFullyCompleted(state)).toBe(false);

    // Invalid/unknown character name does not burn the bonus guess
    const invalidBonus = submitBonusGuess(state, puzzle, 'Micheal Typo');
    expect(invalidBonus.error).toMatch(/select a character/i);
    expect(invalidBonus.nextState.bonusGuess).toBeNull();

    // Valid bonus guess (full name alias resolves to canonical 'Phil')
    const validBonus = submitBonusGuess(state, puzzle, 'Phil Dunphy');
    expect(validBonus.error).toBeUndefined();
    expect(validBonus.bonusCorrect).toBe(true);
    state = validBonus.nextState;
    expect(state.bonusGuess).toBe('Phil');
    expect(state.bonusCorrect).toBe(true);
    expect(isBonusRoundPending(state)).toBe(false);
    expect(isGameFullyCompleted(state)).toBe(true);

    const share = buildShareSummary(state, puzzle);
    expect(share.split('\n')).toEqual([
      "Phil's Guess-osophy #1 · Dec 13, 2026 🏡🎩 (3/3 tries)",
      '',
      '“𝘚𝘰𝘮𝘦𝘵𝘪𝘮𝘦𝘴 𝘐 𝘫𝘶𝘴𝘵 𝘴𝘵𝘢𝘯𝘥 𝘰𝘶𝘵 𝘩𝘦𝘳𝘦 𝘢𝘯𝘥 𝘢𝘥𝘮𝘪𝘳𝘦 𝘵𝘩𝘦 𝘨𝘳𝘪𝘭𝘭 𝘧𝘰𝘳 𝘩𝘰𝘶𝘳𝘴.”',
      '',
      'Try 1: 🎬1/6 🟥🟥',
      'Try 2: 🎬3/6 🟩🟥',
      'Try 3: 🎬4/6 🟩🟩',
      'Bonus (Who said it): 🗣️🟩',
      '',
      SHARE_APP_URL,
    ]);
  });

  it('transitions to bonus round after 3 failed episode attempts and records missed bonus in share text', () => {
    const puzzle = createMockPuzzle();
    let state = createInitialGameState(puzzle);

    state = submitGuess(state, puzzle, 1, 1, 'Pilot').nextState;
    state = submitGuess(state, puzzle, 2, 1, 'The Old Wagon').nextState;
    state = submitGuess(state, puzzle, 3, 1, 'Gay Witch Hunt').nextState;

    expect(state.status).toBe('lost');
    expect(state.attempts).toHaveLength(3);
    expect(isBonusRoundPending(state)).toBe(true);

    // Wrong character guess on bonus round
    const bonusRes = submitBonusGuess(state, puzzle, 'Jay');
    expect(bonusRes.bonusCorrect).toBe(false);
    state = bonusRes.nextState;
    expect(isGameFullyCompleted(state)).toBe(true);

    const share = buildShareSummary(state, puzzle);
    expect(share).toContain('#1 · Dec 13, 2026');
    expect(share).toContain('(X/3 tries)');
    expect(share).toContain(
      '\n\n“𝘚𝘰𝘮𝘦𝘵𝘪𝘮𝘦𝘴 𝘐 𝘫𝘶𝘴𝘵 𝘴𝘵𝘢𝘯𝘥 𝘰𝘶𝘵 𝘩𝘦𝘳𝘦 𝘢𝘯𝘥 𝘢𝘥𝘮𝘪𝘳𝘦 𝘵𝘩𝘦 𝘨𝘳𝘪𝘭𝘭 𝘧𝘰𝘳 𝘩𝘰𝘶𝘳𝘴.”\n\n',
    );
    expect(share).toContain('Bonus (Who said it): 🗣️🟥');
    expect(share.endsWith(`\n\n${SHARE_APP_URL}`)).toBe(true);
  });

  it('formats italic text cleanly and handles missing puzzle or pre-quoted starting lines in share summary', () => {
    expect(toItalicText("That's 100% Señor!")).toBe("𝘛𝘩𝘢𝘵'𝘴 100% 𝘚𝘦ñ𝘰𝘳!");

    const puzzle = createMockPuzzle();
    let state = createInitialGameState(puzzle);
    state = submitGuess(state, puzzle, 4, 9, 'When a Tree Falls').nextState;
    state = submitBonusGuess(state, puzzle, 'Phil').nextState;

    // Without puzzle (or mismatched puzzleNumber), keeps state date and omits quote line cleanly
    const withoutPuzzle = buildShareSummary(state);
    expect(withoutPuzzle.split('\n')).toEqual([
      "Phil's Guess-osophy #1 · Dec 13, 2026 🏡🎩 (1/3 tries)",
      'Try 1: 🎬1/6 🟩🟩',
      'Bonus (Who said it): 🗣️🟩',
      '',
      SHARE_APP_URL,
    ]);

    const mismatchedPuzzle = { ...puzzle, puzzleNumber: 99, dateKey: '2027-03-19' };
    expect(buildShareSummary(state, mismatchedPuzzle)).toBe(withoutPuzzle);

    // Invalid dateKey omits date suffix gracefully without crashing
    expect(
      buildShareSummary({ ...state, dateKey: '2026-02-30' }).split('\n')[0],
    ).toBe("Phil's Guess-osophy #1 🏡🎩 (1/3 tries)");

    // Single outer quotes are unwrapped rather than doubled
    const singleQuotedPuzzle: DailyPuzzle = {
      ...puzzle,
      lines: puzzle.lines.map((line) =>
        line.lineIndex === puzzle.startLineIndex
          ? { ...line, text: '“Gotta go!”' }
          : line,
      ),
    };
    expect(buildShareSummary(state, singleQuotedPuzzle).split('\n')[2]).toBe(
      '“𝘎𝘰𝘵𝘵𝘢 𝘨𝘰!”',
    );

    // Multiple separate quoted phrases preserve inner quotation marks
    const multiQuotedPuzzle: DailyPuzzle = {
      ...puzzle,
      lines: puzzle.lines.map((line) =>
        line.lineIndex === puzzle.startLineIndex
          ? { ...line, text: '"Hi" and "Bye"' }
          : line,
      ),
    };
    expect(buildShareSummary(state, multiQuotedPuzzle).split('\n')[2]).toBe(
      '“"𝘏𝘪" 𝘢𝘯𝘥 "𝘉𝘺𝘦"”',
    );
  });

  it('only reuses saved progress for the exact same quote', () => {
    const withId = { ...createMockPuzzle(), puzzleId: 4_090_005 };
    const saved = createInitialGameState(withId);
    expect(saved.puzzleId).toBe(4_090_005);
    expect(isSavedStateForPuzzle(saved, withId)).toBe(true);
    expect(isSavedStateForPuzzle(saved, { ...withId, puzzleId: 2_010_007 })).toBe(false);
    expect(isSavedStateForPuzzle(saved, { ...withId, puzzleNumber: 2 })).toBe(false);
    // Legacy saved state without puzzleId still matches by puzzle number
    const { puzzleId: _ignored, ...legacy } = saved;
    expect(isSavedStateForPuzzle(legacy, withId)).toBe(true);
  });

  it('runs subtitle takes (no speaker names) without a bonus round and with 7 extra lines', () => {
    const named = createMockPuzzle();
    const puzzle: DailyPuzzle = {
      ...named,
      startLineIndex: 7,
      lines: Array.from({ length: 15 }, (_, idx) => ({
        lineIndex: idx,
        speaker: '',
        text: idx === 7 ? 'Sometimes I just stand out here and admire the grill.' : `Line ${idx}.`,
        scene: 0,
      })),
    };

    let state = createInitialGameState(puzzle);
    expect(state.bonusEnabled).toBe(false);
    expect(state.maxExtraLines).toBe(SUBTITLE_MAX_EXTRA_LINES);
    expect(state.speakerOrder).toEqual([]);

    for (let i = 0; i < SUBTITLE_MAX_EXTRA_LINES; i++) {
      state = i % 2 === 0 ? addPreviousLine(state, puzzle) : addNextLine(state, puzzle);
    }
    expect(getTotalLinesRevealed(state)).toBe(1 + SUBTITLE_MAX_EXTRA_LINES);
    expect(canAddPreviousLine(state, puzzle)).toBe(false);
    expect(canAddNextLine(state, puzzle)).toBe(false);
    expect(state.speakerOrder).toEqual([]);

    state = submitGuess(state, puzzle, 4, 9, 'When a Tree Falls').nextState;
    expect(state.status).toBe('won');
    // Finished straight away: no bonus round to wait for.
    expect(isBonusRoundPending(state)).toBe(false);
    expect(isGameFullyCompleted(state)).toBe(true);

    const bonus = submitBonusGuess(state, puzzle, 'Phil');
    expect(bonus.error).toMatch(/no bonus round/i);
    expect(bonus.nextState).toBe(state);

    const share = buildShareSummary(state, puzzle);
    expect(share).not.toContain('Bonus');
    expect(share).toContain(`Try 1: 🎬${1 + SUBTITLE_MAX_EXTRA_LINES}/${1 + SUBTITLE_MAX_EXTRA_LINES} 🟩🟩`);
  });

  it('treats saved states from before the bonus flag existed as having a bonus round', () => {
    const puzzle = createMockPuzzle();
    const { bonusEnabled: _b, maxExtraLines: _m, ...legacy } = createInitialGameState(puzzle);
    const finished = submitGuess(legacy, puzzle, 4, 9, 'When a Tree Falls').nextState;
    expect(isBonusRoundPending(finished)).toBe(true);
    expect(isGameFullyCompleted(finished)).toBe(false);
    expect(MAX_EXTRA_LINES).toBe(5);
  });
});
