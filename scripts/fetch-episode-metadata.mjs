/**
 * Builds src/data/episodes.json (all 250 Modern Family episodes) from the
 * English Wikipedia season pages' {{Episode list}} templates.
 *
 * Usage:
 *   node scripts/fetch-episode-metadata.mjs            # fetch live from Wikipedia
 *   node scripts/fetch-episode-metadata.mjs <dir>      # parse local s1.wiki … s11.wiki files
 *
 * Episode facts (titles, credits, air dates, U.S. viewers) come from Wikipedia
 * (CC BY-SA 4.0). Plot summaries are intentionally NOT stored.
 */
import fs from 'node:fs';
import path from 'node:path';

const SEASON_COUNT = 11;
const projectRoot = path.resolve(import.meta.dirname, '..');
const localDir = process.argv[2];

async function loadSeasonWikitext(season) {
  if (localDir) {
    return fs.readFileSync(path.join(localDir, `s${season}.wiki`), 'utf8');
  }
  const url = `https://en.wikipedia.org/w/index.php?title=Modern_Family_season_${season}&action=raw`;
  const res = await fetch(url, {
    headers: { 'User-Agent': 'guess-osophy-dataset-builder/1.0' },
  });
  if (!res.ok) throw new Error(`Failed to fetch season ${season} (${res.status})`);
  return res.text();
}

/** Strips refs, templates we don't need and wiki links to plain text. */
function cleanWikiText(raw) {
  return String(raw || '')
    .replace(/<ref[^>]*\/>/g, '')
    .replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<br\s*\/?>/gi, ' & ')
    .replace(/\{\{(?:nowrap|small)\|([^{}]*)\}\}/gi, '$1')
    .replace(/\{\{[^{}]*\}\}/g, '')
    .replace(/\[\[(?:[^|\]]*\|)?([^\]]*)\]\]/g, '$1')
    .replace(/'''?/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Splits a template body into top-level `|key=value` params (ignores nested pipes). */
function parseTemplateParams(body) {
  const params = {};
  let depth = 0;
  let current = '';
  const parts = [];
  for (let i = 0; i < body.length; i++) {
    const two = body.slice(i, i + 2);
    if (two === '{{' || two === '[[') {
      depth++;
      current += two;
      i++;
      continue;
    }
    if (two === '}}' || two === ']]') {
      depth--;
      current += two;
      i++;
      continue;
    }
    if (body[i] === '|' && depth === 0) {
      parts.push(current);
      current = '';
      continue;
    }
    current += body[i];
  }
  parts.push(current);
  for (const part of parts) {
    const eq = part.indexOf('=');
    if (eq === -1) continue;
    params[part.slice(0, eq).trim()] = part.slice(eq + 1).trim();
  }
  return params;
}

/** Extracts every balanced {{Episode list/sublist …}} template body. */
function extractEpisodeTemplates(wikitext) {
  const bodies = [];
  const marker = /\{\{Episode list(?:\/sublist)?\s*\|/g;
  let match;
  while ((match = marker.exec(wikitext))) {
    let depth = 0;
    let i = match.index;
    for (; i < wikitext.length; i++) {
      const two = wikitext.slice(i, i + 2);
      if (two === '{{') {
        depth++;
        i++;
      } else if (two === '}}') {
        depth--;
        i++;
        if (depth === 0) break;
      }
    }
    bodies.push(wikitext.slice(match.index + match[0].length, i - 1));
    marker.lastIndex = i;
  }
  return bodies;
}

function parseAirDate(raw) {
  const m = String(raw || '').match(/Start date\|(\d{4})\|(\d{1,2})\|(\d{1,2})/i);
  if (!m) return '';
  return `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}`;
}

function splitCredits(raw) {
  // {{StoryTeleplay|s=…|t=…}} / {{WritingCredits|t=…|s=…}} → "… & …"
  const expanded = String(raw || '').replace(
    /\{\{\s*(?:StoryTeleplay|WritingCredits)\s*\|([\s\S]*?)\}\}(?![^{]*\}\})/gi,
    (_, inner) => {
      const params = parseTemplateParams(`|${inner}`);
      delete params.order;
      return Object.values(params).filter(Boolean).join(' & ');
    },
  );
  return cleanWikiText(expanded)
    .replace(/Teleplay by:?|Story by:?/gi, ' & ')
    .split(/\s*(?:&|,|\band\b)\s*/)
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((name, idx, arr) => arr.indexOf(name) === idx);
}

const episodes = [];
for (let season = 1; season <= SEASON_COUNT; season++) {
  const wikitext = await loadSeasonWikitext(season);
  const templates = extractEpisodeTemplates(wikitext);
  for (const body of templates) {
    const p = parseTemplateParams(body);
    const numParts = Number(p.NumParts) || 1;
    for (let part = 1; part <= numParts; part++) {
      // Two-part episodes use `_1` / `_2` suffixed params, falling back to shared ones.
      const get = (key) => (numParts > 1 ? (p[`${key}_${part}`] ?? p[key]) : p[key]);
      const episode = Number(get('EpisodeNumber2'));
      if (!Number.isFinite(episode) || episode <= 0) continue;
      const viewers = Number.parseFloat(cleanWikiText(get('Viewers')));
      const baseTitle = cleanWikiText(get('Title')).replace(/^"|"$/g, '');
      episodes.push({
        season,
        episode,
        overall: Number(get('EpisodeNumber')) || null,
        title: numParts > 1 ? `${baseTitle} (Part ${part})` : baseTitle,
        director: splitCredits(get('DirectedBy')).join(', '),
        writers: splitCredits(get('WrittenBy')),
        airDate: parseAirDate(get('OriginalAirDate')),
        usViewers: Number.isFinite(viewers) ? viewers : null,
        prodCode: cleanWikiText(get('ProdCode')),
      });
    }
  }
}

episodes.sort((a, b) => a.season - b.season || a.episode - b.episode);

const outPath = path.join(projectRoot, 'src', 'data', 'episode-catalog.json');
fs.mkdirSync(path.dirname(outPath), { recursive: true });
fs.writeFileSync(outPath, JSON.stringify(episodes, null, 2) + '\n');

const perSeason = Array.from({ length: SEASON_COUNT }, (_, i) =>
  episodes.filter((e) => e.season === i + 1).length,
);
console.log(`Wrote ${episodes.length} episodes → ${path.relative(projectRoot, outPath)}`);
console.log(`Per season: ${perSeason.join(', ')}`);
