import { useState } from 'react';
import { ChevronDown, ChevronUp, Eye, Video } from 'lucide-react';
import type { DailyGameState, DailyPuzzle, TranscriptLine } from '../types/game';
import { formatDisplayDate } from '../lib/dateUtils';
import {
  MAX_ATTEMPTS,
  canAddNextLine,
  canAddPreviousLine,
  getAnonymizedSpeakerLabel,
  getExtraLinesUsed,
  getFullContextWindow,
  getMaxExtraLines,
  getRevealedLines,
  getTotalLinesRevealed,
  isBonusRoundPending,
  isBonusRoundEnabled,
  isGameFullyCompleted,
} from '../lib/gameEngine';

interface TranscriptMemoProps {
  puzzle: DailyPuzzle;
  gameState: DailyGameState;
  onAddPrevious: () => void;
  onAddNext: () => void;
}

const SPEAKER_BADGE_STYLES = [
  'bg-[#0f4c5c] text-white border-[#0f4c5c]',
  'bg-[#b5482f] text-white border-[#b5482f]',
  'bg-[#3f6b3a] text-white border-[#3f6b3a]',
  'bg-[#6d3b8c] text-white border-[#6d3b8c]',
  'bg-[#8a5a00] text-white border-[#8a5a00]',
  'bg-[#1e4f8a] text-white border-[#1e4f8a]',
];

function getSpeakerStyle(speaker: string, speakerOrder: string[]): string {
  const idx = speakerOrder.indexOf(speaker);
  const safeIdx = idx >= 0 ? idx : Math.abs(speaker.charCodeAt(0)) % SPEAKER_BADGE_STYLES.length;
  return SPEAKER_BADGE_STYLES[safeIdx % SPEAKER_BADGE_STYLES.length];
}

export function TranscriptMemo({
  puzzle,
  gameState,
  onAddPrevious,
  onAddNext,
}: TranscriptMemoProps) {
  const [showFullSceneAfterEnd, setShowFullSceneAfterEnd] = useState(false);

  const isEpisodeOver = gameState.status !== 'playing';
  const isBonusPending = isBonusRoundPending(gameState);
  const isFullyCompleted = isGameFullyCompleted(gameState);
  const maxExtraLines = getMaxExtraLines(gameState);
  const hasSpeakers = isBonusRoundEnabled(gameState);
  const extraUsed = getExtraLinesUsed(gameState);
  const extraRemaining = maxExtraLines - extraUsed;
  const fullContextWindow = getFullContextWindow(puzzle, maxExtraLines);
  const totalRevealed = getTotalLinesRevealed(gameState);
  const attemptsLeft = MAX_ATTEMPTS - gameState.attempts.length;

  const allowPrev = canAddPreviousLine(gameState, puzzle);
  const allowNext = canAddNextLine(gameState, puzzle);

  const displayedLines: TranscriptLine[] =
    isFullyCompleted && showFullSceneAfterEnd
      ? fullContextWindow
      : getRevealedLines(gameState, puzzle);

  return (
    <section className="paper-sheet viewfinder relative rounded-2xl border border-[#dccfbc] p-5 sm:p-7">
      {/* Mockumentary confessional-cam header */}
      <div className="flex flex-wrap items-start justify-between gap-3 border-b-2 border-dashed border-[#dccfbc] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold tracking-wider text-[#556069] uppercase">
            <span className="rec-dot" aria-hidden="true" />
            <Video className="h-3.5 w-3.5 text-[#0f4c5c]" aria-hidden="true" />
            <span>
              Confessional Cam · {formatDisplayDate(puzzle.dateKey)}
            </span>
          </div>
          <h2
            id="transcript-memo-heading"
            className="font-corporate mt-1 text-lg font-bold text-[#0f4c5c] sm:text-xl"
          >
            Identify the Season &amp; Episode
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="rounded-md border border-[#dccfbc] bg-[#f6efe2] px-2.5 py-1.5 text-xs font-semibold text-[#1b2631]">
            <span>Sentences shown: </span>
            <strong className="font-bold text-[#0f4c5c]">
              {totalRevealed} / {1 + maxExtraLines}
            </strong>
          </div>
          {!isEpisodeOver && (
            <div className="rounded-md border border-[#0f4c5c]/20 bg-[#0f4c5c]/8 px-2.5 py-1.5 text-xs font-semibold text-[#0f4c5c]">
              <span>Attempts left: </span>
              <strong className="font-bold">
                {attemptsLeft} / {MAX_ATTEMPTS}
              </strong>
            </div>
          )}
        </div>
      </div>

      {/* Extra Lines Budget Bar */}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-[#556069]">
        <span>
          {isFullyCompleted
            ? hasSpeakers
              ? 'Character names unlocked! Review the dialogue below:'
              : 'That’s a wrap! Review the dialogue below:'
            : isBonusPending
              ? 'Bonus Round active! Guess who said the opening line to unlock everyone’s names.'
              : hasSpeakers
                ? `Names are bleeped out until you finish. Extra lines remaining: ${extraRemaining} of ${maxExtraLines}.`
                : `Subtitle take: no speaker names, so you get ${maxExtraLines} extra lines. Remaining: ${extraRemaining}.`}
        </span>
        <div
          className="flex items-center gap-1.5"
          aria-label={`${extraUsed} of ${maxExtraLines} extra lines added`}
        >
          {Array.from({ length: maxExtraLines }).map((_, idx) => (
            <span
              key={idx}
              className={`h-2.5 w-2.5 rounded-full border ${
                idx < extraUsed
                  ? 'border-[#0f4c5c] bg-[#0f4c5c]'
                  : 'border-[#cbbda7] bg-transparent'
              }`}
            />
          ))}
        </div>
      </div>

      {/* Add Previous Line Control */}
      {!isEpisodeOver && (
        <div className="mt-4">
          <button
            type="button"
            onClick={onAddPrevious}
            disabled={!allowPrev}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#0f4c5c]/45 bg-[#f7f0e3] px-4 py-2 text-xs font-bold tracking-wide text-[#0f4c5c] uppercase transition hover:border-[#0f4c5c] hover:bg-[#f1e6d2] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronUp className="h-4 w-4" aria-hidden="true" />
            <span>
              {extraRemaining > 0
                ? `Add Previous Line (${extraRemaining} extra left)`
                : `Maximum ${maxExtraLines} Extra Lines Reached`}
            </span>
          </button>
        </div>
      )}

      {/* Dialogue Lines */}
      <ol
        role="list"
        aria-label="Episode dialogue lines"
        className="mt-4 space-y-3"
      >
        {displayedLines.map((line, idx) => {
          const prevLine = idx > 0 ? displayedLines[idx - 1] : null;
          const crossedScene = prevLine !== null && prevLine.scene !== line.scene;
          const isStart = line.lineIndex === puzzle.startLineIndex;
          const speakerLabel = isFullyCompleted
            ? line.speaker
            : getAnonymizedSpeakerLabel(line.speaker, gameState.speakerOrder);
          const badgeStyle = getSpeakerStyle(line.speaker, gameState.speakerOrder);

          return (
            <li key={line.lineIndex} className="animate-line-reveal">
              {crossedScene && (
                <div
                  className="my-2.5 flex items-center gap-3 text-[11px] font-bold tracking-[0.18em] text-[#6b7078] uppercase"
                  aria-label="Scene break"
                >
                  <span className="h-px flex-1 bg-[#e6dac8]" />
                  <span>Cut To</span>
                  <span className="h-px flex-1 bg-[#e6dac8]" />
                </div>
              )}

              <div
                className={`rounded-xl border p-3.5 transition ${
                  isStart
                    ? 'border-[#e9b949] bg-[#ffd166]/35 shadow-xs'
                    : 'border-[#e9dfcf] bg-white/80'
                }`}
              >
                {(line.speaker || isStart) && (
                  <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                    {line.speaker ? (
                      <span
                        className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase ${badgeStyle}`}
                      >
                        {speakerLabel}
                      </span>
                    ) : (
                      <span />
                    )}
                    {isStart && (
                      <span className="rounded-full bg-[#ffd166] px-2.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#5a3d00] uppercase">
                        Today&rsquo;s Opening Line
                      </span>
                    )}
                  </div>
                )}
                <p className="font-script text-[15px] leading-relaxed text-[#1b2631] sm:text-base">
                  &ldquo;{line.text}&rdquo;
                </p>
              </div>
            </li>
          );
        })}
      </ol>

      {/* Add Next Line Control (while playing) OR Full Scene Toggle (when fully completed) */}
      {!isEpisodeOver ? (
        <div className="mt-4">
          <button
            type="button"
            onClick={onAddNext}
            disabled={!allowNext}
            className="flex min-h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#0f4c5c]/45 bg-[#f7f0e3] px-4 py-2 text-xs font-bold tracking-wide text-[#0f4c5c] uppercase transition hover:border-[#0f4c5c] hover:bg-[#f1e6d2] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <ChevronDown className="h-4 w-4" aria-hidden="true" />
            <span>
              {extraRemaining > 0
                ? `Add Next Line (${extraRemaining} extra left)`
                : `Maximum ${maxExtraLines} Extra Lines Reached`}
            </span>
          </button>
        </div>
      ) : isFullyCompleted ? (
        <div className="mt-4 flex justify-end">
          <button
            type="button"
            onClick={() => setShowFullSceneAfterEnd((prev) => !prev)}
            aria-pressed={showFullSceneAfterEnd}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-md border border-[#0f4c5c]/30 bg-[#f6efe2] px-3 py-1.5 text-xs font-bold text-[#0f4c5c] transition hover:bg-[#ece2d0]"
          >
            <Eye className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {showFullSceneAfterEnd
                ? `Show Only My ${totalRevealed} Used Sentence${totalRevealed === 1 ? '' : 's'}`
                : `Reveal All ${fullContextWindow.length} Surrounding Lines`}
            </span>
          </button>
        </div>
      ) : null}
    </section>
  );
}
