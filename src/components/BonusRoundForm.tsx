import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type FormEvent,
  type KeyboardEvent,
} from 'react';
import { Award, FileWarning, MessageSquareQuote, Send, Sparkles, X } from 'lucide-react';
import type { DailyGameState, DailyPuzzle } from '../types/game';
import {
  ALL_CHARACTERS,
  filterCharacterSuggestions,
} from '../lib/characters';
import { MAX_ATTEMPTS, isBonusRoundPending } from '../lib/gameEngine';

interface BonusRoundFormProps {
  puzzle: DailyPuzzle;
  gameState: DailyGameState;
  errorMessage: string | null;
  onClearError: () => void;
  onSubmitBonusGuess: (characterGuess: string) => void;
}

export function BonusRoundForm({
  puzzle,
  gameState,
  errorMessage,
  onClearError,
  onSubmitBonusGuess,
}: BonusRoundFormProps) {
  const headingId = useId();
  const inputId = useId();
  const hintId = useId();
  const listboxId = useId();
  const errorId = useId();

  const [query, setQuery] = useState('');
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const listboxRef = useRef<HTMLUListElement | null>(null);
  const prevStatusRef = useRef(gameState.status);

  const suggestions = useMemo(
    () => filterCharacterSuggestions(query, 60),
    [query],
  );

  // Route focus to bonus round heading when dynamically transitioning from episode round
  useEffect(() => {
    const wasPlaying = prevStatusRef.current === 'playing';
    prevStatusRef.current = gameState.status;
    if (wasPlaying && isBonusRoundPending(gameState)) {
      headingRef.current?.focus();
    }
  }, [gameState]);

  // Route focus back to input when form validation reports an error
  useEffect(() => {
    if (errorMessage) {
      inputRef.current?.focus();
    }
  }, [errorMessage]);

  // Close suggestions dropdown on outside pointer interaction
  useEffect(() => {
    const handlePointerDown = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, []);

  // Keep keyboard-active option scrolled into view
  useEffect(() => {
    if (!isOpen || activeIndex < 0 || !listboxRef.current) return;
    const optionEl = listboxRef.current.children[activeIndex] as
      | HTMLElement
      | undefined;
    optionEl?.scrollIntoView?.({ block: 'nearest' });
  }, [activeIndex, isOpen]);

  if (!isBonusRoundPending(gameState)) {
    return null;
  }

  const wonEpisode = gameState.status === 'won';
  const startingLine = puzzle.lines[puzzle.startLineIndex];
  const showDropdown = isOpen && suggestions.length > 0;
  const activeOptionId =
    showDropdown && activeIndex >= 0
      ? `${listboxId}-option-${activeIndex}`
      : undefined;

  const selectCharacter = (characterName: string) => {
    onClearError();
    setQuery(characterName);
    setIsOpen(false);
    setActiveIndex(-1);
    inputRef.current?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(suggestions.length > 0 ? 0 : -1);
      } else if (suggestions.length > 0) {
        setActiveIndex((prev) => (prev + 1) % suggestions.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setIsOpen(true);
        setActiveIndex(suggestions.length > 0 ? suggestions.length - 1 : -1);
      } else if (suggestions.length > 0) {
        setActiveIndex((prev) =>
          prev <= 0 ? suggestions.length - 1 : prev - 1,
        );
      }
      return;
    }

    if (event.key === 'Escape') {
      if (isOpen) {
        event.preventDefault();
        setIsOpen(false);
        setActiveIndex(-1);
      }
      return;
    }

    if (event.key === 'Enter' && showDropdown && activeIndex >= 0) {
      const highlighted = suggestions[activeIndex];
      if (
        highlighted &&
        query.trim().toLowerCase() !== highlighted.name.toLowerCase()
      ) {
        event.preventDefault();
        selectCharacter(highlighted.name);
      }
    }
  };

  const handleContainerBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
      setIsOpen(false);
      setActiveIndex(-1);
    }
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setIsOpen(false);
    setActiveIndex(-1);
    onSubmitBonusGuess(query);
  };

  return (
    <section className="rounded-2xl border-2 border-[#e76f51] bg-[#fffdf8] shadow-md">
      {/* Episode Round Result Strip */}
      <div
        className={`flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-xs font-bold sm:px-6 ${
          wonEpisode
            ? 'border-b border-[#e76f51]/40 bg-[#0f4c5c] text-white'
            : 'border-b border-[#991b1b]/25 bg-[#fee2e2] text-[#7f1d1d]'
        }`}
      >
        <div className="flex items-center gap-2">
          {wonEpisode ? (
            <Award className="h-4 w-4 shrink-0 text-[#ffd166]" aria-hidden="true" />
          ) : (
            <FileWarning className="h-4 w-4 shrink-0 text-[#991b1b]" aria-hidden="true" />
          )}
          <span>
            {wonEpisode
              ? `Episode Solved (${gameState.attempts.length}/${MAX_ATTEMPTS} tries)!`
              : 'Episode Round Complete (0/3 tries)'}
          </span>
        </div>
        <span className={wonEpisode ? 'text-[#ffd166]' : 'text-[#991b1b]'}>
          S{puzzle.season}E{puzzle.episode}: &ldquo;{puzzle.episodeMeta.title}&rdquo;
        </span>
      </div>

      <div className="p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#e6dac8] pb-3">
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1 rounded bg-[#ffd166] px-2 py-0.5 text-[11px] font-extrabold tracking-wider text-[#5a3d00] uppercase">
              <Sparkles className="h-3 w-3" aria-hidden="true" />
              Bonus Round
            </span>
            <h2
              ref={headingRef}
              id={headingId}
              tabIndex={-1}
              className="font-corporate text-base font-bold text-[#0f4c5c] outline-none sm:text-lg"
            >
              Guess who said that line
            </h2>
          </div>
          <span className="text-xs font-semibold text-[#556069]">
            1 bonus attempt · {ALL_CHARACTERS.length} series characters
          </span>
        </div>

        {/* Target First Line Reference */}
        {startingLine && (
          <div className="mt-4 rounded-md border border-[#e9b949] bg-[#ffd166]/30 p-3.5">
            <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded bg-[#0f4c5c] px-2 py-0.5 text-[11px] font-bold tracking-wider text-white uppercase">
                <MessageSquareQuote className="h-3 w-3" aria-hidden="true" />
                Speaker A
              </span>
              <span className="text-[11px] font-bold tracking-wider text-[#5a3d00] uppercase">
                First Line Displayed
              </span>
            </div>
            <p className="font-script text-sm leading-relaxed text-[#1b2631] sm:text-[15px]">
              &ldquo;{startingLine.text}&rdquo;
            </p>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          aria-labelledby={headingId}
          className="mt-4 space-y-4"
        >
          <div
            ref={containerRef}
            onBlur={handleContainerBlur}
            className="relative flex flex-col gap-1.5"
          >
            <label
              htmlFor={inputId}
              className="text-xs font-bold tracking-wide text-[#0f4c5c] uppercase"
            >
              Character Name
            </label>
            <span id={hintId} className="text-xs text-[#556069]">
              Type to search every character from <em>Modern Family</em> and pick a
              suggestion.
            </span>

            <div className="relative">
              <input
                ref={inputRef}
                id={inputId}
                name="character"
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-expanded={showDropdown}
                aria-controls={listboxId}
                aria-activedescendant={activeOptionId}
                aria-invalid={errorMessage ? 'true' : undefined}
                aria-describedby={
                  errorMessage ? `${hintId} ${errorId}` : hintId
                }
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="Start typing a name (e.g. Phil, Gloria, Cam)…"
                value={query}
                onFocus={() => setIsOpen(true)}
                onChange={(e) => {
                  onClearError();
                  setQuery(e.target.value);
                  setIsOpen(true);
                  setActiveIndex(0);
                }}
                onKeyDown={handleKeyDown}
                className="w-full rounded-md border-2 border-[#7a8088] bg-white px-3.5 py-2.5 pr-10 font-semibold text-[#1b2631] transition hover:border-[#0f4c5c]"
              />

              {query.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onClearError();
                    setQuery('');
                    setIsOpen(true);
                    setActiveIndex(-1);
                    inputRef.current?.focus();
                  }}
                  aria-label="Clear character input"
                  className="absolute top-1/2 right-2 inline-flex h-8 w-8 -translate-y-1/2 cursor-pointer items-center justify-center rounded text-[#556069] transition hover:bg-[#efe6d6] hover:text-[#0f4c5c]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </div>

            {showDropdown && (
              <ul
                ref={listboxRef}
                id={listboxId}
                role="listbox"
                aria-label="Character suggestions"
                className="absolute top-full right-0 left-0 z-30 mt-1 max-h-60 overflow-y-auto rounded-md border-2 border-[#0f4c5c] bg-white py-1 shadow-xl"
              >
                {suggestions.map((item, idx) => {
                  const isActive = idx === activeIndex;
                  return (
                    <li
                      key={item.name}
                      id={`${listboxId}-option-${idx}`}
                      role="option"
                      aria-selected={isActive}
                      onMouseDown={(e) => e.preventDefault()}
                      onMouseEnter={() => setActiveIndex(idx)}
                      onClick={() => selectCharacter(item.name)}
                      className={`flex min-h-11 cursor-pointer items-center justify-between gap-2 px-3.5 py-2 text-sm transition ${
                        isActive
                          ? 'bg-[#0f4c5c] font-bold text-white'
                          : 'font-semibold text-[#1b2631] hover:bg-[#f6efe2]'
                      }`}
                    >
                      <span>{item.name}</span>
                      {item.subtitle && item.subtitle !== item.name && (
                        <span
                          className={`text-xs ${
                            isActive ? 'text-[#ffd166]' : 'text-[#556069]'
                          }`}
                        >
                          {item.subtitle}
                        </span>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}

            {isOpen && query.trim().length > 0 && suggestions.length === 0 && (
              <div className="rounded-md border border-[#dccfbc] bg-[#fbf5ea] px-3.5 py-2.5 text-xs font-medium text-[#556069]">
                Nobody by that name at the family dinner table.
              </div>
            )}
          </div>

          {errorMessage && (
            <p
              id={errorId}
              role="status"
              aria-live="polite"
              className="rounded-md border border-[#991b1b]/30 bg-[#fee2e2] px-3.5 py-2.5 text-xs font-semibold text-[#991b1b]"
            >
              {errorMessage}
            </p>
          )}

          <button
            type="submit"
            className="flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-[#0f4c5c] px-5 py-3 text-sm font-bold tracking-wide text-white uppercase shadow-sm transition hover:bg-[#17657a]"
          >
            <Send className="h-4 w-4" aria-hidden="true" />
            <span>Submit Bonus Guess</span>
          </button>
        </form>
      </div>
    </section>
  );
}
