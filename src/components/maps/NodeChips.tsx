import { CHIP_ORDER, CLUSTER_NODES, nodeAriaLabel, TOPIC_LABEL } from '../../maps/categories';
import { reflectionNodeId } from '../../maps/format';
import type { Episode } from '../../maps/model';

interface NodeChipsProps {
  episode: Episode;
  selectedId: string | null;
  onSelect: (nodeId: string, trigger: HTMLElement) => void;
}

/** A non-spatial list of every node on the canvas, for keyboard and screen-reader users. */
export default function NodeChips({ episode, selectedId, onSelect }: NodeChipsProps) {
  const nodes = CHIP_ORDER.map((id) => CLUSTER_NODES.find((n) => n.id === id)!);
  const reflections = episode.savedReflections.filter((r) => r.showAsStar);

  return (
    <nav className="bw-node-chips" aria-label={`Parts of the ${episode.metaphor} episode`}>
      <ul>
        {nodes.map((n) => (
          <li key={n.id}>
            <button
              type="button"
              className="bw-node-chip"
              data-cat={n.category}
              aria-pressed={selectedId === n.id}
              aria-label={nodeAriaLabel(n)}
              onClick={(e) => onSelect(n.id, e.currentTarget)}
            >
              <span className="bw-legend__dot" data-cat={n.category} aria-hidden="true" />
              {n.category === 'ai' ? TOPIC_LABEL[n.topic].node : n.label}
            </button>
          </li>
        ))}
        {reflections.map((r) => {
          const id = reflectionNodeId(r.id);
          return (
            <li key={r.id}>
              <button
                type="button"
                className="bw-node-chip"
                data-cat="ai"
                aria-pressed={selectedId === id}
                onClick={(e) => onSelect(id, e.currentTarget)}
              >
                <span aria-hidden="true">✦</span> Saved reflection · {TOPIC_LABEL[r.topic].node.replace('Explore ', '')}
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
