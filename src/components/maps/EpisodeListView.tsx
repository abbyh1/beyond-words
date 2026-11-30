import { useId, useState, type ReactNode } from 'react';
import { metaphorHue, RECORDED_META, TOPIC_LABEL } from '../../maps/categories';
import { shortDate } from '../../maps/format';
import { RECORDED_KEYS, type Episode, type Helpful } from '../../maps/model';

const HELPFUL_LABEL: Record<Helpful, string> = { helped: 'helped', a_little: 'a little', not_really: 'not really' };

interface EpisodeListViewProps {
  episodes: Episode[];
  aiEnabled: boolean;
  onOpenInConstellation: (episodeId: string) => void;
  onReflectWithAi: (episodeId: string) => void;
}

function Section({ title, dot, defaultOpen, children }: { title: ReactNode; dot: string; defaultOpen: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const id = useId();
  return (
    <div className="bw-list-section">
      <h4 className="bw-list-section__h">
        <button type="button" className="bw-disclosure" aria-expanded={open} aria-controls={id} onClick={() => setOpen((v) => !v)}>
          <span className="bw-disclosure__chev" aria-hidden="true">›</span>
          {dot === 'ai' ? <span className="bw-list-spark" aria-hidden="true">✦</span> : <span className="bw-dot" data-cat={dot} aria-hidden="true" />}
          {title}
        </button>
      </h4>
      <div id={id} hidden={!open} className="bw-list-section__body">{children}</div>
    </div>
  );
}

/** Screen 7: the same episodes, recorded experiences, strategies and reflections as a scannable list. */
export default function EpisodeListView({ episodes, aiEnabled, onOpenInConstellation, onReflectWithAi }: EpisodeListViewProps) {
  if (!episodes.length) {
    return <div className="bw-empty-state">Your saved journeys will appear here once you complete one.</div>;
  }

  return (
    <ul className="bw-episode-list">
      {episodes.map((e, index) => {
        const preview = [e.recorded.situation.response, e.recorded.feelings.response].filter(Boolean).join(' ');
        return (
          <li key={e.id} className="bw-episode-card">
            <div className="bw-episode-card__head">
              <span className="bw-episode-card__orb" style={{ '--hue': metaphorHue(e.metaphor) }} aria-hidden="true" />
              <div>
                <h3 className="bw-episode-card__title bw-quicksand">
                  {e.metaphor} <span className="bw-episode-card__date">· {shortDate(e.createdAt)}</span>
                </h3>
                <p className="bw-episode-card__sub">{e.title}</p>
              </div>
            </div>
            {preview && <p className="bw-episode-card__preview">{preview}</p>}

            <Section title="Recorded experiences" dot="recorded" defaultOpen={index === 0}>
              <dl className="bw-recorded-grid">
                {RECORDED_KEYS.map((k) => {
                  const r = e.recorded[k];
                  return (
                    <div key={k}>
                      <dt>{RECORDED_META[k].label}</dt>
                      <dd>
                        {r.response || <span className="bw-muted">Nothing here yet</span>}
                        {r.additions.map((a, i) => <span key={i} className="bw-recorded-grid__add"> {a.text}</span>)}
                      </dd>
                    </div>
                  );
                })}
              </dl>
            </Section>

            <Section title={`What might help · ${e.strategies.length}`} dot="strategy" defaultOpen={index === 0}>
              {e.strategies.length ? (
                <ul className="bw-list-bullets">
                  {e.strategies.map((s) => (
                    <li key={s.id}>
                      {s.text}
                      {(s.source === 'ai' || s.helpful) && (
                        <span className="bw-muted">
                          {s.source === 'ai' && <> <span aria-hidden="true">✦</span> from AI exploration</>}
                          {s.helpful && ` · ${HELPFUL_LABEL[s.helpful]}`}
                        </span>
                      )}
                    </li>
                  ))}
                </ul>
              ) : <p className="bw-muted">Nothing here yet.</p>}
            </Section>

            {e.savedReflections.length > 0 && (
              <Section title={`Saved reflections · ${e.savedReflections.length}`} dot="ai" defaultOpen={false}>
                <ul className="bw-list-reflections">
                  {e.savedReflections.map((r) => (
                    <li key={r.id}>
                      <p className="bw-list-reflections__topic">{TOPIC_LABEL[r.topic].saved} · {shortDate(r.savedAt)}</p>
                      {r.entries.map((entry, i) => (
                        <div key={i} className="bw-list-reflections__entry">
                          <p className="bw-thread__q"><span aria-hidden="true">✦</span> {entry.question}</p>
                          <p>{entry.answer}</p>
                        </div>
                      ))}
                    </li>
                  ))}
                </ul>
              </Section>
            )}

            <div className="bw-row">
              <button type="button" className="bw-btn" onClick={() => onOpenInConstellation(e.id)}>Open in constellation</button>
              {aiEnabled && (
                <button type="button" className="bw-btn bw-btn--ai" onClick={() => onReflectWithAi(e.id)}>
                  <span aria-hidden="true">✦</span> Reflect with AI <span className="bw-field__label-optional">(optional)</span>
                </button>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );
}
