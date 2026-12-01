import { useEffect, useId, useState } from 'react';
import { TOPIC_LABEL } from '../../maps/categories';
import { shortDate } from '../../maps/format';
import type { ReflectionEntry, SavedReflection } from '../../maps/model';
import SidePanel from './SidePanel';
import { QuestionLabel } from './ReflectionPanel';

interface SavedReflectionPanelProps {
  reflection: SavedReflection;
  aiEnabled: boolean;
  onKeepReflecting: () => void;
  onUpdate: (entries: ReflectionEntry[]) => void;
  onToggleStar: (show: boolean) => void;
  onRemove: () => void;
  onClose: () => void;
}

/** Screen 4B: a reflection the user saved, in their own words. */
export default function SavedReflectionPanel(props: SavedReflectionPanelProps) {
  const { reflection, aiEnabled, onKeepReflecting, onUpdate, onToggleStar, onRemove, onClose } = props;
  const [editing, setEditing] = useState(false);
  const [answers, setAnswers] = useState<string[]>([]);
  const [confirmRemove, setConfirmRemove] = useState(false);
  const starId = useId();
  const baseId = useId();

  useEffect(() => { setEditing(false); setConfirmRemove(false); }, [reflection.id]);

  const startEdit = () => { setAnswers(reflection.entries.map((e) => e.answer)); setEditing(true); };
  const saveEdit = () => {
    onUpdate(reflection.entries.map((e, i) => ({ ...e, answer: answers[i]?.trim() ?? e.answer })));
    setEditing(false);
  };

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key !== 'Escape') return;
    if (editing) { e.preventDefault(); setEditing(false); } else if (confirmRemove) { e.preventDefault(); setConfirmRemove(false); }
  };

  return (
    <SidePanel
      panelKey={`ref:${reflection.id}`}
      tone="ai"
      eyebrow={<><span aria-hidden="true">✦</span> Saved reflection</>}
      title={TOPIC_LABEL[reflection.topic].saved}
      subtitle={`Saved by you · ${shortDate(reflection.savedAt)}`}
      onClose={onClose}
    >
      <div className="bw-stack" onKeyDown={onKeyDown}>
        <ol className="bw-thread bw-thread--saved">
          {reflection.entries.map((entry, i) => (
            <li key={i}>
              <QuestionLabel aiGenerated={entry.aiGenerated} />
              <p className="bw-thread__q">{entry.question}</p>
              {editing ? (
                <>
                  <label className="bw-visually-hidden" htmlFor={`${baseId}-${i}`}>Your words for this question</label>
                  <textarea
                    id={`${baseId}-${i}`}
                    className="bw-textarea bw-panel__textarea"
                    rows={3}
                    value={answers[i] ?? ''}
                    onChange={(e) => setAnswers((a) => a.map((v, j) => (j === i ? e.target.value : v)))}
                    autoFocus={i === 0}
                  />
                </>
              ) : (
                <p className="bw-saved-answer">{entry.answer}</p>
              )}
            </li>
          ))}
        </ol>

        {editing ? (
          <div className="bw-row">
            <button type="button" className="bw-btn bw-btn--primary" onClick={saveEdit}>Save</button>
            <button type="button" className="bw-btn" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        ) : confirmRemove ? (
          <div className="bw-confirm" role="group" aria-label="Confirm remove">
            <p>Remove this reflection? Your recorded experiences stay as they are.</p>
            <div className="bw-row">
              <button type="button" className="bw-btn" onClick={onRemove}>Remove</button>
              <button type="button" className="bw-btn bw-btn--primary" onClick={() => setConfirmRemove(false)} autoFocus>Keep it</button>
            </div>
          </div>
        ) : (
          <div className="bw-row bw-row--even">
            {aiEnabled && (
              <button type="button" className="bw-btn bw-btn--ai" onClick={onKeepReflecting}>
                <span aria-hidden="true">✦</span> Keep reflecting
              </button>
            )}
            <button type="button" className="bw-btn" onClick={startEdit}>Edit my words</button>
            <button type="button" className="bw-btn" onClick={() => setConfirmRemove(true)}>Remove</button>
          </div>
        )}

        <label className="bw-check" htmlFor={starId}>
          <input id={starId} type="checkbox" checked={reflection.showAsStar} onChange={(e) => onToggleStar(e.target.checked)} />
          Show as a star in this constellation
        </label>
      </div>
    </SidePanel>
  );
}
