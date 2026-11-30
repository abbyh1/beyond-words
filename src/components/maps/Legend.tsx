import { enabledCategories } from '../../maps/categories';

export default function Legend() {
  return (
    <ul className="bw-legend" aria-label="What the colours mean">
      {enabledCategories().map((c) => (
        <li key={c.id} className="bw-legend__item">
          <span className="bw-legend__dot" data-cat={c.id} aria-hidden="true" />
          <strong>{c.legendLabel}</strong>
          <span className="bw-legend__note"> — {c.legendNote}</span>
        </li>
      ))}
    </ul>
  );
}
