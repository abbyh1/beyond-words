import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { CATEGORIES, CLUSTER_NODES, metaphorHue, nodeAriaLabel, TOPIC_LABEL } from '../../maps/categories';
import { bowedMidpoint, layoutCluster, layoutOverview, type Circle, type Size } from '../../maps/layout';
import { connectionNodeId, dust, episodeNodeId, reflectionNodeId, shortDate } from '../../maps/format';
import type { Episode, EpisodeConnection } from '../../maps/model';

interface ConstellationCanvasProps {
  episodes: Episode[];
  expanded: Episode | null;
  /** Node id that is selected (e.g. 'situation', 'ref:r1', 'conn:c1', 'ep:j1'). */
  selectedId: string | null;
  /** Episode ids highlighted in the overview (e.g. the two ends of a connection). */
  highlightedEpisodes?: string[];
  connections: EpisodeConnection[];
  onOpenEpisode: (episodeId: string) => void;
  onSelectNode: (nodeId: string, trigger: HTMLElement) => void;
  onOpenConnection: (connectionId: string, trigger: HTMLElement) => void;
  onCollapse: () => void;
}

const FALLBACK: Size = { width: 640, height: 400 };
const DUST = dust(46);

function useSize() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<Size>(FALLBACK);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = () => {
      const { width, height } = el.getBoundingClientRect();
      if (width > 0 && height > 0) setSize({ width: Math.round(width), height: Math.round(height) });
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/** Endpoints of a line between two circles, trimmed to their edges. */
function edgeLine(a: Circle, b: Circle) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = Math.hypot(dx, dy) || 1;
  return { x1: a.x + (dx / len) * a.r, y1: a.y + (dy / len) * a.r, x2: b.x - (dx / len) * b.r, y2: b.y - (dy / len) * b.r };
}

/**
 * Font size for a star label: proportional to the star, but small enough that the longest
 * word fits on one line (so "sensations" never breaks mid-word on a phone).
 */
const labelSize = (r: number, base: number, label = '') => {
  const longest = Math.max(1, ...label.split(/\s+/).map((w) => w.length));
  const fitWord = (2 * r - 8) / (longest * 0.58);
  return `${Math.max(8.5, Math.min(16, r * base, fitWord))}px`;
};

const pos = (c: Circle) => ({ left: c.x - c.r, top: c.y - c.r, width: c.r * 2, height: c.r * 2 });

export default function ConstellationCanvas(props: ConstellationCanvasProps) {
  const { episodes, expanded, selectedId, highlightedEpisodes = [], connections, onOpenEpisode, onSelectNode, onOpenConnection, onCollapse } = props;
  const [ref, size] = useSize();
  const [entering, setEntering] = useState(true);

  // Replay the staggered entrance each time the view changes.
  useEffect(() => {
    setEntering(true);
    const t = setTimeout(() => setEntering(false), 900);
    return () => clearTimeout(t);
  }, [expanded?.id]);

  const overview = useMemo(() => layoutOverview(size, episodes.map((e) => e.id)), [size, episodes]);

  const starredReflections = useMemo(
    () => (expanded ? expanded.savedReflections.filter((r) => r.showAsStar) : []),
    [expanded],
  );
  const cluster = useMemo(
    () => layoutCluster(
      size,
      CLUSTER_NODES,
      starredReflections.map((r) => ({ id: r.id, parentId: `ai-${r.topic}` })),
    ),
    [size, starredReflections],
  );

  return (
    <div className="bw-sky" ref={ref} data-mode={expanded ? 'expanded' : 'overview'} data-entering={entering}>
      <svg className="bw-sky__svg" width={size.width} height={size.height} aria-hidden="true" focusable="false">
        {DUST.map((d, i) => (
          <circle key={i} cx={`${d.x}%`} cy={`${d.y}%`} r={d.r} fill="white" opacity={d.o} />
        ))}
        {!expanded && overview.stars.map((s) => (
          <line key={s.id} className="bw-sky__line" {...edgeLine(overview.center, s)} />
        ))}
        {!expanded && connections.map((c) => {
          const a = overview.stars.find((s) => s.id === c.episodeIds[0]);
          const b = overview.stars.find((s) => s.id === c.episodeIds[1]);
          if (!a || !b) return null;
          const m = bowedMidpoint(a, b, overview.center);
          return (
            <path
              key={c.id}
              className="bw-sky__line bw-sky__line--ai"
              d={`M ${a.x} ${a.y} Q ${2 * m.x - (a.x + b.x) / 2} ${2 * m.y - (a.y + b.y) / 2} ${b.x} ${b.y}`}
              fill="none"
            />
          );
        })}
        {expanded && cluster.nodes.map((n) => {
          const def = CLUSTER_NODES.find((x) => x.id === n.id)!;
          const dotted = CATEGORIES[def.category].line === 'dotted';
          return <line key={n.id} className={`bw-sky__line${dotted ? ' bw-sky__line--ai' : ''}`} {...edgeLine(cluster.center, n)} />;
        })}
        {expanded && cluster.reflections.map((r) => {
          const parent = cluster.nodes.find((n) => n.id === r.parentId);
          return parent ? <line key={r.id} className="bw-sky__line bw-sky__line--ai" {...edgeLine(parent, r)} /> : null;
        })}
      </svg>

      {!expanded && (
        <>
          <div className="bw-star bw-star--hub bw-quicksand" style={{ ...pos(overview.center), fontSize: labelSize(overview.center.r, 0.3) }} aria-hidden="true">
            My maps
          </div>
          {overview.stars.map((s, i) => {
            const episode = episodes[i];
            const id = episodeNodeId(episode.id);
            const date = shortDate(episode.createdAt);
            return (
              <button
                key={s.id}
                type="button"
                className="bw-star bw-star--episode bw-quicksand"
                data-focus-id={id}
                data-highlight={highlightedEpisodes.includes(episode.id)}
                style={{ ...pos(s), '--i': i, '--hue': metaphorHue(episode.metaphor), fontSize: labelSize(s.r, 0.34, episode.metaphor) }}
                aria-label={`${episode.metaphor}, ${date} — open episode`}
                onClick={() => onOpenEpisode(episode.id)}
              >
                <span className="bw-star__label">{episode.metaphor}</span>
                <span className="bw-star__sub">{date}</span>
              </button>
            );
          })}
          {connections.map((c) => {
            const a = overview.stars.find((s) => s.id === c.episodeIds[0]);
            const b = overview.stars.find((s) => s.id === c.episodeIds[1]);
            if (!a || !b) return null;
            const m = bowedMidpoint(a, b, overview.center);
            const r = 13;
            const id = connectionNodeId(c.id);
            const names = c.episodeIds.map((eid) => episodes.find((e) => e.id === eid)?.metaphor ?? 'episode');
            return (
              <button
                key={c.id}
                type="button"
                className="bw-star bw-star--spark"
                data-focus-id={id}
                aria-pressed={selectedId === id}
                style={{ left: m.x - r, top: m.y - r, width: r * 2, height: r * 2 }}
                aria-label={`Possible connection between ${names[0]} and ${names[1]} — suggested, optional`}
                onClick={(e) => onOpenConnection(c.id, e.currentTarget)}
              >
                <span aria-hidden="true">✦</span>
              </button>
            );
          })}
          <p className="bw-sky__hint">Select any star to open that episode</p>
        </>
      )}

      {expanded && (
        <>
          <button type="button" className="bw-sky__back bw-quicksand" onClick={onCollapse} aria-label="Back to all my maps">
            <span aria-hidden="true">◂</span> My maps
          </button>
          <div
            className="bw-star bw-star--metaphor bw-quicksand"
            style={{ ...pos(cluster.center), fontSize: labelSize(cluster.center.r, 0.36, expanded.metaphor) }}
            aria-hidden="true"
          >
            <span className="bw-star__label">{expanded.metaphor}</span>
            <span className="bw-star__sub">Pain episode</span>
          </div>
          {cluster.nodes.map((n, i) => {
            const def = CLUSTER_NODES.find((x) => x.id === n.id)!;
            const selected = selectedId === n.id;
            return (
              <button
                key={n.id}
                type="button"
                className="bw-star bw-quicksand"
                data-cat={def.category}
                data-focus-id={n.id}
                aria-pressed={selected}
                aria-label={nodeAriaLabel(def)}
                style={{ ...pos(n), '--i': i + 1, fontSize: labelSize(n.r, 0.32, def.label) }}
                onClick={(e) => onSelectNode(n.id, e.currentTarget)}
              >
                {CATEGORIES[def.category].sparkle && <span className="bw-star__spark" aria-hidden="true">✦</span>}
                <span className="bw-star__label">{def.label}</span>
              </button>
            );
          })}
          {cluster.reflections.map((r, i) => {
            const reflection = starredReflections.find((x) => x.id === r.id)!;
            const id = reflectionNodeId(r.id);
            return (
              <button
                key={r.id}
                type="button"
                className="bw-star bw-star--spark"
                data-focus-id={id}
                aria-pressed={selectedId === id}
                aria-label={`Saved reflection: ${TOPIC_LABEL[reflection.topic].saved}`}
                style={{ ...pos(r), '--i': CLUSTER_NODES.length + i + 1 }}
                onClick={(e) => onSelectNode(id, e.currentTarget)}
              >
                <span aria-hidden="true">✦</span>
              </button>
            );
          })}
        </>
      )}
    </div>
  );
}
