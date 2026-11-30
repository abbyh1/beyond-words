import { RECORDED_KEYS, type Episode, type EpisodeConnection, type RecordedKey } from './model';
import { normalise } from './store';

/**
 * Screen 6 (behind the `connections` flag): find a possible shared theme between two episodes,
 * using only the person's own words. It runs locally with a small keyword list, never the model,
 * and offers each pair at most once. It is a prompt for the person, not a finding.
 */
interface Theme { id: string; phrase: string; patterns: RegExp[] }

export const THEMES: Theme[] = [
  { id: 'restricted', phrase: 'restricted', patterns: [/\brestrict\w*/i, /\btrapped\b/i, /\bstuck\b/i, /\bconfined\b/i, /\bunable to move\b/i, /\bcan'?t move\b/i, /\bcouldn'?t (?:move|leave)\b/i, /\bno way to (?:shift|move|leave)\b/i] },
  { id: 'worn', phrase: 'worn down', patterns: [/\bworn (?:down|out)\b/i, /\bexhaust\w*/i, /\bdrained\b/i, /\bweighed down\b/i] },
  { id: 'edge', phrase: 'on edge', patterns: [/\bon edge\b/i, /\btense\b/i, /\bwound up\b/i] },
  { id: 'unseen', phrase: 'unseen', patterns: [/\binvisible\b/i, /\bunseen\b/i, /\bnobody (?:noticed|saw)\b/i, /\bdidn'?t (?:want to )?draw attention\b/i] },
  { id: 'alone', phrase: 'alone with it', patterns: [/\balone\b/i, /\bisolated\b/i, /\bon my own\b/i] },
  { id: 'permission', phrase: 'not allowed to pause', patterns: [/\bpermission\b/i, /\bnot allowed\b/i, /\bcouldn'?t (?:stop|pause|rest)\b/i] },
];

function textOf(e: Episode, key: RecordedKey) {
  const r = e.recorded[key];
  return [r.response, ...r.additions.map((a) => a.text)].filter(Boolean).join(' ');
}

/** The sentence around a match, shortened with ellipses. */
export function quoteAround(text: string, index: number, max = 90): string {
  const start = Math.max(text.lastIndexOf('.', index - 1) + 1, 0);
  const endDot = text.indexOf('.', index);
  const end = endDot === -1 ? text.length : endDot + 1;
  let q = text.slice(start, end).trim();
  if (q.length > max) {
    const local = index - start;
    const from = Math.max(0, local - Math.floor(max / 2));
    q = `${from > 0 ? '…' : ''}${q.slice(from, from + max).trim()}…`;
  } else if (start > 0) {
    q = `…${q.charAt(0).toLowerCase()}${q.slice(1)}`;
  }
  return q;
}

function findEvidence(e: Episode, theme: Theme) {
  for (const key of RECORDED_KEYS) {
    const text = textOf(e, key);
    for (const p of theme.patterns) {
      const m = p.exec(text);
      if (m) return { episodeId: e.id, key, quote: quoteAround(text, m.index) };
    }
  }
  return null;
}

const pairKey = (a: string, b: string) => [a, b].sort().join('|');

/**
 * New suggestions for pairs that have never been suggested (in any status).
 * At most `limit` at a time, so the overview stays calm.
 */
export function detectConnections(episodes: Episode[], existing: EpisodeConnection[], limit = 1): EpisodeConnection[] {
  const seen = new Set(existing.map((c) => pairKey(...c.episodeIds)));
  const open = existing.filter((c) => c.status === 'suggested').length;
  const out: EpisodeConnection[] = [];
  for (let i = 0; i < episodes.length && open + out.length < limit; i += 1) {
    for (let j = i + 1; j < episodes.length && open + out.length < limit; j += 1) {
      const a = episodes[i];
      const b = episodes[j];
      if (seen.has(pairKey(a.id, b.id))) continue;
      for (const theme of THEMES) {
        const ea = findEvidence(a, theme);
        const eb = ea && findEvidence(b, theme);
        if (ea && eb && normalise(ea.quote) !== normalise(eb.quote)) {
          out.push({ id: `c_${theme.id}_${pairKey(a.id, b.id)}`, episodeIds: [a.id, b.id], theme: theme.phrase, evidence: [ea, eb], status: 'suggested' });
          seen.add(pairKey(a.id, b.id));
          break;
        }
      }
    }
  }
  return out;
}
