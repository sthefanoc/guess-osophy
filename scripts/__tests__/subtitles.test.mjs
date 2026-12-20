import { describe, expect, it } from 'vitest';
import {
  cleanSubtitleText,
  looksLikePlainSubtitles,
  parsePlainSubtitles,
  parseTimedSubtitles,
  splitSentences,
} from '../lib/subtitles.mjs';

const srt = `1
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

4
00:00:06,100 --> 00:00:07,000
♪ Summer, summer, summertime ♪

5
00:00:20,000 --> 00:00:22,000
PHIL: So you two have been planning
this little announcement for weeks?
`;

describe('subtitle parsing', () => {
  it('merges split cues, splits speaker dashes and drops sound/music cues', () => {
    expect(parseTimedSubtitles(srt)).toEqual([
      ['', 'Okay, everybody, summer officially starts the moment this sprinkler turns on.', 0],
      ['', 'Can I go inside now?', 0],
      ['', 'Nobody goes inside.', 0],
      ['', 'So you two have been planning this little announcement for weeks?', 1],
    ]);
  });

  it('reads WebVTT timestamps without hours', () => {
    const vtt = 'WEBVTT\n\n00:01.000 --> 00:02.000\nHello there,\n\n00:02.100 --> 00:03.000\nneighbor.\n';
    expect(parseTimedSubtitles(vtt)).toEqual([['', 'Hello there, neighbor.', 0]]);
  });

  it('parses plain subtitle text with comments, scene breaks and long paragraphs', () => {
    const long = Array.from({ length: 12 }, (_, i) => `Sentence number ${i + 1} is here.`).join(' ');
    const lines = parsePlainSubtitles(`# comment\nFirst line,\ncontinued here.\n---\n${long}\n`);
    expect(lines[0]).toEqual(['', 'First line, continued here.', 0]);
    expect(lines.slice(1).every(([, , scene]) => scene === 1)).toBe(true);
    expect(lines).toHaveLength(13);
  });

  it('cleans tags and SDH labels and splits sentences', () => {
    expect(cleanSubtitleText('{\\an8}<b>CLAIRE:</b> Phil, (sighs) stop.')).toBe('Phil, stop.');
    expect(splitSentences('One here. Two there! "Three?" Done.')).toEqual([
      'One here.',
      'Two there!',
      '"Three?"',
      'Done.',
    ]);
  });

  it('tells plain subtitles apart from Name: line transcripts', () => {
    expect(looksLikePlainSubtitles('Hello.\nHi there.\nHow are you?\n', 0)).toBe(true);
    expect(looksLikePlainSubtitles('Phil: Hi.\nClaire: Hello.\n', 2)).toBe(false);
  });

  it('breaks unpunctuated cues on a pause so speakers are not merged', () => {
    const cues = `1
00:00:01,000 --> 00:00:02,000
Wait for it

2
00:00:04,000 --> 00:00:05,000
What are you doing?

3
00:00:05,200 --> 00:00:06,000
I'm still
`;
    expect(parseTimedSubtitles(cues + '\n4\n00:00:06,100 --> 00:00:07,000\ntalking here.\n')).toEqual([
      ['', 'Wait for it', 0],
      ['', 'What are you doing?', 0],
      ['', "I'm still talking here.", 0],
    ]);
  });
});
