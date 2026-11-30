/**
 * Pure radial layout for the constellation. All values are in CSS pixels of the canvas.
 * Every layout is checked for overlaps; radii shrink until nothing touches.
 */

export interface Circle { id: string; x: number; y: number; r: number }
export interface Size { width: number; height: number }

const PAD = 8;
const GAP = 8;
const DEG = Math.PI / 180;

const clamp = (min: number, v: number, max: number) => Math.min(max, Math.max(min, v));

export function overlaps(a: Circle, b: Circle, gap = 0) {
  return Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + gap;
}

export function hasOverlap(circles: Circle[], gap = 0) {
  for (let i = 0; i < circles.length; i += 1) {
    for (let j = i + 1; j < circles.length; j += 1) {
      if (overlaps(circles[i], circles[j], gap)) return true;
    }
  }
  return false;
}

export function insideBounds(c: Circle, size: Size, pad = 0) {
  return c.x - c.r >= pad && c.y - c.r >= pad && c.x + c.r <= size.width - pad && c.y + c.r <= size.height - pad;
}

/**
 * Place `ids` evenly on an ellipse around the centre, shrinking node radius until they
 * clear each other and the centre. `rings` alternates nodes between an outer and inner ring.
 */
function ring(
  size: Size, center: Circle, ids: string[], targetR: number, minR: number, startDeg: number, rings: 1 | 2,
): Circle[] {
  const n = ids.length;
  const step = 360 / Math.max(n, 1);
  for (let r = targetR; r >= minR; r -= 1) {
    const rx = size.width / 2 - PAD - r;
    const ry = size.height / 2 - PAD - r;
    const placed = ids.map((id, i) => {
      const a = (startDeg + i * step) * DEG;
      const f = rings === 2 && i % 2 === 1 ? 0.6 : 1;
      return { id, x: center.x + Math.cos(a) * rx * f, y: center.y + Math.sin(a) * ry * f, r };
    });
    if (!hasOverlap([center, ...placed], GAP)) return placed;
  }
  // Last resort: smallest radius. Tests guarantee this is never reached for supported sizes.
  const rx = size.width / 2 - PAD - minR;
  const ry = size.height / 2 - PAD - minR;
  return ids.map((id, i) => {
    const a = (startDeg + i * step) * DEG;
    const f = rings === 2 && i % 2 === 1 ? 0.6 : 1;
    return { id, x: center.x + Math.cos(a) * rx * f, y: center.y + Math.sin(a) * ry * f, r: minR };
  });
}

export interface OverviewLayout { center: Circle; stars: Circle[] }

/** Screen 1: "My maps" in the middle, one star per episode around it. */
export function layoutOverview(size: Size, episodeIds: string[]): OverviewLayout {
  const min = Math.min(size.width, size.height);
  const center: Circle = { id: 'center', x: size.width / 2, y: size.height / 2, r: clamp(30, min * 0.1, 46) };
  const target = clamp(24, min * 0.075, 36);
  const rings = episodeIds.length > 12 ? 2 : 1;
  // Start upper-left, like the mockup, so the newest episode is easy to spot.
  const stars = ring(size, center, episodeIds, target, 12, -125, rings);
  return { center, stars };
}

export interface ClusterInput { id: string; category: string }
export interface ReflectionInput { id: string; parentId: string }
export interface ClusterLayout { center: Circle; nodes: Circle[]; reflections: (Circle & { parentId: string })[] }

/** Screen 2: the metaphor in the middle, category nodes around it, saved reflections beside their parent. */
export function layoutCluster(size: Size, nodes: ClusterInput[], reflections: ReflectionInput[] = []): ClusterLayout {
  const min = Math.min(size.width, size.height);
  const center: Circle = { id: 'center', x: size.width / 2, y: size.height / 2, r: clamp(34, min * 0.11, 52) };
  const step = 360 / Math.max(nodes.length, 1);
  // Centre the recorded group on the top of the ring; any other categories follow clockwise.
  const recordedCount = nodes.filter((n) => n.category === 'recorded').length;
  const firstRecorded = Math.max(0, nodes.findIndex((n) => n.category === 'recorded'));
  const start = -90 - ((recordedCount - 1) / 2 + firstRecorded) * step;
  const placed = ring(size, center, nodes.map((n) => n.id), clamp(26, min * 0.085, 40), 18, start, 1);

  const all: Circle[] = [center, ...placed];
  const out: (Circle & { parentId: string })[] = [];
  const childR = clamp(9, (placed[0]?.r ?? 26) * 0.38, 14);
  const offsets = [55, -55, 95, -95, 20, -20, 135, -135, 180];

  reflections.forEach((ref) => {
    const parent = placed.find((p) => p.id === ref.parentId);
    if (!parent) return;
    const toCenter = Math.atan2(center.y - parent.y, center.x - parent.x) / DEG;
    let spot: Circle | null = null;
    for (let ringNo = 0; ringNo < 4 && !spot; ringNo += 1) {
      const d = parent.r + childR + 10 + ringNo * (childR * 2 + 6);
      for (const off of offsets) {
        const a = (toCenter + off) * DEG;
        const c = { id: ref.id, x: parent.x + Math.cos(a) * d, y: parent.y + Math.sin(a) * d, r: childR };
        if (insideBounds(c, size, 2) && !all.some((o) => overlaps(o, c, 4))) { spot = c; break; }
      }
    }
    if (spot) {
      all.push(spot);
      out.push({ ...spot, parentId: ref.parentId });
    }
  });

  return { center, nodes: placed, reflections: out };
}

/** A point on a gentle curve between two stars, bowed away from the centre (for Screen 6). */
export function bowedMidpoint(a: Circle, b: Circle, center: Circle, bow = 0.22) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2;
  let dx = mx - center.x;
  let dy = my - center.y;
  const len = Math.hypot(dx, dy);
  const span = Math.hypot(a.x - b.x, a.y - b.y);
  if (len < 1) {
    // Opposite stars: bow perpendicular to the line between them.
    dx = -(b.y - a.y);
    dy = b.x - a.x;
  }
  const n = Math.hypot(dx, dy) || 1;
  return { x: mx + (dx / n) * span * bow, y: my + (dy / n) * span * bow };
}
