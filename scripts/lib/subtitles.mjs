/**
 * Subtitle → dialogue-line parsing for the dataset build.
 *
 * Subtitles (.srt / .vtt, or plain text exported from a subtitle site) carry no
 * speaker names, and one spoken sentence is often split across several cues.
 * This module turns them into the same `[speaker, text, scene]` tuples the
 * transcript parser emits, with `speaker` set to '' (unknown).
 */

/** A gap this long between two cues is treated as a scene change ("Cut To"). */
export const SCENE_GAP_MS = 8_000;
/** A pause this long between cues ends the utterance even without punctuation. */
export const UTTERANCE_GAP_MS = 1_500;
/** Merged utterances longer than this are flushed even without end punctuation. */
const MAX_UTTERANCE_CHARS = 280;

const TIMESTAMP =
  /^\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[,.](\d{1,3})\s*-->\s*(?:(\d{1,2}):)?(\d{1,2}):(\d{2})[,.](\d{1,3})/;
const SENTENCE_END = /(?:[.!?…]|[.!?…]["'”’)\]])$/;

function toMs(h, m, s, ms) {
  return ((Number(h || 0) * 60 + Number(m)) * 60 + Number(s)) * 1000 + Number(ms.padEnd(3, '0'));
}

/**
 * Removes formatting and non-dialogue noise from one subtitle text line:
 * HTML/ASS tags, [sound effects], (stage directions), music notes and SDH
 * speaker labels such as `PHIL:` (subtitle labels are too sparse to trust).
 */
export function cleanSubtitleText(text) {
  return String(text || '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\{\\[^}]*\}/g, ' ')
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*\)/g, ' ')
    .replace(/^\s*[A-Z][A-Z .'-]{1,30}:\s+/, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function isMusicOnly(text) {
  return /^[♪♫#\s]/.test(text) && /[♪♫]/.test(text);
}

/** Splits a cue's text lines into utterance pieces; a leading `-` marks a new speaker. */
function splitCueText(textLines) {
  const pieces = [];
  for (const raw of textLines) {
    if (isMusicOnly(raw.trim())) continue;
    const startsNewSpeaker = /^\s*[-–—]\s*/.test(raw);
    const text = cleanSubtitleText(raw.replace(/^\s*[-–—]\s*/, ''));
    if (!text) continue;
    if (startsNewSpeaker || pieces.length === 0) {
      pieces.push({ text, newSpeaker: startsNewSpeaker });
    } else {
      pieces[pieces.length - 1].text += ` ${text}`;
    }
  }
  return pieces;
}

/** Splits a long paragraph into sentences so each can become a candidate line. */
export function splitSentences(text) {
  return text
    .split(/(?<=[.!?…]["'”’]?)\s+(?=["'“‘¿¡]?[\p{Lu}\d])/u)
    .map((s) => s.trim())
    .filter(Boolean);
}

/**
 * Joins cue pieces into whole utterances: a piece continues the previous one
 * unless the previous one ended a sentence, the piece starts with a speaker
 * dash, there was a pause (1.5 s; 8 s is a scene change), or the utterance is
 * already long.
 */
function mergePieces(pieces) {
  const lines = [];
  let scene = 0;
  let open = null;
  let lastEndMs = null;

  const flush = () => {
    if (open) lines.push(['', open.text, open.scene]);
    open = null;
  };

  for (const piece of pieces) {
    const gapMs =
      piece.startMs !== undefined && lastEndMs !== null ? piece.startMs - lastEndMs : 0;
    if (gapMs >= SCENE_GAP_MS) {
      flush();
      if (lines.length > 0) scene++;
    } else if (gapMs >= UTTERANCE_GAP_MS) {
      flush();
    }
    if (piece.endMs !== undefined) lastEndMs = piece.endMs;

    const continues =
      open !== null &&
      !piece.newSpeaker &&
      !SENTENCE_END.test(open.text) &&
      open.text.length < MAX_UTTERANCE_CHARS;

    if (continues) {
      open.text = `${open.text} ${piece.text}`.replace(/\.\.\.\s+\.\.\./g, '...');
    } else {
      flush();
      open = { text: piece.text, scene };
    }
    if (SENTENCE_END.test(open.text) || open.text.length >= MAX_UTTERANCE_CHARS) flush();
  }
  flush();
  return lines;
}

/** Parses SRT or WebVTT cues (timestamps give scene breaks). */
export function parseTimedSubtitles(raw) {
  const pieces = [];
  const blocks = raw.replace(/^\uFEFF/, '').split(/\r?\n\s*\r?\n/);
  for (const block of blocks) {
    const rows = block.split(/\r?\n/);
    const tsIdx = rows.findIndex((row) => TIMESTAMP.test(row));
    if (tsIdx === -1) continue;
    const m = rows[tsIdx].match(TIMESTAMP);
    const startMs = toMs(m[1], m[2], m[3], m[4]);
    const endMs = toMs(m[5], m[6], m[7], m[8]);
    const cuePieces = splitCueText(rows.slice(tsIdx + 1));
    cuePieces.forEach((piece, idx) => {
      pieces.push({
        ...piece,
        // Only the first piece of a cue can open a new scene.
        startMs: idx === 0 ? startMs : undefined,
        endMs,
      });
    });
  }
  return mergePieces(pieces);
}

/**
 * Parses plain-text subtitles (one caption or paragraph per line, no timestamps,
 * no speaker names). Long paragraphs are split into sentences. Lines starting
 * with `#` are comments; `---` / `***` / `===` lines mark a scene break.
 */
export function parsePlainSubtitles(raw) {
  const pieces = [];
  let sceneBreakPending = false;
  const out = [];

  const flushScene = () => {
    const merged = mergePieces(pieces.splice(0));
    const sceneBase = out.length > 0 ? out[out.length - 1][2] + 1 : 0;
    for (const [speaker, text, scene] of merged) out.push([speaker, text, scene + sceneBase]);
  };

  for (const rawLine of raw.replace(/^\uFEFF/, '').split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    if (/^(?:-{3,}|\*{3,}|={3,})$/.test(line)) {
      sceneBreakPending = true;
      continue;
    }
    if (sceneBreakPending) {
      flushScene();
      sceneBreakPending = false;
    }
    const cue = splitCueText([line]);
    for (const piece of cue) {
      if (piece.text.length > MAX_UTTERANCE_CHARS) {
        splitSentences(piece.text).forEach((sentence, idx) =>
          pieces.push({ text: sentence, newSpeaker: idx === 0 ? piece.newSpeaker : true }),
        );
      } else {
        pieces.push(piece);
      }
    }
  }
  flushScene();
  return out;
}

/**
 * True when a .txt file looks like subtitles rather than a `Name: line`
 * transcript: fewer than 20% of its dialogue lines carry a speaker label.
 */
export function looksLikePlainSubtitles(raw, speakerLineCount) {
  const contentLines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#') && !/^[([].*[)\]]$/.test(l));
  if (contentLines.length === 0) return false;
  return speakerLineCount / contentLines.length < 0.2;
}
