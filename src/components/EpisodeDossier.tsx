import {
  Archive,
  Award,
  BellRing,
  Calendar,
  CheckCircle2,
  Clapperboard,
  Coffee,
  Download,
  FileWarning,
  PenTool,
  Tv,
  UserCheck,
  XCircle,
} from 'lucide-react';
import type { DailyGameState, DailyPuzzle, UserStats } from '../types/game';
import { formatDisplayDate } from '../lib/dateUtils';
import {
  getMaxExtraLines,
  isBonusRoundEnabled,
  getTotalLinesRevealed,
  isGameFullyCompleted,
} from '../lib/gameEngine';
import { KOFI_URL, TIP_JAR_COPY } from '../lib/tipJar';
import { StatsPanel } from './StatsPanel';

interface EpisodeDossierProps {
  puzzle: DailyPuzzle;
  gameState: DailyGameState;
  stats: UserStats;
  todayDateKey: string;
  onOpenArchive?: () => void;
  showPostGameDispatchCard?: boolean;
  isStandalone?: boolean;
  remindersEnabled?: boolean;
  canPromptInstall?: boolean;
  onEnableReminders?: () => void;
  onInstallOrOpenAlerts?: () => void;
  onDismissDispatchCard?: () => void;
}

export function EpisodeDossier({
  puzzle,
  gameState,
  stats,
  todayDateKey,
  onOpenArchive,
  showPostGameDispatchCard = false,
  isStandalone = false,
  remindersEnabled = false,
  canPromptInstall = false,
  onEnableReminders,
  onInstallOrOpenAlerts,
  onDismissDispatchCard,
}: EpisodeDossierProps) {
  if (!isGameFullyCompleted(gameState)) {
    return null;
  }

  const won = gameState.status === 'won';
  const bonusWon = gameState.bonusCorrect === true;
  const hasBonus = isBonusRoundEnabled(gameState);
  const maxLines = 1 + getMaxExtraLines(gameState);
  const { episodeMeta } = puzzle;
  const startingLine = puzzle.lines[puzzle.startLineIndex];
  const sentencesUsed = getTotalLinesRevealed(gameState);

  return (
    <section className="overflow-hidden rounded-2xl border-2 border-[#0f4c5c] bg-[#fffdf8] shadow-lg">
      {/* Outcome Banner */}
      <div
        className={`px-5 py-4 sm:px-6 ${
          won
            ? 'border-b-2 border-[#e76f51] bg-[#0f4c5c] text-white'
            : 'border-b-2 border-[#991b1b] bg-[#fee2e2] text-[#7f1d1d]'
        }`}
      >
        <div className="flex items-start gap-3.5">
          <div
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 ${
              won
                ? 'border-[#ffd166] bg-[#ffd166]/15 text-[#ffd166]'
                : 'border-[#991b1b]/40 bg-white text-[#991b1b]'
            }`}
            aria-hidden="true"
          >
            {won ? (
              <Award className="h-6 w-6" aria-hidden="true" />
            ) : (
              <FileWarning className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <div>
            <p
              className={`text-[11px] font-extrabold tracking-[0.16em] uppercase ${
                won ? 'text-[#ffd166]' : 'text-[#991b1b]'
              }`}
            >
              {won
                ? 'Phil’s Magic Trick · Nailed It'
                : 'Family Meeting · Out of Attempts'}
            </p>
            <h2
              id="dossier-heading"
              className="font-corporate mt-0.5 text-lg font-bold sm:text-xl"
            >
              {won
                ? `Solved on Attempt ${gameState.attempts.length} with ${sentencesUsed} ${
                    sentencesUsed === 1 ? 'sentence' : 'sentences'
                  }!`
                : 'All 3 attempts used — here’s the full episode info'}
            </h2>
          </div>
        </div>
      </div>

      {/* Complete Episode Metadata Dossier */}
      <div className="p-5 sm:p-6">
        {/* Bonus Round Verdict Banner (only for takes with a known speaker) */}
        {hasBonus && (
          <div
            className={`mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-4 py-3 text-xs font-bold ${
              bonusWon
                ? 'border-[#166534]/35 bg-[#dcfce7] text-[#166534]'
                : 'border-[#991b1b]/30 bg-[#fee2e2] text-[#991b1b]'
            }`}
          >
            <div className="flex items-center gap-2">
              {bonusWon ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" aria-hidden="true" />
              ) : (
                <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>
                {bonusWon
                  ? `Bonus Round Correct! ${startingLine?.speaker ?? 'Unknown'} said the opening line.`
                  : `Bonus Round Missed — You guessed “${gameState.bonusGuess}”, spoken by ${
                      startingLine?.speaker ?? 'Unknown'
                    }.`}
              </span>
            </div>
            <span className="tracking-wider uppercase">
              {bonusWon ? '+1 Character Streak' : 'Character Streak Reset'}
            </span>
          </div>
        )}

        <div className="rounded-lg border border-[#dccfbc] bg-[#fbf5ea] p-4 sm:p-5">
          <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[#e6dac8] pb-3">
            <div>
              <span className="text-xs font-extrabold tracking-wider text-[#0f4c5c] uppercase">
                Complete Episode Info
              </span>
              <h3 className="font-corporate mt-0.5 text-xl font-bold text-[#0f4c5c]">
                Season {episodeMeta.season}, Episode {episodeMeta.episode}: &ldquo;
                {episodeMeta.title}&rdquo;
              </h3>
            </div>

            {episodeMeta.usViewers !== null && (
              <span className="inline-flex items-center gap-1 rounded-md border border-[#e76f51]/50 bg-[#ffd166] px-2.5 py-1 text-xs font-extrabold text-[#5a3d00]">
                <Tv className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{episodeMeta.usViewers.toFixed(2)}M U.S. viewers</span>
              </span>
            )}
          </div>

          <dl className="mt-3.5 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
            <div className="flex items-start gap-2">
              <UserCheck
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]"
                aria-hidden="true"
              />
              <div>
                <dt className="font-bold text-[#556069] uppercase">
                  {hasBonus ? 'Starting Line Speaker' : 'Lines Revealed'}
                </dt>
                <dd className="mt-0.5 text-sm font-bold text-[#1b2631]">
                  {hasBonus
                    ? `${startingLine?.speaker || 'Unknown'} (${sentencesUsed} / ${maxLines} sentences revealed)`
                    : `${sentencesUsed} / ${maxLines} subtitle lines`}
                </dd>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Calendar
                className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]"
                aria-hidden="true"
              />
              <div>
                <dt className="font-bold text-[#556069] uppercase">
                  Original Air Date
                </dt>
                <dd className="mt-0.5 text-sm font-semibold text-[#1b2631]">
                  {formatDisplayDate(episodeMeta.airDate)}
                </dd>
              </div>
            </div>

            {episodeMeta.director && (
              <div className="flex items-start gap-2">
                <Clapperboard
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-bold text-[#556069] uppercase">
                    Directed By
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#1b2631]">
                    {episodeMeta.director}
                  </dd>
                </div>
              </div>
            )}

            {episodeMeta.writers.length > 0 && (
              <div className="flex items-start gap-2">
                <PenTool
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#0f4c5c]"
                  aria-hidden="true"
                />
                <div>
                  <dt className="font-bold text-[#556069] uppercase">
                    Written By
                  </dt>
                  <dd className="mt-0.5 text-sm font-semibold text-[#1b2631]">
                    {episodeMeta.writers.join(', ')}
                  </dd>
                </div>
              </div>
            )}
          </dl>
        </div>

        {/* Local User Stats Summary */}
        <div className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-corporate text-base font-bold text-[#0f4c5c]">
              Your Family Report Card
            </h3>
            {onOpenArchive && (
              <button
                type="button"
                onClick={onOpenArchive}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md border border-[#0f4c5c]/30 bg-[#fbf5ea] px-3 py-1.5 text-xs font-bold text-[#0f4c5c] transition hover:bg-[#f1e6d2]"
              >
                <Archive className="h-3.5 w-3.5 text-[#e76f51]" aria-hidden="true" />
                <span>Play Past Takes</span>
              </button>
            )}
          </div>
          <StatsPanel
            stats={stats}
            todayDateKey={todayDateKey}
            gameState={gameState}
            puzzle={puzzle}
          />
        </div>

        {/* Subtle Post-Game Install & 9:00 AM Daily Reminder Opt-In Card */}
        {showPostGameDispatchCard && (!isStandalone || !remindersEnabled) && (
          <article
            data-testid="post-game-dispatch-card"
            className="@container mt-6 grid gap-3 rounded-lg border border-[#dccfbc] bg-[#fbf5ea] p-4 sm:p-5 @lg:grid-cols-[1fr_auto] @lg:items-center @lg:gap-x-5 @lg:gap-y-1"
          >
            <header className="@lg:col-start-1">
              <p className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#0f4c5c] uppercase">
                <BellRing className="h-3.5 w-3.5 text-[#e76f51]" aria-hidden="true" />
                <span>Morning Carpool · App &amp; 9 AM Reminder</span>
              </p>
              <h3 className="font-corporate mt-0.5 text-base font-bold text-[#0f4c5c]">
                Never Miss Tomorrow&rsquo;s 9:00 AM Take
              </h3>
            </header>

            <p className="text-xs leading-relaxed text-[#556069] @lg:col-start-1">
              Install <em>Phil&rsquo;s Guess-osophy</em> on your device or get a
              notification around 9:00 AM when the daily guess is available.
            </p>

            <footer className="flex flex-wrap items-center gap-2 @lg:col-start-2 @lg:row-span-2 @lg:row-start-1 @lg:justify-end">
              {!remindersEnabled && onEnableReminders && (
                <button
                  type="button"
                  onClick={onEnableReminders}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#e76f51] bg-[#ffd166] px-3.5 py-2 text-xs font-extrabold text-[#0f4c5c] shadow-xs transition hover:bg-[#ffdd85]"
                >
                  <BellRing className="h-3.5 w-3.5 text-[#0f4c5c]" aria-hidden="true" />
                  <span>Notify Me at 9 AM</span>
                </button>
              )}

              {!isStandalone && onInstallOrOpenAlerts && (
                <button
                  type="button"
                  onClick={onInstallOrOpenAlerts}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[#0f4c5c]/25 bg-[#fffdf8] px-3.5 py-2 text-xs font-bold text-[#0f4c5c] shadow-xs transition hover:border-[#0f4c5c] hover:bg-[#f1e6d2]"
                >
                  <Download className="h-3.5 w-3.5 text-[#e76f51]" aria-hidden="true" />
                  <span>{canPromptInstall ? 'Install App' : 'Install Guide'}</span>
                </button>
              )}

              {onDismissDispatchCard && (
                <button
                  type="button"
                  onClick={onDismissDispatchCard}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-md px-2.5 py-2 text-xs font-semibold text-[#556069] underline decoration-[#556069]/40 underline-offset-2 transition hover:text-[#0f4c5c]"
                >
                  Not now
                </button>
              )}
            </footer>
          </article>
        )}

        {/* Voluntary Post-Game Tip Jar Card */}
        <article className="@container mt-6 grid gap-3 rounded-lg border border-[#e6dac8] bg-[#fbf5ea] p-4 sm:p-5 @lg:grid-cols-[1fr_auto] @lg:items-center @lg:gap-x-5 @lg:gap-y-1">
          <header className="@lg:col-start-1">
            <p className="flex items-center gap-1.5 text-[11px] font-extrabold tracking-wider text-[#0f4c5c] uppercase">
              <Coffee className="h-3.5 w-3.5 text-[#e76f51]" aria-hidden="true" />
              <span>{TIP_JAR_COPY.badge}</span>
            </p>
            <h3 className="font-corporate mt-0.5 text-base font-bold text-[#0f4c5c]">
              {TIP_JAR_COPY.heading}
            </h3>
          </header>

          <p className="text-xs leading-relaxed text-[#556069] @lg:col-start-1">
            {TIP_JAR_COPY.description}
          </p>

          <footer className="@lg:col-start-2 @lg:row-span-2 @lg:row-start-1">
            <a
              href={KOFI_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-10 w-full shrink-0 items-center justify-center gap-2 rounded-md border border-[#0f4c5c]/25 bg-[#fffdf8] px-4 py-2 text-xs font-bold text-[#0f4c5c] shadow-xs transition hover:border-[#0f4c5c] hover:bg-[#f1e6d2] @lg:w-auto"
            >
              <Coffee className="h-4 w-4 text-[#e76f51]" aria-hidden="true" />
              <span>{TIP_JAR_COPY.linkLabel}</span>
            </a>
          </footer>
        </article>
      </div>
    </section>
  );
}
