/**
 * Builds the playable Modern Family dataset from plain-text episode transcripts.
 *
 * Usage:
 *   node scripts/build-dataset.mjs <transcripts-dir> [--sample]
 *
 * Input: one UTF-8 file per episode, named with its season/episode code
 * (e.g. `S01E01.txt`, `s1e1 - Pilot.srt`, `1x01.vtt`).
 *
 * Transcripts (.txt with `Speaker: line` dialogue) look like this:
 *
 *   [Dunphy house - kitchen]          <- bracketed line / `---` / INT./EXT. = new scene
 *   Phil: Good morning, family!       <- `Speaker: dialogue`
 *   Claire: Phil, it's 6 AM.
 *   (Phil does a magic trick)         <- stage directions are dropped
 *   Luke: Is that a real dove?
 *   And why is it in the toaster?     <- un-prefixed text continues the previous line
 *
 * Subtitles have no speaker names: .srt / .vtt files, or a .txt file where
 * fewer than 20% of lines have a `Name:` label (e.g. text copied from a
 * subtitle site). Cues are merged into whole sentences, long timing gaps become
 * scene breaks, and those takes skip the bonus round in the app (speaker '').
 *
 * Output:
 *   public/data/season-N.json    lazy-loaded transcripts [speaker, text, scene][] per episode
 *   public/data/puzzles.json     deterministic daily schedule of packed candidate lines
 *   src/data/characters.json     autocomplete roster (main cast first, then by line count)
 *   src/data/dataset-info.json   build id, sample flag and counts
 *
 * Episode metadata comes from src/data/episode-catalog.json
 * (see scripts/fetch-episode-metadata.mjs).
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import {
  looksLikePlainSubtitles,
  parsePlainSubtitles,
  parseTimedSubtitles,
} from './lib/subtitles.mjs';

const projectRoot = path.resolve(import.meta.dirname, '..');
const args = process.argv.slice(2);
const isSample = args.includes('--sample');
const transcriptsDir = args.find((arg) => !arg.startsWith('--'));

if (!transcriptsDir) {
  console.error('Usage: node scripts/build-dataset.mjs <transcripts-dir> [--sample]');
  process.exit(1);
}

const catalog = JSON.parse(
  fs.readFileSync(path.join(projectRoot, 'src', 'data', 'episode-catalog.json'), 'utf8'),
);
const catalogKeys = new Set(catalog.map((ep) => `${ep.season}-${ep.episode}`));

/** Main cast, always offered first in the bonus-round autocomplete. */
const MAIN_CAST = [
  'Phil',
  'Claire',
  'Haley',
  'Alex',
  'Luke',
  'Jay',
  'Gloria',
  'Manny',
  'Mitchell',
  'Cameron',
  'Lily',
  'Joe',
];

/** Transcript speaker label → canonical label. Keys are lowercase. */
const SPEAKER_ALIASES = {
  mitch: 'Mitchell',
  cam: 'Cameron',
  dede: 'DeDe',
  'phil dunphy': 'Phil',
  'claire dunphy': 'Claire',
  'haley dunphy': 'Haley',
  'alex dunphy': 'Alex',
  'luke dunphy': 'Luke',
  'jay pritchett': 'Jay',
  'gloria pritchett': 'Gloria',
  'manny delgado': 'Manny',
  'mitchell pritchett': 'Mitchell',
  'cameron tucker': 'Cameron',
  'cam tucker': 'Cameron',
  'lily tucker-pritchett': 'Lily',
  'joe pritchett': 'Joe',
};

/** Labels that look like `Name:` but are not dialogue. */
const NON_SPEAKERS = new Set([
  'note',
  'notes',
  'transcript',
  'scene',
  'title',
  'episode',
  'written by',
  'directed by',
  'credits',
  'synopsis',
]);

const SCENE_BREAK = /^(?:\[[^\]]*\]|-{3,}|\*{3,}|={3,}|(?:INT|EXT)\.?\s.*|\(?\s*scene\b.*)$/i;
const SPEAKER_LINE = /^(\p{L}[\p{L}\p{M}\d .'&/#-]{0,40}?)(?:\s*\([^)]*\))?\s*:\s*(.+)$/u;

/** Speaker labels are short and capitalized ("Phil", "Phil & Claire", "Mr. Kim"). */
function isLikelySpeaker(label) {
  const trimmed = label.trim();
  if (NON_SPEAKERS.has(trimmed.toLowerCase())) return false;
  const words = trimmed.split(/\s+/);
  return words.length <= 4 && words.every((word) => /^(?:\p{Lu}|[&#\d])/u.test(word));
}

function parseEpisodeCode(fileName) {
  const match =
    fileName.match(/s(\d{1,2})\s*e(\d{1,2})/i) ?? fileName.match(/(\d{1,2})x(\d{1,2})/i);
  if (!match) return null;
  return { season: Number(match[1]), episode: Number(match[2]) };
}

function toTitleCase(word) {
  return word.replace(/\b([a-z])([a-z']*)/gi, (_, first, rest) => first.toUpperCase() + rest.toLowerCase());
}

function normalizeSpeaker(raw) {
  let cleaned = String(raw || '')
    .replace(/\s+/g, ' ')
    .replace(/\s+and\s+/gi, ' & ')
    .trim();
  // ALL-CAPS script style → Title Case ("PHIL" → "Phil")
  if (cleaned === cleaned.toUpperCase()) cleaned = toTitleCase(cleaned);
  return SPEAKER_ALIASES[cleaned.toLowerCase()] ?? cleaned;
}

function cleanSpoken(text) {
  return String(text || '')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/[♪♫]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function parseTranscript(raw) {
  const lines = [];
  let scene = 0;
  let sceneHasLines = false;

  for (const rawLine of raw.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;

    if (SCENE_BREAK.test(line)) {
      if (sceneHasLines) {
        scene++;
        sceneHasLines = false;
      }
      continue;
    }

    const match = line.match(SPEAKER_LINE);
    if (match && isLikelySpeaker(match[1])) {
      const text = cleanSpoken(match[2]);
      if (text) {
        lines.push([normalizeSpeaker(match[1]), text, scene]);
        sceneHasLines = true;
      }
      continue;
    }

    // Pure stage direction → skip; otherwise treat as continuation of previous line.
    if (/^[([].*[)\]]$/.test(line)) continue;
    const continuation = cleanSpoken(line);
    if (continuation && lines.length > 0) {
      lines[lines.length - 1][1] = `${lines[lines.length - 1][1]} ${continuation}`;
    }
  }

  return lines;
}

const genericFiller =
  /^(yeah|yes|no|nope|okay|ok|oh|uh|um|what|who|why|hey|hi|hello|bye|thank you|thanks|sure|right|well|hmm|huh|really|good|great|nice|wait|stop|go|come on)[.!?,;\s]*$/i;

const seasonFiles = new Map();
const characterCounts = new Map();
const rawCandidates = [];
let totalLines = 0;
let episodesWithTranscripts = 0;
let subtitleEpisodes = 0;

/** Context lines each side a candidate needs: matches the app's extra-line limit. */
const TRANSCRIPT_CONTEXT = 5;
const SUBTITLE_CONTEXT = 7;

function readEpisode(fileName) {
  const raw = fs.readFileSync(path.join(transcriptsDir, fileName), 'utf8');
  if (/\.(?:srt|vtt)$/i.test(fileName)) {
    return { lines: parseTimedSubtitles(raw), isSubtitle: true };
  }
  const transcript = parseTranscript(raw);
  if (looksLikePlainSubtitles(raw, transcript.length)) {
    console.log(
      `ℹ︎ ${fileName}: read as subtitles (only ${transcript.length} "Name:" lines). ` +
        'Hard-wrapped transcripts should be unwrapped to one line per speech.',
    );
    return { lines: parsePlainSubtitles(raw), isSubtitle: true };
  }
  return { lines: transcript, isSubtitle: false };
}

const files = fs
  .readdirSync(transcriptsDir)
  .filter((name) => /\.(?:txt|srt|vtt)$/i.test(name))
  .sort();

for (const fileName of files) {
  const code = parseEpisodeCode(fileName);
  if (!code) {
    console.warn(`⚠︎ Skipping ${fileName}: no S01E01 / 1x01 code in filename.`);
    continue;
  }
  const { season, episode } = code;
  if (!catalogKeys.has(`${season}-${episode}`)) {
    console.warn(`⚠︎ Skipping ${fileName}: S${season}E${episode} is not in the episode catalog.`);
    continue;
  }

  const { lines, isSubtitle } = readEpisode(fileName);
  if (lines.length === 0) {
    console.warn(`⚠︎ Skipping ${fileName}: no dialogue found.`);
    continue;
  }
  if (lines.length >= 10_000) {
    throw new Error(`${fileName} has ${lines.length} lines; the packing format allows 9,999.`);
  }

  if (!seasonFiles.has(season)) seasonFiles.set(season, {});
  if (seasonFiles.get(season)[String(episode)]) {
    throw new Error(`Duplicate transcript for S${season}E${episode} (${fileName}).`);
  }
  seasonFiles.get(season)[String(episode)] = lines;
  episodesWithTranscripts++;
  if (isSubtitle) subtitleEpisodes++;
  totalLines += lines.length;

  for (const [speaker] of lines) {
    if (!speaker) continue;
    characterCounts.set(speaker, (characterCounts.get(speaker) || 0) + 1);
  }

  // Candidate starting lines: enough context on both sides (5 for transcripts,
  // 7 for subtitles), mid-scene, long enough to be interesting and not filler.
  const context = isSubtitle ? SUBTITLE_CONTEXT : TRANSCRIPT_CONTEXT;
  for (let i = context; i < lines.length - context; i++) {
    const [, text, sceneIdx] = lines[i];
    const words = text.split(/\s+/);
    const sameSceneNeighbors =
      (lines[i - 1][2] === sceneIdx ? 1 : 0) + (lines[i + 1][2] === sceneIdx ? 1 : 0);

    if (
      text.length >= 35 &&
      text.length <= 220 &&
      words.length >= 7 &&
      sameSceneNeighbors >= 2 &&
      !genericFiller.test(text)
    ) {
      rawCandidates.push({
        season,
        episode,
        packed: season * 1_000_000 + episode * 10_000 + i,
      });
    }
  }
}

if (rawCandidates.length === 0) {
  console.error('No puzzle candidates found. Check the transcript format described in this script.');
  process.exit(1);
}

// Deterministic mulberry32 PRNG for a reproducible daily schedule across builds
function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const rng = mulberry32(20090923); // Modern Family premiere date: 2009-09-23
const shuffled = [...rawCandidates];
for (let i = shuffled.length - 1; i > 0; i--) {
  const j = Math.floor(rng() * (i + 1));
  [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
}

// Spread out consecutive days so the same episode doesn't repeat in a 10-day
// window and the same season doesn't appear 3 days in a row (best effort).
for (let i = 1; i < shuffled.length; i++) {
  const recentEpisodes = new Set();
  for (let back = Math.max(0, i - 10); back < i; back++) {
    recentEpisodes.add(`${shuffled[back].season}-${shuffled[back].episode}`);
  }
  const prevTwoSameSeason =
    i >= 2 && shuffled[i - 1].season === shuffled[i - 2].season ? shuffled[i - 1].season : null;

  const conflict = (item) =>
    recentEpisodes.has(`${item.season}-${item.episode}`) ||
    (prevTwoSameSeason !== null && item.season === prevTwoSameSeason);

  if (conflict(shuffled[i])) {
    for (let swapIdx = i + 1; swapIdx < Math.min(shuffled.length, i + 60); swapIdx++) {
      if (!conflict(shuffled[swapIdx])) {
        [shuffled[i], shuffled[swapIdx]] = [shuffled[swapIdx], shuffled[i]];
        break;
      }
    }
  }
}

const schedule = shuffled.map((c) => c.packed);

const srcDataDir = path.join(projectRoot, 'src', 'data');
const publicDataDir = path.join(projectRoot, 'public', 'data');
fs.mkdirSync(srcDataDir, { recursive: true });
fs.rmSync(publicDataDir, { recursive: true, force: true });
fs.mkdirSync(publicDataDir, { recursive: true });

const byCount = [...characterCounts.entries()]
  .filter(([name]) => !MAIN_CAST.includes(name))
  .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  .map(([name]) => name);
const characters = [...MAIN_CAST, ...byCount];

const seasonPayloads = [...seasonFiles.entries()].sort((a, b) => a[0] - b[0]);
const hash = crypto.createHash('sha256');
hash.update(JSON.stringify(schedule));
for (const [season, epMap] of seasonPayloads) {
  hash.update(`${season}:${JSON.stringify(epMap)}`);
}
// `id` is a stable namespace for players' saved progress (only changes when switching
// between sample and real data); `version` is a content hash used to cache-bust data files.
const datasetId = isSample ? 'sample' : 'mf';
const datasetVersion = hash.digest('hex').slice(0, 10);

fs.writeFileSync(path.join(srcDataDir, 'characters.json'), JSON.stringify(characters, null, 2) + '\n');

for (const [season, epMap] of seasonPayloads) {
  fs.writeFileSync(path.join(publicDataDir, `season-${season}.json`), JSON.stringify(epMap));
}

fs.writeFileSync(path.join(publicDataDir, 'puzzles.json'), JSON.stringify(schedule));

const info = {
  id: datasetId,
  version: datasetVersion,
  isSample,
  episodesWithTranscripts,
  totalLines,
  puzzleCandidates: schedule.length,
  hasSpeakers: characterCounts.size > 0,
  subtitleEpisodes,
};
fs.writeFileSync(path.join(srcDataDir, 'dataset-info.json'), JSON.stringify(info, null, 2) + '\n');

console.log(
  `Built ${isSample ? 'SAMPLE ' : ''}dataset ${datasetId}@${datasetVersion}: ${episodesWithTranscripts} episodes, ` +
    `${totalLines} lines, ${schedule.length} daily puzzle candidates, ${characters.length} characters` +
    (subtitleEpisodes > 0 ? ` (${subtitleEpisodes} from subtitles, no bonus round).` : '.'),
);
