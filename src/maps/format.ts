export function shortDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

/** Ids used by stars, chips and focus restoration. */
export const reflectionNodeId = (reflectionId: string) => `ref:${reflectionId}`;
export const connectionNodeId = (connectionId: string) => `conn:${connectionId}`;
export const episodeNodeId = (episodeId: string) => `ep:${episodeId}`;

/** Deterministic pseudo-random numbers for decorative background dust. */
export function dust(count: number, seed = 7) {
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  return Array.from({ length: count }, () => ({ x: rand() * 100, y: rand() * 100, r: 0.6 + rand() * 1.1, o: 0.25 + rand() * 0.5 }));
}

/** Selector for an element with this data-focus-id (ids never contain quotes, but escape anyway). */
export const focusSelector = (id: string) => `[data-focus-id="${id.replace(/["\\]/g, '\\$&')}"]`;
