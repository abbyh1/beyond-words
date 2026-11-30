import { useEffect, useId, useState } from 'react';
import { RECORDED_META } from '../../maps/categories';
import { askQuestion, type Source } from '../../maps/ai/client';
import { fill, CONNECTION_QUESTION } from '../../maps/ai/questionBank';
import { shortDate } from '../../maps/format';
import { logEvent } from '../../maps/logging';
import type { Episode, EpisodeConnection } from '../../maps/model';
import SidePanel from './SidePanel';
import { QuestionLabel } from './ReflectionPanel';

interface ConnectionPanelProps {
  connection: EpisodeConnection;
  episodes: [Episode, Episode];
  aiEnabled: boolean;
  onConfirm: () => void;
  onInterpretation: (text: string) => void;
  onExplore: () => void;
  onDismiss: () => void;
  onClose: () => void;
}

/** Screen 6: a tentative, dismissable question about a possible shared theme. */
export default function ConnectionPanel(props: ConnectionPanelProps) {
  const { connection, episodes: [a, b], aiEnabled, onConfirm, onInterpretation, onExplore, onDismiss, onClose } = props;
  const fallback = fill(CONNECTION_QUESTION.text, { metaphor: a.metaphor, theme: connection.theme })!;
  const [question, setQuestion] = useState<{ text: string; source: Source }>({ text: fallback, source: 'bank' });
  const [text, setText] = useState(connection.userInterpretation ?? '');
  const [savedNote, setSavedNote] = useState(false);
  const fieldId = useId();

  useEffect(() => {
    logEvent('connection_shown', { episodeId: a.id });
    let live = true;
    if (aiEnabled) {
      void askQuestion({
        mode: 'connection',
        topic: 'feelings',
        metaphor: a.metaphor,
        recordedExcerpts: connection.evidence.filter((e) => e.episodeId === a.id).map((e) => ({ key: e.key, text: e.quote })),
        thread: [],
        dismissedQuestions: [],
        connection: { otherMetaphor: b.metaphor, theme: connection.theme },
      }).then((r) => {
        // The prepared fallback for connections is the fixed question above, not the topic bank.
        if (live && r.kind === 'question' && r.source === 'ai') setQuestion({ text: r.text, source: 'ai' });
      });
    }
    return () => { live = false; };
    // Asked once per connection; the other values come from it.
  }, [connection.id]);

  const metaphorOf = (id: string) => (id === a.id ? a.metaphor : b.metaphor);

  return (
    <SidePanel
      panelKey={`conn:${connection.id}`}
      tone="ai"
      eyebrow={<><span aria-hidden="true">✦</span> Possible connection · suggested</>}
      title={`${a.metaphor} & ${b.metaphor}`}
      subtitle={`${shortDate(a.createdAt)} · ${shortDate(b.createdAt)}`}
      onClose={onClose}
    >
      <div className="bw-stack">
        <div className="bw-q-card">
          <QuestionLabel aiGenerated={question.source === 'ai'} />
          <p className="bw-q-card__text bw-quicksand">{question.text}</p>
        </div>

        <div>
          <p className="bw-panel__label">What this is based on</p>
          <ul className="bw-evidence">
            {connection.evidence.map((e) => (
              <li key={`${e.episodeId}-${e.key}`}>
                <q>{e.quote}</q>
                <span className="bw-quote__meta">{metaphorOf(e.episodeId)} · {RECORDED_META[e.key].label}</span>
              </li>
            ))}
          </ul>
        </div>

        {connection.status === 'confirmed' ? (
          <p className="bw-confirmed" role="status"><span aria-hidden="true">✓</span> You marked this as meaningful.</p>
        ) : (
          <button type="button" className="bw-btn bw-btn--sage" onClick={() => { onConfirm(); logEvent('connection_confirmed', { episodeId: a.id }); }}>
            Yes, this feels meaningful
          </button>
        )}
        {aiEnabled && (
          <button type="button" className="bw-btn bw-btn--ai" onClick={() => { logEvent('connection_explored', { episodeId: a.id }); onExplore(); }}>
            <span aria-hidden="true">✦</span> Explore the connection
          </button>
        )}

        <div className="bw-stack bw-stack--tight">
          <label htmlFor={fieldId} className="bw-panel__label">
            How would you describe it? <span className="bw-field__label-optional">(optional)</span>
          </label>
          <textarea
            id={fieldId}
            className="bw-textarea bw-panel__textarea"
            rows={2}
            placeholder="In your own words…"
            value={text}
            onChange={(e) => { setText(e.target.value); setSavedNote(false); }}
          />
          <div className="bw-row">
            <button type="button" className="bw-btn" onClick={() => { onInterpretation(text); setSavedNote(true); }} disabled={!text.trim()}>
              Save my interpretation
            </button>
            <button type="button" className="bw-btn bw-btn--link" onClick={() => { logEvent('connection_dismissed', { episodeId: a.id }); onDismiss(); }}>
              Dismiss connection
            </button>
          </div>
          {savedNote && <p className="bw-panel__note" role="status">Saved in your words.</p>}
        </div>

        <p className="bw-panel__note">This is a possible pattern, not a finding or a cause. Only you can say whether it fits.</p>
      </div>
    </SidePanel>
  );
}
