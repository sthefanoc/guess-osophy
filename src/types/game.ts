export interface EpisodeMeta {
  season: number;
  episode: number;
  title: string;
  director: string;
  writers: string[];
  airDate: string;
  /** Overall series episode number (1–250). */
  overall: number | null;
  /** U.S. viewers in millions on original broadcast (Wikipedia). */
  usViewers: number | null;
  prodCode: string;
}

export interface DatasetInfo {
  /** Stable namespace for saved progress: 'sample' or 'mf'. */
  id: string;
  /** Content hash of the transcript build, used to cache-bust data files. */
  version: string;
  /** True while the app runs on placeholder sample transcripts. */
  isSample: boolean;
  episodesWithTranscripts: number;
  totalLines: number;
  puzzleCandidates: number;
  /** True when at least one episode has speaker names (enables the bonus round). */
  hasSpeakers: boolean;
  /** Episodes built from subtitles without speaker names. */
  subtitleEpisodes: number;
}

export interface TranscriptLine {
  lineIndex: number;
  /** Character name, or '' when the source (e.g. subtitles) has no speaker names. */
  speaker: string;
  text: string;
  scene: number;
}

export interface DailyPuzzle {
  puzzleNumber: number;
  /** Packed schedule entry (season/episode/line) identifying the exact quote. */
  puzzleId?: number;
  dateKey: string;
  season: number;
  episode: number;
  startLineIndex: number;
  episodeMeta: EpisodeMeta;
  lines: TranscriptLine[];
}

export interface GuessAttempt {
  attemptNumber: number;
  season: number;
  episode: number;
  episodeTitle: string;
  linesUsed: number;
  seasonCorrect: boolean;
  episodeCorrect: boolean;
}

export type GameStatus = 'playing' | 'won' | 'lost';

export interface DailyGameState {
  dateKey: string;
  puzzleNumber: number;
  /** Quote this progress belongs to; saved progress is discarded if the quote changes. */
  puzzleId?: number;
  /** False when the opening line has no known speaker (subtitle sources). Defaults to true. */
  bonusEnabled?: boolean;
  /** Extra context lines allowed for this take. Defaults to MAX_EXTRA_LINES. */
  maxExtraLines?: number;
  beforeCount: number;
  afterCount: number;
  speakerOrder: string[];
  attempts: GuessAttempt[];
  status: GameStatus;
  bonusGuess: string | null;
  bonusCorrect: boolean | null;
  completedAt: string | null;
}

export interface CompletedGameRecord {
  puzzleNumber: number;
  won: boolean;
  attemptsUsed: number;
  linesUsed: number;
  season: number;
  episode: number;
  bonusAnswered?: boolean;
  /** False when this take had no bonus round; such days don't break the character streak. */
  bonusEnabled?: boolean;
  bonusCorrect?: boolean | null;
  bonusGuess?: string | null;
}

export interface UserStats {
  gamesPlayed: number;
  gamesWon: number;
  currentStreak: number;
  maxStreak: number;
  lastCompletedDateKey: string | null;
  lastWonDateKey: string | null;
  bonusPlayed: number;
  bonusWon: number;
  characterStreak: number;
  maxCharacterStreak: number;
  lastCharacterWonDateKey: string | null;
  attemptDistribution: {
    1: number;
    2: number;
    3: number;
    missed: number;
  };
  totalLinesUsedOnWins: number;
  history: Record<string, CompletedGameRecord>;
}
