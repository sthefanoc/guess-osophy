import {
  CheckCircle2,
  Clock,
  FileQuestion,
  FolderOpen,
  Sparkles,
  XCircle,
} from 'lucide-react';
import type { DailyGameState, UserStats } from '../types/game';
import {
  formatShortDate,
  getAvailablePuzzleDates,
  type ArchiveDateEntry,
} from '../lib/dateUtils';
import { MAX_ATTEMPTS } from '../lib/gameEngine';
import {
  getArchivePuzzleStatus,
  type ArchivePuzzleStatus,
} from '../lib/storage';
import { ModalDialog } from './ModalDialog';

interface ArchiveDialogProps {
  isOpen: boolean;
  onClose: () => void;
  todayDateKey: string;
  selectedDateKey: string;
  stats: UserStats;
  allPuzzleStates: Record<string, DailyGameState>;
  onSelectDate: (dateKey: string) => void;
}

interface EnrichedArchiveItem extends ArchiveDateEntry {
  status: ArchivePuzzleStatus;
  attemptsUsed: number | null;
  bonusCorrect: boolean | null;
}

export function ArchiveDialog({
  isOpen,
  onClose,
  todayDateKey,
  selectedDateKey,
  stats,
  allPuzzleStates,
  onSelectDate,
}: ArchiveDialogProps) {
  if (!isOpen) {
    return (
      <ModalDialog
        isOpen={false}
        onClose={onClose}
        subtitle="The Documentary Tape Vault"
        title="Past Takes"
      >
        {null}
      </ModalDialog>
    );
  }

  const entries = getAvailablePuzzleDates(todayDateKey);

  const items: EnrichedArchiveItem[] = entries.map((entry) => {
    const status = getArchivePuzzleStatus(
      entry.dateKey,
      entry.puzzleNumber,
      stats,
      allPuzzleStates,
    );
    const savedState = allPuzzleStates[entry.dateKey];
    const matchingSaved =
      savedState && savedState.puzzleNumber === entry.puzzleNumber
        ? savedState
        : null;
    const historyRecord = stats.history[entry.dateKey];
    const matchingHistory =
      historyRecord && historyRecord.puzzleNumber === entry.puzzleNumber
        ? historyRecord
        : null;

    const attemptsUsed =
      matchingSaved && matchingSaved.attempts.length > 0
        ? matchingSaved.attempts.length
        : (matchingHistory?.attemptsUsed ?? null);

    const bonusCorrect =
      matchingSaved?.bonusCorrect ?? matchingHistory?.bonusCorrect ?? null;

    return {
      ...entry,
      status,
      attemptsUsed,
      bonusCorrect,
    };
  });

  const completedCount = items.filter(
    (item) => item.status === 'won' || item.status === 'lost',
  ).length;
  const nextUnfinished = items.find(
    (item) =>
      item.dateKey !== selectedDateKey &&
      item.status !== 'won' &&
      item.status !== 'lost',
  );

  const completionPct =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const handlePick = (dateKey: string) => {
    onSelectDate(dateKey);
    onClose();
  };

  return (
    <ModalDialog
      isOpen={isOpen}
      onClose={onClose}
      subtitle="The Documentary Tape Vault"
      title="Past Takes"
    >
      <div className="space-y-4">
        {/* Summary & Quick Jump */}
        <div className="rounded-lg border border-[#dccfbc] bg-[#fbf5ea] p-3.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-extrabold tracking-wider text-[#0f4c5c] uppercase">
                Archive Progress
              </p>
              <p className="mt-0.5 text-xs font-semibold text-[#556069]">
                {completedCount} of {items.length} takes completed ({completionPct}%)
              </p>
            </div>

            {nextUnfinished && (
              <button
                type="button"
                onClick={() => handlePick(nextUnfinished.dateKey)}
                className="inline-flex min-h-9 cursor-pointer items-center gap-1.5 rounded-md bg-[#0f4c5c] px-3 py-1.5 text-xs font-bold text-[#ffd166] transition hover:bg-[#17657a]"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  Play Take #{String(nextUnfinished.puzzleNumber).padStart(3, '0')}
                </span>
              </button>
            )}
          </div>

          <div
            className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-[#e9dfcf]"
            aria-hidden="true"
          >
            <div
              className="h-full rounded-full bg-[#166534] transition-all"
              style={{ width: `${completionPct}%` }}
            />
          </div>
        </div>

        {/* Playable Take List (Newest to Jan 01) */}
        <ol
          role="list"
          aria-label="Available daily takes"
          className="space-y-2"
        >
          {items.map((item, idx) => {
            const isSelected = item.dateKey === selectedDateKey;
            const paddedNum = String(item.puzzleNumber).padStart(3, '0');
            const shortDate = formatShortDate(item.dateKey);

            return (
              <li
                key={item.dateKey}
                className={idx >= 12 ? 'archive-item-deferred' : undefined}
              >
                <button
                  type="button"
                  onClick={() => handlePick(item.dateKey)}
                  aria-current={isSelected ? 'true' : undefined}
                  className={`flex min-h-13 w-full cursor-pointer flex-wrap items-center justify-between gap-2 rounded-lg border px-3.5 py-2.5 text-left transition ${
                    isSelected
                      ? 'border-2 border-[#0f4c5c] bg-[#ffd166]/35 shadow-xs'
                      : 'border-[#e6dac8] bg-white hover:border-[#0f4c5c]/50 hover:bg-[#fbf5ea]'
                  }`}
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-[#0f4c5c] px-2 py-0.5 font-script text-xs font-bold text-white">
                      #{paddedNum}
                    </span>
                    <span className="text-sm font-bold text-[#1b2631]">
                      {shortDate}
                    </span>
                    {item.isToday && (
                      <span className="rounded border border-[#e76f51]/50 bg-[#ffd166] px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#5a3d00] uppercase">
                        Today
                      </span>
                    )}
                    {isSelected && (
                      <span className="rounded bg-[#0f4c5c]/10 px-1.5 py-0.5 text-[10px] font-extrabold tracking-wider text-[#0f4c5c] uppercase">
                        Viewing
                      </span>
                    )}
                  </div>

                  <StatusBadge
                    status={item.status}
                    attemptsUsed={item.attemptsUsed}
                    bonusCorrect={item.bonusCorrect}
                  />
                </button>
              </li>
            );
          })}
        </ol>
      </div>
    </ModalDialog>
  );
}

function StatusBadge({
  status,
  attemptsUsed,
  bonusCorrect,
}: {
  status: ArchivePuzzleStatus;
  attemptsUsed: number | null;
  bonusCorrect: boolean | null;
}) {
  const bonusLabel =
    bonusCorrect === true
      ? ' · Bonus ✓'
      : bonusCorrect === false
        ? ' · Bonus ✗'
        : '';

  if (status === 'won') {
    const triesText =
      attemptsUsed !== null ? ` (${attemptsUsed}/${MAX_ATTEMPTS})` : '';
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#166534]/30 bg-[#dcfce7] px-2.5 py-0.5 text-[11px] font-bold text-[#166534]">
        <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>
          Solved{triesText}
          {bonusLabel}
        </span>
      </span>
    );
  }

  if (status === 'lost') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#991b1b]/30 bg-[#fee2e2] px-2.5 py-0.5 text-[11px] font-bold text-[#991b1b]">
        <XCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Missed (X/{MAX_ATTEMPTS}){bonusLabel}</span>
      </span>
    );
  }

  if (status === 'bonus_pending') {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#e76f51]/50 bg-[#ffd166]/60 px-2.5 py-0.5 text-[11px] font-bold text-[#5a3d00]">
        <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>Bonus Pending</span>
      </span>
    );
  }

  if (status === 'in_progress') {
    const triesText =
      attemptsUsed !== null && attemptsUsed > 0
        ? ` (${attemptsUsed}/${MAX_ATTEMPTS})`
        : '';
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-[#0f4c5c]/25 bg-[#0f4c5c]/10 px-2.5 py-0.5 text-[11px] font-bold text-[#0f4c5c]">
        <FolderOpen className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        <span>In Progress{triesText}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-[#dccfbc] bg-[#f6efe2] px-2.5 py-0.5 text-[11px] font-semibold text-[#556069]">
      <FileQuestion className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>Unsolved</span>
    </span>
  );
}
