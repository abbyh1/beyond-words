import { SUPPORT_MESSAGE } from '../../config/support';

/** Calm, non-AI message shown when what someone wrote suggests they may be in crisis. */
export default function SupportMessage() {
  return (
    <div className="bw-support" role="status">
      <p className="bw-support__title bw-quicksand">{SUPPORT_MESSAGE.title}</p>
      <p className="bw-support__body">{SUPPORT_MESSAGE.body}</p>
      <ul className="bw-support__list">
        {SUPPORT_MESSAGE.resources.map((r) => (
          <li key={r.name}>
            {r.href ? <a href={r.href}>{r.name}</a> : <strong>{r.name}</strong>}
            <span> — {r.detail}</span>
          </li>
        ))}
      </ul>
      <p className="bw-panel__note">{SUPPORT_MESSAGE.footnote}</p>
    </div>
  );
}
