import { DATASET_INFO } from '../lib/dataset';
import { EPOCH_DATE_KEY, formatShortDate } from '../lib/dateUtils';
import { MAX_EXTRA_LINES, SUBTITLE_MAX_EXTRA_LINES } from '../lib/gameEngine';
import { ModalDialog } from './ModalDialog';

interface HowToPlayDialogProps {
  isOpen: boolean;
  onClose: () => void;
}

export function HowToPlayDialog({ isOpen, onClose }: HowToPlayDialogProps) {
  const { hasSpeakers, subtitleEpisodes } = DATASET_INFO;
  const hasSubtitles = subtitleEpisodes > 0;
  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      subtitle="Phil’s Guess-osophy Handbook"
      title="How to Play"
    >
      <div className="space-y-4 text-sm text-[#1b2631]">
        <p className="font-medium text-[#556069]">
          Every day, the documentary crew hands you one line of dialogue from{' '}
          <em>Modern Family</em>. Identify both the <strong>Season</strong> and{' '}
          <strong>Episode</strong> in <strong>3 attempts</strong>
          {hasSpeakers ? (
            <>
              , then tackle the <strong>Bonus Round</strong>!
            </>
          ) : (
            '.'
          )}
        </p>

        <ol className="list-decimal space-y-2.5 pl-5">
          {hasSpeakers ? (
            <li>
              <strong>Read the starting quote:</strong> Speaker names are masked as{' '}
              <span className="rounded-full bg-[#0f4c5c] px-2 py-0.5 text-[11px] font-bold text-white">
                SPEAKER A
              </span>
              ,{' '}
              <span className="rounded-full bg-[#b5482f] px-2 py-0.5 text-[11px] font-bold text-white">
                SPEAKER B
              </span>
              , etc. so names like Phil, Gloria or Manny don&rsquo;t instantly spoil
              the season or the bonus round.
            </li>
          ) : (
            <li>
              <strong>Read the starting quote:</strong> Lines come from the
              show&rsquo;s subtitles, so there are no speaker names &mdash; just the
              dialogue.
            </li>
          )}
          <li>
            <strong>Expand surrounding context:</strong> Need a clue? Add the{' '}
            <strong>previous line</strong> or <strong>next line</strong> &mdash; up
            to <strong>{MAX_EXTRA_LINES} extra lines</strong> on transcript takes
            {hasSubtitles && (
              <>
                {' '}
                and <strong>{SUBTITLE_MAX_EXTRA_LINES}</strong> on subtitle takes,
                which have no names to lean on
              </>
            )}
            .
          </li>
          <li>
            <strong>Check Season &amp; Episode on each try:</strong> You have{' '}
            <strong>3 attempts</strong> across all <strong>11 seasons</strong> and{' '}
            <strong>250 episodes</strong>. Each guess records how many lines you used
            and marks whether your <strong>Season</strong> and{' '}
            <strong>Episode</strong> are correct.
          </li>
          {hasSpeakers ? (
            <>
              <li>
                <strong>Bonus Round — Guess who said that line:</strong> Whether you
                solve the episode or run out of tries, pick which member of the
                Pritchett-Dunphy-Tucker clan (or guest star) spoke the opening line!
                {hasSubtitles && ' (Only on takes with speaker names.)'}
              </li>
              <li>
                <strong>Track dual streaks &amp; share:</strong> Your{' '}
                <strong>Episode Streak</strong> and <strong>Character Streak</strong> are
                tracked independently, and both appear in your shareable daily report.
              </li>
            </>
          ) : (
            <li>
              <strong>Track your streak &amp; share:</strong> Keep your{' '}
              <strong>Episode Streak</strong> alive and share your daily report.
            </li>
          )}
          <li>
            <strong>Solve previous puzzles:</strong> Open the{' '}
            <strong>Tape Vault</strong> anytime to catch up on past daily takes back to{' '}
            <strong>{formatShortDate(EPOCH_DATE_KEY)}</strong> without losing your
            progress on today&rsquo;s take.
          </li>
        </ol>

        <div className="rounded-xl border border-[#e9b949] bg-[#ffd166]/40 p-3.5 text-xs font-medium text-[#5a3d00]">
          <p className="font-hand text-xl leading-none font-bold text-[#0f4c5c]">
            Phil&rsquo;s-osophy tip:
          </p>
          <p className="mt-1">
            Once a guess lands the{' '}
            <span className="font-bold text-[#166534]">✓ Correct Season</span>, stick
            with it like a good open-house sign. The form keeps that season locked in
            for your remaining tries!
          </p>
        </div>
      </div>
    </ModalDialog>
  );
}
