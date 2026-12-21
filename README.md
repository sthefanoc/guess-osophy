# Phil's Guess-osophy

A daily *Modern Family* dialogue guessing game inspired by Wordle. It's styled as a mockumentary "confessional cam" from the Pritchett-Dunphy-Tucker household.

> Unofficial fan project. Not affiliated with or endorsed by ABC, 20th Television or the creators of *Modern Family*.

## Gameplay Rules

- **One daily take:** everyone gets the same line of dialogue each day, drawn from all **11 seasons (250 episodes)** of *Modern Family*.
- **Reveal the scene:** stuck? Reveal the **previous line** or **next line** from the transcript, up to **5 extra lines** (6 in total). Takes built from subtitles, which have no speaker names, allow **7 extra lines**.
- **Anonymized speakers:** while you guess, characters show as `SPEAKER A`, `SPEAKER B` and so on. That way names like Phil, Gloria or Manny don't give the season away.
- **3 attempts:** each guess picks a **season** and an **episode**. The log shows how many lines you used and whether the season and episode were right. Once a guess gets the season right, the form keeps that season selected.
- **Bonus round, "Guess who said that line":** after the episode round, use the character autocomplete to name who spoke the opening line. Only takes with speaker names have a bonus round; subtitle takes end after the episode round and don't break your Character Streak. It accepts full names and nicknames such as *Mitch*, *Cam* or *Gloria Delgado-Pritchett*.
- **Report card, two streaks and sharing:** you get the full episode credits (director, writers, air date, U.S. viewers), an **Episode Streak** and a **Character Streak**, and a Wordle-style report you can share.
- **Tape vault:** replay any earlier take back to Take `#001` (`2026-01-01`). Progress is saved separately for each date.
- **Installable PWA and ~9:00 AM reminders:** install the app and opt into a Web Push reminder at about 9:00 AM in your local timezone.

## Tech Stack

- **React 19 + TypeScript + Vite**
- **Tailwind CSS v4** (Fraunces / DM Sans / Courier Prime / Caveat)
- **Cloudflare Workers** (Web Push RFC 8291/8292, Cron Triggers, KV)
- **Vitest + React Testing Library**
- Transcripts are split per season (`public/data/season-N.json`) and loaded only when needed

## Local Development

```bash
pnpm install
pnpm dev
```

## Scripts

- `pnpm dev`: start the local Vite dev server
- `pnpm test`: run the unit and UI integration tests
- `pnpm typecheck`: run TypeScript type checking
- `pnpm build`: typecheck and create the production bundle in `dist/`
- `pnpm data:episodes`: rebuild `src/data/episode-catalog.json` (all 250 episodes) from Wikipedia
- `pnpm data:build`: build the playable dataset from your transcripts in `transcripts/`
- `pnpm data:sample`: rebuild the bundled **sample** dataset from `transcripts/sample/`
- `pnpm icons:generate`: regenerate the PWA and notification PNG icons in `public/icons/`
- `pnpm push:generate-vapid`: generate a P-256 VAPID keypair for Cloudflare Web Push

## Transcripts and the dataset

The repo ships with a **sample dataset**: eight episodes (six transcripts, one `.srt` and one plain-text subtitle file) of *original placeholder dialogue*, written to exercise the game. While it's active, the app shows a "Sample transcripts loaded" banner. Episode titles, credits and air dates are real, and the guess form always lists all 250 episodes.

To play with real dialogue:

1. Add one UTF-8 file per episode to `transcripts/` (`.txt`, `.srt` or `.vtt`). Name each file with its episode code, for example `S01E01.txt`, `s1e1 - Pilot.srt` or `1x01.txt`.
2. Write each line of dialogue as `Speaker: line`. A bracketed line (`[Dunphy kitchen]`), `---` or an `INT.`/`EXT.` heading starts a new scene. Stage directions in `( )` or `[ ]` are dropped, and lines without a speaker are joined to the line before them:

   ```text
   [Dunphy kitchen]
   Phil: Good morning, family!
   Claire: Phil, it's 6 AM.
   (Phil does a magic trick)
   Luke: Is that a real dove?
   ```

   **Subtitles work too.** Drop in `.srt` or `.vtt` files, or a `.txt` file with plain subtitle text (one caption or paragraph per line, no names). A `.txt` file where fewer than 20% of lines have a `Name:` label is read as subtitles. The build joins captions split mid-sentence back together, splits `- ` dash lines into separate lines, drops `[sound effects]`, `(directions)` and ♪ song lyrics, and starts a new scene after a gap of 8 seconds or more (or at a `---` line in plain text). Subtitle takes hide speaker labels, skip the bonus round and allow 7 extra lines. Transcripts and subtitles can be mixed; if no episode has speaker names, the Character Win % and Character Streak are hidden too.

3. Run `pnpm data:build`. It writes `public/data/*.json`, `src/data/characters.json` and `src/data/dataset-info.json`, and prints a warning for any file it skips.

Speaker labels are normalized: `MITCH` and `Mitch` both become `Mitchell`, and `Cam` becomes `Cameron`. The main cast is always listed first in the autocomplete. Raw transcript files in `transcripts/` are git-ignored; only the generated `public/data` files are committed. Saved progress is kept separately for the sample and real datasets, so switching to real data starts everyone fresh. Later rebuilds keep players' stats and streaks. If a day's quote changes, only that day's in-progress game resets. Data files are cache-busted with the build's content hash, so the offline service worker never mixes old and new transcripts.

## Configuration

Copy `.env.example` to `.env.local` and set:

- `VITE_APP_URL`: the public URL used in shared reports. If unset, the current origin is used.
- `VITE_KOFI_URL`: an optional Ko-fi page for the tip jar.
- `VITE_PUSH_API_BASE_URL`: an optional base URL for the Worker push API. If unset, the same origin is used.

## Cloudflare Web Push Setup (~9:00 AM Daily Reminders)

1. Generate VAPID keys:
   ```bash
   pnpm push:generate-vapid
   ```
2. Create a Cloudflare KV namespace for push subscriptions and add its ID to `wrangler.jsonc` under `kv_namespaces` (`binding: "PUSH_SUBSCRIPTIONS"`).
3. Set `VAPID_SUBJECT` in `wrangler.jsonc` to your production URL or a `mailto:` contact, then store the VAPID secrets:
   ```bash
   npx wrangler secret put VAPID_PUBLIC_KEY
   npx wrangler secret put VAPID_PRIVATE_KEY
   ```
4. Deploy the static bundle and the scheduled Worker:
   ```bash
   pnpm build && npx wrangler deploy
   ```

## Attribution

- Game engine adapted from [*That's When She Said*](https://github.com/sthefanoc/thats-when-she-said).
- Episode titles, credits, air dates and U.S. viewership come from the English Wikipedia *Modern Family* season pages ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)).
