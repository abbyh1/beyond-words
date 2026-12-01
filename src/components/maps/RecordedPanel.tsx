import { useEffect, useId, useState } from 'react';
import { RECORDED_META } from '../../maps/categories';
import { shortDate } from '../../maps/format';
import { nowIso } from '../../maps/store';
import type { Episode, RecordedKey } from '../../maps/model';
import SidePanel from './SidePanel';

interface RecordedPanelProps {
  episode: Episode;
  recordedKey: RecordedKey;
  aiEnabled: boolean;
  onEdit: (text: string, at: string) => void;
  onAddDetail: (text: string, at: string) => void;
  onExploreWithAi: () => void;
  onClose: () => void;
}

type Mode = 'view' | 'edit' | 'add';

export default function RecordedPanel({ episode, recordedKey, aiEnabled, onEdit, onAddDetail, onExploreWithAi, onClose }: RecordedPanelProps) {
  const meta = RECORDED_META[recordedKey];
  const entry = episode.recorded[recordedKey];
  const [mode, setMode] = useState<Mode>('view');
  const [text, setText] = useState('');
  const [showHistory, setShowHistory] = useState(false);
  const fieldId = useId();
  const historyId = useId();

  // Reset when another node is opened.
  useEffect(() => { setMode('view'); setShowHistory(false); }, [recordedKey, episode.id]);

  const startEdit = () => { setText(entry.response); setMode('edit'); };
  const startAdd = () => { setText(''); setMode('add'); };
  const cancel = () => setMode('view');

  const save = () => {
    const value = text.trim();
    if (mode === 'edit' && value) onEdit(value, nowIso());
    if (mode === 'add' && value) onAddDetail(value, nowIso());
    setMode('view');
  };

  // Escape cancels editing before it closes the panel.
  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape' && mode !== 'view') { e.preventDefault(); cancel(); }
  };

  const empty = !entry.response;

  return (
    <SidePanel
      panelKey={`recorded:${recordedKey}`}
      tone="recorded"
      eyebrow={<><span className="bw-dot" data-cat="recorded" aria-hidden="true" /> Recorded in your toolkit</>}
      title={meta.label}
      subtitle={<>{meta.step} · {meta.stepName} · “{meta.prompt}”</>}
      onClose={onClose}
    >
      <div onKeyDown={onKeyDown} className="bw-stack">
        {mode === 'edit' ? (
          <div className="bw-stack bw-stack--tight">
            <label htmlFor={fieldId} className="bw-panel__label">Edit your {meta.label.toLowerCase()} response</label>
            <textarea id={fieldId} className="bw-textarea bw-panel__textarea" rows={5} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
            <div className="bw-row">
              <button type="button" className="bw-btn bw-btn--primary" onClick={save} disabled={!text.trim()}>Save</button>
              <button type="button" className="bw-btn" onClick={cancel}>Cancel</button>
            </div>
            <p className="bw-panel__note">Your original wording is kept in your history.</p>
          </div>
        ) : (
          <>
            {empty ? (
              <p className="bw-empty-node">Nothing here yet. Add something whenever it feels right.</p>
            ) : (
              <figure className="bw-quote">
                <blockquote className="bw-quote__text">{entry.response}</blockquote>
                <figcaption className="bw-quote__meta">
                  {entry.history.length ? 'Your words, edited' : 'Your own words'} · {shortDate(entry.recordedAt)}
                </figcaption>
              </figure>
            )}

            {entry.additions.map((a, i) => (
              <div key={i} className="bw-addition">
                <p>{a.text}</p>
                <span className="bw-quote__meta">Added later · {shortDate(a.addedAt)}</span>
              </div>
            ))}

            {mode === 'add' ? (
              <div className="bw-stack bw-stack--tight">
                <label htmlFor={fieldId} className="bw-panel__label">{empty ? meta.emptyPrompt : 'Add more detail'} <span className="bw-field__label-optional">(dated, kept alongside your words)</span></label>
                <textarea id={fieldId} className="bw-textarea bw-panel__textarea" rows={3} value={text} onChange={(e) => setText(e.target.value)} autoFocus />
                <div className="bw-row">
                  <button type="button" className="bw-btn bw-btn--primary" onClick={save} disabled={!text.trim()}>Add</button>
                  <button type="button" className="bw-btn" onClick={cancel}>Cancel</button>
                </div>
              </div>
            ) : (
              <div className="bw-row">
                {!empty && <button type="button" className="bw-btn" onClick={startEdit}>Edit</button>}
                <button type="button" className="bw-btn" onClick={startAdd}>{empty ? '+ Add something' : '+ Add more detail'}</button>
              </div>
            )}

            {entry.history.length > 0 && (
              <div>
                <button type="button" className="bw-disclosure" aria-expanded={showHistory} aria-controls={historyId} onClick={() => setShowHistory((v) => !v)}>
                  <span aria-hidden="true">{showHistory ? '⌄' : '›'}</span> Earlier wording · {entry.history.length}
                </button>
                {showHistory && (
                  <ul id={historyId} className="bw-history">
                    {[...entry.history].reverse().map((h, i) => (
                      <li key={i}><p>{h.text}</p><span className="bw-quote__meta">Replaced {shortDate(h.editedAt)}</span></li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </>
        )}

        {aiEnabled && mode === 'view' && (
          <div className="bw-panel__ai">
            <button type="button" className="bw-btn bw-btn--ai bw-btn--block" onClick={onExploreWithAi}>
              <span aria-hidden="true">✦</span> Explore further with AI
            </button>
            <p className="bw-panel__note">Optional. The AI asks open questions about what you wrote. It won’t diagnose or tell you how you feel.</p>
          </div>
        )}
      </div>
    </SidePanel>
  );
}
