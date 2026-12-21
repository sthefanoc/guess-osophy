# Subtitle Takes: Playing Phil's Guess-osophy Without Speaker Names

*December 19, 2026*

Phil's Guess-osophy launched with a dataset pipeline that expects transcripts written as `Name: line`. That format powers the bonus round, where you name who said the opening line. Those transcripts are hard to find for *Modern Family*. Subtitles are much easier to come by, but they never say who is talking.

This update teaches the game to play with subtitles. The bonus round now switches itself off for any take that has no speaker names.

## The idea: let the data decide

The obvious move was to delete the bonus round. We chose to make it **data-driven** instead:

- A take whose opening line has a speaker plays exactly as before: masked `SPEAKER A/B` badges, 5 extra lines, then the bonus round.
- A take built from subtitles has no speaker, so it shows plain dialogue, allows **7 extra lines**, and ends as soon as the episode round does.

Transcripts and subtitles can live side by side in `transcripts/`. If you ever find proper transcripts for some episodes, drop them in: those takes get their bonus round back with no code changes.

## Turning subtitles into dialogue lines

Subtitles are made for reading on screen, not for quoting. A single sentence is usually spread over two or three captions:

```srt
1
00:00:01,000 --> 00:00:03,000
<i>Okay, everybody, summer officially starts</i>
the moment this sprinkler turns on.

2
00:00:03,500 --> 00:00:05,000
- Can I go inside now?
- Nobody goes inside.

3
00:00:05,200 --> 00:00:06,000
[sprinkler hissing]
```

The new parser in `scripts/lib/subtitles.mjs` turns that into:

```json
[
  ["", "Okay, everybody, summer officially starts the moment this sprinkler turns on.", 0],
  ["", "Can I go inside now?", 0],
  ["", "Nobody goes inside.", 0]
]
```

Each tuple has the same `[speaker, text, scene]` shape as transcript lines, with an empty speaker. The rules are:

| Subtitle feature | What the build does |
| --- | --- |
| Caption ends mid-sentence | Joined with the next caption |
| `- ` at the start of a line | Starts a new line (a different speaker) |
| Pause of 1.5 s or more | Ends the line, even without punctuation |
| Gap of 8 s or more | New scene, so the "Cut To" divider shows |
| `[sound effects]`, `(sighs)`, ♪ lyrics | Removed |
| `<i>`, `{\an8}`, `PHIL:` SDH labels | Removed |
| Very long plain-text paragraph | Split into sentences |

The merge loop is short. A caption continues the open line unless something says it shouldn't:

```js
const continues =
  open !== null &&
  !piece.newSpeaker &&
  !SENTENCE_END.test(open.text) &&
  open.text.length < MAX_UTTERANCE_CHARS;
```

## Three kinds of input

`pnpm data:build` now accepts:

1. **`.srt` / `.vtt`**: timed subtitles. Timestamps provide the pause and scene detection.
2. **`.txt` transcripts**: the original `Name: line` format.
3. **`.txt` plain subtitles**: text copied from a subtitle site, one caption or paragraph per line. A `.txt` file counts as subtitles when fewer than 20% of its lines have a `Name:` label, and the build says so:

```text
ℹ︎ S07E10.txt: read as subtitles (only 0 "Name:" lines). Hard-wrapped transcripts should be unwrapped to one line per speech.
Built SAMPLE dataset sample@db5347da31: 8 episodes, 180 lines, 59 daily puzzle candidates, 12 characters (2 from subtitles, no bonus round).
```

Because subtitle takes allow 7 extra lines, the build only picks a subtitle line as a daily candidate when it has 7 lines of context on each side, instead of 5.

## How the game decides, per take

When a take starts, the engine checks the opening line and stores the result in the saved game state:

```ts
export function createInitialGameState(puzzle: DailyPuzzle): DailyGameState {
  const bonusEnabled = puzzleHasSpeakers(puzzle);
  return {
    // ...
    bonusEnabled,
    maxExtraLines: bonusEnabled ? MAX_EXTRA_LINES : SUBTITLE_MAX_EXTRA_LINES,
  };
}
```

"Is the game finished?" now accounts for takes with no bonus round:

```ts
export function isGameFullyCompleted(state: DailyGameState): boolean {
  return (
    state.status !== 'playing' && (!isBonusRoundEnabled(state) || state.bonusGuess !== null)
  );
}
```

Games saved before this update have no `bonusEnabled` field, so `isBonusRoundEnabled` treats a missing value as `true`. Nobody loses a bonus round they were in the middle of.

## Keeping streaks fair

Two streaks live side by side: the **Episode Streak** and the **Character Streak**. A subtitle day has no "who said it" question. Should it break your Character Streak? That would punish players for something out of their control.

So a played subtitle day **bridges** the character streak instead. If you named the speaker on Monday, played a subtitle take on Tuesday, and named the speaker again on Wednesday, your Character Streak is 2.

```ts
if (record.bonusEnabled === false) {
  // No bonus round on this take: carry an unbroken character streak through the day.
  if (lastCharacterWonDateKey !== null && diffCalendarDays(lastCharacterWonDateKey, dateKey) === 1) {
    lastCharacterWonDateKey = dateKey;
  }
}
```

If the whole dataset is subtitles (`hasSpeakers: false`), the Character Win % and Character Streak tiles disappear, and How to Play drops the bonus round.

## What players see

- The transcript card reads *"Subtitle take: no speaker names, so you get 7 extra lines."*
- Dialogue cards have no speaker badge; only the opening line keeps its yellow "Today's Opening Line" tag.
- Solving the take goes straight to the report card. It shows **Lines revealed: 3 / 8 subtitle lines** instead of the starting speaker, and there's no bonus verdict banner.
- The share text keeps the 🎬 lines and simply leaves out `Bonus (Who said it)`.
- The Tape Vault shows the take as *Solved* or *Missed*, never *Bonus Pending*.

## About the subtitle source

We looked at subslikescript.com as a source. Automated requests get a captcha-style "Loading…" page, and its `robots.txt` disallows the txt/srt download links, so the build does not scrape it. Subtitle files are added by hand to `transcripts/`, which is git-ignored. Only the generated `public/data` files are committed, and publishing the show's dialogue carries the same copyright considerations as transcripts did.

## Testing

- 62 tests pass. New ones cover the parser (cue merging, dashes, sound and music cues, VTT timestamps, pauses, plain text), the subtitle game flow, saved states from before the update, and subtitle days in stats and the archive.
- In the browser, subtitle Take #353 showed 7 extra lines and no badges, was solved on try 2 with no bonus round, and appeared as "Solved (2/3)" in the archive. A named take still masked its speakers with 5 extra lines.

Drop your `.srt` files into `transcripts/`, run `pnpm data:build`, and the documentary crew takes it from there. 🎬
