import { describe, expect, it } from 'vitest';
import { CLUSTER_NODES } from '../src/maps/categories';
import { hasOverlap, insideBounds, layoutCluster, layoutOverview, type Size } from '../src/maps/layout';

/** Canvas sizes the page produces at 360 / 768 / 1280px viewports, with and without the side panel. */
const SIZES: Record<string, Size[]> = {
  360: [{ width: 328, height: 328 }],
  768: [{ width: 704, height: 440 }],
  1280: [{ width: 916, height: 572 }, { width: 520, height: 520 }],
};

describe.each(Object.entries(SIZES))('at %spx', (_vp, sizes) => {
  it.each(sizes)('overview never overlaps for 1–20 episodes (%o)', (size) => {
    for (let n = 1; n <= 20; n += 1) {
      const ids = Array.from({ length: n }, (_, i) => `e${i}`);
      const { center, stars } = layoutOverview(size, ids);
      const all = [center, ...stars];
      expect(hasOverlap(all, 2), `${n} episodes`).toBe(false);
      all.forEach((c) => expect(insideBounds(c, size), `${c.id} with ${n}`).toBe(true));
      if (n <= 12) stars.forEach((s) => expect(s.r).toBeGreaterThanOrEqual(20));
    }
  });

  it.each(sizes)('expanded cluster never overlaps with 0–6 reflection stars (%o)', (size) => {
    const parents = ['ai-feelings', 'ai-help', 'ai-support'];
    for (let k = 0; k <= 6; k += 1) {
      const refs = Array.from({ length: k }, (_, i) => ({ id: `r${i}`, parentId: parents[i % 3] }));
      const { center, nodes, reflections } = layoutCluster(size, CLUSTER_NODES, refs);
      const all = [center, ...nodes, ...reflections];
      expect(reflections).toHaveLength(k);
      expect(hasOverlap(all, 2), `${k} reflections`).toBe(false);
      all.forEach((c) => expect(insideBounds(c, size), c.id).toBe(true));
      nodes.forEach((n) => expect(n.r).toBeGreaterThanOrEqual(26));
    }
  });
});

describe('layoutCluster', () => {
  it('puts People at the top and recorded nodes on the upper arc', () => {
    const size = { width: 600, height: 600 };
    const { center, nodes } = layoutCluster(size, CLUSTER_NODES);
    const people = nodes.find((n) => n.id === 'people')!;
    expect(Math.abs(people.x - center.x)).toBeLessThan(1);
    expect(people.y).toBeLessThan(center.y);
    nodes.filter((n) => ['situation', 'people', 'feelings'].includes(n.id)).forEach((n) => expect(n.y).toBeLessThan(center.y));
    nodes.filter((n) => n.id.startsWith('ai-') || n.id === 'strategies').forEach((n) => expect(n.y).toBeGreaterThan(center.y));
  });

  it('accepts an extra category without changes', () => {
    const size = { width: 328, height: 328 };
    const nodes = [...CLUSTER_NODES, { id: 'heart', category: 'signals' }];
    const { center, nodes: placed } = layoutCluster(size, nodes);
    expect(placed).toHaveLength(10);
    expect(hasOverlap([center, ...placed], 2)).toBe(false);
  });
});
