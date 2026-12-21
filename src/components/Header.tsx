import {
  Archive,
  BarChart3,
  Bell,
  BellRing,
  Flame,
  HelpCircle,
  UserCheck,
} from 'lucide-react';

interface HeaderProps {
  puzzleNumber: number | null;
  activeEpisodeStreak: number;
  activeCharacterStreak: number;
  remindersEnabled?: boolean;
  onOpenArchive: () => void;
  onOpenAlerts?: () => void;
  onOpenHelp: () => void;
  onOpenStats: () => void;
}

export function Header({
  puzzleNumber,
  activeEpisodeStreak,
  activeCharacterStreak,
  remindersEnabled = false,
  onOpenArchive,
  onOpenAlerts,
  onOpenHelp,
  onOpenStats,
}: HeaderProps) {
  return (
    <header className="border-b-4 border-[#e76f51] bg-[#0f4c5c] text-white shadow-md">
      <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
        <div className="flex items-center gap-3">
          <HouseLogo />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-bold tracking-[0.2em] text-[#ffd166] uppercase">
                A Modern Family Quote Game
              </span>
              {puzzleNumber !== null && (
                <span className="rounded-full bg-white/15 px-2 py-0.5 text-[10px] font-bold tracking-wider text-white/90">
                  TAKE #{String(puzzleNumber).padStart(3, '0')}
                </span>
              )}
            </div>
            <h1 className="font-corporate text-xl font-bold tracking-tight text-white sm:text-2xl">
              Phil&rsquo;s <span className="text-[#ffd166] italic">Guess-osophy</span>
            </h1>
          </div>
        </div>

        <nav aria-label="Game controls" className="flex flex-wrap items-center gap-2">
          {activeEpisodeStreak > 0 && (
            <div className="inline-flex items-center gap-1 rounded-full border border-[#ffd166]/40 bg-[#ffd166]/15 px-2.5 py-1 text-xs font-bold text-[#ffd166]">
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                <span className="visually-hidden">Current episode streak: </span>
                Ep {activeEpisodeStreak}
              </span>
            </div>
          )}

          {activeCharacterStreak > 0 && (
            <div className="inline-flex items-center gap-1 rounded-full border border-white/30 bg-white/15 px-2.5 py-1 text-xs font-bold text-white">
              <UserCheck className="h-3.5 w-3.5 text-[#ffd166]" aria-hidden="true" />
              <span>
                <span className="visually-hidden">Current character streak: </span>
                Char {activeCharacterStreak}
              </span>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenArchive}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <Archive className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
            <span>Archive</span>
          </button>

          {onOpenAlerts && (
            <button
              type="button"
              onClick={onOpenAlerts}
              className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
            >
              {remindersEnabled ? (
                <BellRing className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
              ) : (
                <Bell className="h-4 w-4 text-[#ffd166]" aria-hidden="true" />
              )}
              <span>Alerts &amp; App</span>
            </button>
          )}

          <button
            type="button"
            onClick={onOpenHelp}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-white/25 bg-white/10 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/20"
          >
            <HelpCircle className="h-4 w-4" aria-hidden="true" />
            <span>How to Play</span>
          </button>

          <button
            type="button"
            onClick={onOpenStats}
            className="inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-full border border-[#ffd166]/50 bg-[#ffd166] px-3 py-1.5 text-xs font-bold text-[#0f4c5c] transition hover:bg-[#ffdd85]"
          >
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
            <span>Stats</span>
          </button>
        </nav>
      </div>
    </header>
  );
}

/** Little suburban house with a question mark for a door. */
function HouseLogo() {
  return (
    <svg
      viewBox="0 0 48 48"
      className="h-11 w-11 shrink-0 drop-shadow-sm"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="2" y="2" width="44" height="44" rx="12" fill="#ffd166" />
      <path d="M10 24 24 12l14 12" fill="none" stroke="#0a3a47" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 22v14h20V22" fill="#fffdf8" stroke="#0a3a47" strokeWidth="3" strokeLinejoin="round" />
      <rect x="31" y="13" width="3.5" height="6" rx="1" fill="#e76f51" />
      <text x="24" y="34" textAnchor="middle" fontFamily="Fraunces, Georgia, serif" fontWeight="800" fontSize="13" fill="#e76f51">?</text>
    </svg>
  );
}
