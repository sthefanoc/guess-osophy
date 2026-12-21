# Phil's Guess-osophy: turning a Dunder Mifflin memo into a Dunphy family confessional

*December 19, 2026 · PR [sthefanoc/guess-osophy#1](https://github.com/sthefanoc/guess-osophy/pull/1)*

> "Phil's-osophy tip: once a guess lands the correct season, stick with it like a good open-house sign."
> (from the new How to Play dialog, not from the show)

**Phil's Guess-osophy** is a daily guessing game for *Modern Family* fans. You get one line of dialogue a day. You can reveal a little of the scene around it, then you have three tries to name the season and episode. Afterward there's a bonus round: who said it?

It's a sister project to [*That's When She Said*](https://github.com/sthefanoc/thats-when-she-said), the same game for *The Office*. This post covers what we kept, what we redesigned, and the one problem that shaped most of the work: the data.

---

## TL;DR

| | That's When She Said | Phil's Guess-osophy |
|---|---|---|
| Show | *The Office (US)*: 9 seasons, 186 episodes | *Modern Family*: **11 seasons, 250 episodes** |
| Look | Interoffice memo on bond paper | Mockumentary **"Confessional Cam"** viewfinder |
| Puzzle unit | Memo #001 | **Take #001** |
| Archive | Scranton Branch Filing Cabinet | **The Documentary Tape Vault** |
| Stats | Employee Performance Review | **Dunphy Family Report Card** |
| Share header | `That's When She Said #348 ☕📎` | `Phil's Guess-osophy #348 🏡🎩` |
| Episode data | Kaggle / `{schrute}` dataset | **Wikipedia season pages** (CC BY-SA) |
| Dialogue | MIT-licensed transcript dump | **Bring-your-own transcripts** + ingest pipeline |

---

## 1. What stayed the same: the engine

The original game's core was already well factored, so the gameplay logic carried over untouched:

- `gameEngine.ts`: reveals lines, anonymizes speakers (`Speaker A`, `Speaker B`, …), scores guesses and runs the bonus round.
- `dateUtils.ts`: deterministic, DST-safe day numbering from `2026-01-01`.
- `storage.ts`: separate Episode and Character streaks, per-date archive progress.
- The PWA, service worker and Cloudflare Worker that sends a Web Push at about 9:00 AM in each player's timezone.

Every game is still built from one packed integer per day:

```ts
// season * 1_000_000 + episode * 10_000 + lineIndex
export function unpackCandidate(packed: number) {
  const season = Math.floor(packed / 1_000_000);
  const episode = Math.floor((packed % 1_000_000) / 10_000);
  const lineIndex = packed % 10_000;
  return { season, episode, lineIndex };
}
```

*Modern Family* runs to 11 seasons, so `season * 1_000_000` tops out at about 11.2 million, well within a safe JS integer. We changed the shuffle seed to the show's premiere date:

```js
const rng = mulberry32(20090923); // Modern Family premiere date: 2009-09-23
```

---

## 2. The new look: a mockumentary confessional

*The Office* and *Modern Family* are both mockumentaries, but they feel very different. Dunder Mifflin is fluorescent-lit paperwork. The Pritchett-Dunphy-Tucker clan is sunny suburban L.A. The redesign leans into that.

### Palette

```css
:root {
  --mf-teal: #0f4c5c;   /* Pritchett teal: headers, primary buttons */
  --mf-sun: #ffd166;    /* Dunphy sunshine: highlights, the opening line */
  --mf-coral: #e76f51;  /* accents, viewfinder corners */
  --mf-sand: #f3ece0;   /* kitchen-island background */
  --mf-paper: #fffdf8;  /* cards */
}
```

The body has two soft radial "sunlight" glows, top-left yellow and top-right sky blue, laid over a faint dot grid.

### Typography

- **Fraunces** for headings: a warm, slightly playful serif (*Phil's **Guess-osophy***, with the second word in italic sunshine yellow).
- **DM Sans** for UI text.
- **Courier Prime** for dialogue. Documentary crews work from production transcripts, so a typewriter face fits.
- **Caveat** for Phil's handwritten tips.

### The Confessional Cam card

The transcript card got the biggest makeover. It's framed like a camcorder viewfinder, with coral corner brackets and a blinking REC dot:

```css
.viewfinder::before { top: 10px; left: 10px; border-width: 3px 0 0 3px; }
.viewfinder::after  { bottom: 10px; right: 10px; border-width: 0 3px 3px 0; }

.rec-dot { background: #ef4444; animation: recPulse 1.6s ease-in-out infinite; }
@media (prefers-reduced-motion: reduce) { /* no pulse */ }
```

Speaker badges are now rounded pills in family-friendly colors, scene breaks say **"Cut To"**, and the quote of the day is tagged **"Today's Opening Line"**.

### A new logo

The coffee-mug-and-memo icon became a **little house with a question mark for a door**. It's drawn three ways: inline SVG in the header, `favicon.svg`, and a dependency-free PNG generator (`scripts/generate-pwa-icons.mjs`) that rasterizes the house with signed-distance functions for every PWA icon size, including the monochrome Android notification badge.

---

## 3. Speaking *Modern Family*

Every user-facing string was rewritten. A few favorites:

| Where | Before | After |
|---|---|---|
| Win banner | Dundie Award · Archival Excellence | **Phil's Magic Trick · Nailed It** |
| Loss banner | HR Incident File · Out of Attempts | **Family Meeting · Out of Attempts** |
| Load error | Scranton Server Room Outage | **The Dunphy Wi-Fi Went Down** |
| Loading | Pulling today's file from Dunder Mifflin archives… | **Rewinding today's documentary tape…** |
| Speaker hint | Speaker names are anonymized… | **Names are bleeped out until you finish.** |
| Reminder card | Morning Dispatch | **Morning Carpool** |
| Tip jar | Breakroom Coffee Fund | **Pritchett's Closets & Blinds · Voluntary Tip Jar** |
| Bonus empty state | …not found in Dunder Mifflin personnel records | **Nobody by that name at the family dinner table.** |

The bonus round's autocomplete understands how fans actually refer to the family:

```ts
export const CHARACTER_ALIASES: Record<string, string[]> = {
  Phil: ['Phil Dunphy', 'Philip Dunphy'],
  Gloria: ['Gloria Pritchett', 'Gloria Delgado', 'Gloria Delgado-Pritchett'],
  Mitchell: ['Mitchell Pritchett', 'Mitch', 'Mitch Pritchett'],
  Cameron: ['Cameron Tucker', 'Cam', 'Cam Tucker', 'Fizbo'],
  // …
};
```

Type `dunphy` and you get all five Dunphys. Type `cam` and Cameron comes first. The main cast is always listed at the top of the suggestions.

Because this is a fan project, the footer now says so plainly: *Unofficial fan project. Not affiliated with or endorsed by ABC, 20th Television or the creators of Modern Family.*

---

## 4. The hard part: data

### Episode metadata: solved, from Wikipedia

The guess form needs every episode, and the end-of-game episode info needs credits. All of it lives in the `{{Episode list}}` templates on English Wikipedia's season pages, under a CC BY-SA license. `scripts/fetch-episode-metadata.mjs` reads the raw wikitext for all 11 seasons and parses it.

Wikitext has edge cases:

```wikitext
{{Episode list/sublist|Modern Family season 5
| NumParts        = 2
| EpisodeNumber2_1 = 23
| EpisodeNumber2_2 = 24
| Title           = [[The Wedding (Modern Family)|The Wedding]]
| WrittenBy_1     = Abraham Higginbotham, Ben Karlin & Jeffrey Richman
| WrittenBy_2     = Megan Ganz, Christopher Lloyd & Dan O'Shannon
```

- **Two-part episodes** ("The Wedding", the series "Finale") use `_1` / `_2` suffixed fields. Missing them is why the first parse found 246 episodes instead of 250.
- **Credits templates** like `{{StoryTeleplay|s=…|t=…}}` and `{{WritingCredits|t=…|s=…}}` hid ten episodes' writers.
- Citations (`<ref>…</ref>`), wiki links (`[[Target|Label]]`) and nested templates all have to be stripped.

The parser walks balanced `{{…}}` braces and splits parameters only on top-level pipes:

```js
if (body[i] === '|' && depth === 0) { parts.push(current); current = ''; continue; }
```

The output is `src/data/episode-catalog.json`: 250 episodes, each with a title, director, writers, air date and U.S. viewership. A test checks that none are missing:

```ts
expect(ALL_EPISODES).toHaveLength(250);
expect(SEASONS).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
```

IMDb ratings didn't come over, because IMDb's datasets are licensed for non-commercial use only. The end-of-game episode info shows **U.S. viewers** instead (for example "12.61M U.S. viewers" for the Pilot).

### Dialogue: bring your own

This is where the projects differ most. *The Office* has an MIT-licensed transcript dataset. *Modern Family* has nothing comparable on GitHub, Kaggle or Hugging Face, and the main fan-transcript site blocks automated access with an anti-bot challenge. We weren't going to get around that.

So the decision was to **ship the full pipeline, plus a clearly labelled sample**:

1. `scripts/build-dataset.mjs` turns a folder of plain-text transcripts into game data.
2. `transcripts/sample/` holds six episodes of **original placeholder dialogue**, written to exercise the game. While they're active, the app shows a dashed coral banner: *"Sample transcripts loaded. The dialogue below is placeholder text written to test the game, not real lines from Modern Family."*

The input format is meant to be forgiving:

```text
[Dunphy kitchen]                  ← bracketed line / --- / INT./EXT. = new scene
Phil: Good morning, family!       ← Speaker: dialogue
Claire: Phil, it's 6 AM.
(Phil does a magic trick)         ← stage directions dropped
Luke: Is that a real dove?
And why is it in the toaster?     ← un-prefixed text continues the previous line
```

Speakers are normalized (`MITCH` becomes `Mitchell`, `Cam` becomes `Cameron`, `PHIL & CLAIRE` becomes `Phil & Claire`). File names can be `S01E01.txt`, `s1e1 - Pilot.txt` or `1x01.txt`. Daily candidates use the same rules as the original: at least five lines of context on each side, mid-scene, 35–220 characters, seven or more words, and no filler like "Okay." The schedule spreads episodes out so the same one never repeats within 10 days.

```bash
pnpm data:build    # real transcripts in transcripts/
pnpm data:sample   # rebuild the placeholder set
```

---

## 5. What the code review caught

Before opening the PR, a review of the branch found three real bugs, all in the new data layer. All three are fixed in the PR.

**1. Stale transcripts after a rebuild.** The service worker caches `/data/*.json` stale-while-revalidate. Swap the sample data for real data and a returning player could get the *old* cached schedule with the *new* JS bundle. The fix is to cache-bust every data request with a content hash of the build:

```ts
fetch(`${baseUrl}data/puzzles.json?v=${DATASET_INFO.version}`);
```

**2. Speakers like `Man 1:` or `José:` vanished.** The speaker regex only allowed ASCII letters, so those lines were glued onto the previous speaker's line. It's now Unicode-aware:

```js
const SPEAKER_LINE = /^(\p{L}[\p{L}\p{M}\d .'&/#-]{0,40}?)(?:\s*\([^)]*\))?\s*:\s*(.+)$/u;
```

**3. Fixing a typo would wipe everyone's streaks.** Saved progress was namespaced by a hash of *all* transcript content. Now the build writes two values: a stable `id` (`sample` or `mf`) that namespaces progress, and a `version` hash used only for caching. Each saved game also remembers the exact quote it was played on (`puzzleId`), so a rebuild resets only a day whose quote actually changed:

```ts
export function isSavedStateForPuzzle(state: DailyGameState, puzzle: DailyPuzzle) {
  if (state.puzzleNumber !== puzzle.puzzleNumber) return false;
  if (state.puzzleId === undefined || puzzle.puzzleId === undefined) return true;
  return state.puzzleId === puzzle.puzzleId;
}
```

---

## 6. Testing

- **53 automated tests** (Vitest + React Testing Library) cover the game engine, storage and streaks, share text, character aliases, the episode catalog, the share-URL config, PWA and notifications, and the Worker's Web Push crypto and cron logic. The full App flow now asserts that the sample banner is shown.
- **Manual playthrough** in the browser: revealed a line, made a wrong guess (*S9E2 "The Long Goodbye"*) and then the right one (*S9E1 "Lake Life"*), typed `dunphy` and picked Claire in the bonus round, and checked the report card's real credits (directed by James Bagdonas, written by Elaine Ko, aired September 27, 2017, 7.01M viewers).
- Checked the mobile viewport and confirmed no console errors.

---

## 7. What's next

- **Real transcripts:** drop them in `transcripts/` and run `pnpm data:build`.
- **A domain:** set `VITE_APP_URL` for share links, `VAPID_SUBJECT` for Web Push, and add an Open Graph image.
- **Deploy:** `pnpm build && npx wrangler deploy` with a KV namespace for push subscriptions.

Now if you'll excuse us, there's a dove in the toaster.
