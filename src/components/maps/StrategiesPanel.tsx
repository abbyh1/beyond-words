import { useEffect, useId, useRef, useState } from 'react';
import { askIdeas, excerptsFor, type Source } from '../../maps/ai/client';
import { logEvent } from '../../maps/logging';
import type { Episode, Helpful, Strategy } from '../../maps/model';
import SidePanel from './SidePanel';
import SupportMessage from './SupportMessage';

interface StrategiesPanelProps {
  episode: Episode;
  aiEnabled: boolean;
  /** AI ideas the user turned down before (normalised). */
  dismissedIdeas: string[];
  onAdd: (text: string) => void;
  onEdit: (strategyId: string, text: string) => void;
  onRemove: (strategy: Strategy, index: number) => void;
  onHelpful: (strategyId: string, value: Helpful) => void;
  onSaveIdea: (text: string) => void;
  onDismissIdea: (text: string) => void;
  onClose: () => void;
}

const TRIED: { value: Helpful; label: string }[] = [
  { value: 'helped', label: 'Helped' },
  { value: 'a_little', label: 'A little' },
  { value: 'not_really', label: 'Not really' },
];

type IdeasState = { status: 'hidden' } | { status: 'loading' } | { status: 'crisis' } | { status: 'ready'; ideas: string[]; source: Source };

function StrategyCard({ strategy, index, onEdit, onRemove, onHelpful }: {
  strategy: Strategy; index: number;
  onEdit: StrategiesPanelProps['onEdit']; onRemove: StrategiesPanelProps['onRemove']; onHelpful: StrategiesPanelProps['onHelpful'];
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(strategy.text);
  const inputId = useId();
  const triedId = useId();

  const save = () => { if (text.trim()) onEdit(strategy.id, text); setEditing(false); };

  return (
    <li className="bw-strategy">
      {editing ? (
        <div
          className="bw-stack bw-stack--tight"
          onKeyDown={(e) => { if (e.key === 'Escape') { e.preventDefault(); setEditing(false); } }}
        >
          <label htmlFor={inputId} className="bw-visually-hidden">Edit this strategy</label>
          <input
            id={inputId}
            className="bw-add-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') save(); }}
            autoFocus
          />
          <div className="bw-row">
            <button type="button" className="bw-btn bw-btn--sage" onClick={save} disabled={!text.trim()}>Save</button>
            <button type="button" className="bw-btn" onClick={() => setEditing(false)}>Cancel</button>
          </div>
        </div>
      ) : (
        <>
          <p className="bw-strategy__text">{strategy.text}</p>
          {strategy.source === 'ai' ? (
            <span className="bw-badge bw-badge--ai"><span aria-hidden="true">✦</span> From AI exploration · saved by you</span>
          ) : (
            <span className="bw-badge bw-badge--user"><span className="bw-dot" data-cat="strategy" aria-hidden="true" /> In your own words</span>
          )}
          <div className="bw-row bw-tried" role="group" aria-labelledby={triedId}>
            <span id={triedId} className="bw-tried__label">Tried it? <span className="bw-visually-hidden">(optional; press again to clear)</span></span>
            {TRIED.map((t) => (
              <button
                key={t.value}
                type="button"
                className="bw-toggle"
                aria-pressed={strategy.helpful === t.value}
                onClick={() => onHelpful(strategy.id, t.value)}
              >
                {t.label}
              </button>
            ))}
          </div>
          <div className="bw-row">
            <button type="button" className="bw-btn bw-btn--text" onClick={() => { setText(strategy.text); setEditing(true); }} aria-label={`Edit “${strategy.text}”`}>Edit</button>
            <button type="button" className="bw-btn bw-btn--text" onClick={() => onRemove(strategy, index)} aria-label={`Remove “${strategy.text}”`}>Remove</button>
          </div>
        </>
      )}
    </li>
  );
}

/** Screen 5: strategies the user wrote or chose to keep, and optional AI ideas kept apart. */
export default function StrategiesPanel(props: StrategiesPanelProps) {
  const { episode, aiEnabled, dismissedIdeas, onAdd, onEdit, onRemove, onHelpful, onSaveIdea, onDismissIdea, onClose } = props;
  const [draft, setDraft] = useState('');
  const [ideas, setIdeas] = useState<IdeasState>({ status: 'hidden' });
  const handled = useRef<string[]>([]);
  const requestNo = useRef(0);
  const addId = useId();

  useEffect(() => () => { requestNo.current += 1; }, []);

  const fetchIdeas = async () => {
    const mine = ++requestNo.current;
    setIdeas({ status: 'loading' });
    const result = await askIdeas({
      mode: 'ideas',
      topic: 'help',
      metaphor: episode.metaphor,
      metaphorQuality: episode.metaphorQuality,
      recordedExcerpts: excerptsFor(episode, 'help'),
      thread: [],
      dismissedQuestions: [],
      existingStrategies: episode.strategies.map((s) => s.text),
    }, [...dismissedIdeas, ...handled.current]);
    if (mine !== requestNo.current) return;
    if (result.kind === 'crisis') {
      setIdeas({ status: 'crisis' });
      logEvent('crisis_message_shown', { episodeId: episode.id, topic: 'help' });
      return;
    }
    setIdeas({ status: 'ready', ideas: result.ideas, source: result.source });
    logEvent('ideas_shown', { episodeId: episode.id, topic: 'help', source: result.source });
  };

  const toggleIdeas = () => {
    if (ideas.status === 'hidden') void fetchIdeas();
    else { requestNo.current += 1; setIdeas({ status: 'hidden' }); }
  };

  const resolveIdea = (idea: string, save: boolean) => {
    if (ideas.status !== 'ready') return;
    handled.current.push(idea);
    if (save) { onSaveIdea(idea); logEvent('idea_saved', { episodeId: episode.id, source: ideas.source }); } else { onDismissIdea(idea); logEvent('idea_dismissed', { episodeId: episode.id, source: ideas.source }); }
    setIdeas({ ...ideas, ideas: ideas.ideas.filter((i) => i !== idea) });
  };

  const add = () => {
    if (!draft.trim()) return;
    onAdd(draft);
    setDraft('');
  };

  return (
    <SidePanel
      panelKey="strategies"
      tone="strategy"
      eyebrow={<><span className="bw-dot" data-cat="strategy" aria-hidden="true" /> Personal strategies</>}
      title="What might help"
      subtitle="Ideas you want to remember — yours to keep, change, or let go."
      onClose={onClose}
    >
      <div className="bw-stack">
        {episode.strategies.length ? (
          <ul className="bw-strategies">
            {episode.strategies.map((s, i) => (
              <StrategyCard
                key={s.id}
                strategy={s}
                index={i}
                onEdit={onEdit}
                onRemove={(strategy, index) => {
                  onRemove(strategy, index);
                  // The removed card took focus with it; land somewhere useful in the panel.
                  requestAnimationFrame(() => document.getElementById(addId)?.focus());
                }}
                onHelpful={onHelpful}
              />
            ))}
          </ul>
        ) : (
          <p className="bw-empty-node">Nothing here yet. Add something whenever it feels right.</p>
        )}

        <div className="bw-stack bw-stack--tight">
          <label htmlFor={addId} className="bw-panel__label">Add your own idea</label>
          <div className="bw-add-row">
            <input
              id={addId}
              className="bw-add-input"
              placeholder="e.g. Bring a cushion to long classes"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') add(); }}
            />
            <button type="button" className="bw-btn bw-btn--sage" onClick={add} disabled={!draft.trim()}>Add</button>
          </div>
        </div>

        {aiEnabled && (
          <div className="bw-stack bw-stack--tight">
            <button type="button" className="bw-btn bw-btn--ai bw-btn--block" aria-expanded={ideas.status !== 'hidden'} onClick={toggleIdeas}>
              <span aria-hidden="true">✦</span> {ideas.status === 'hidden' ? 'Explore ideas with AI' : 'Hide AI ideas'}
            </button>
            {ideas.status !== 'hidden' && (
              <>
                <p className="bw-panel__note">Ideas to think with, not treatment advice. They only join your list if you save them.</p>
                <div aria-live="polite" aria-busy={ideas.status === 'loading'} className="bw-stack bw-stack--tight">
                  {ideas.status === 'loading' && <p className="bw-panel__note">Finding ideas…</p>}
                  {ideas.status === 'crisis' && <SupportMessage />}
                  {ideas.status === 'ready' && (
                    ideas.ideas.length ? (
                      <ul className="bw-ideas">
                        {ideas.ideas.map((idea) => (
                          <li key={idea} className="bw-idea">
                            <span className="bw-q-label">
                              <span aria-hidden="true">✦</span> {ideas.source === 'ai' ? 'AI-generated idea' : 'Prepared idea'}
                            </span>
                            <p className="bw-idea__text">{idea}</p>
                            <div className="bw-row">
                              <button type="button" className="bw-btn" onClick={() => resolveIdea(idea, true)}>Save to my strategies</button>
                              <button type="button" className="bw-btn bw-btn--text" onClick={() => resolveIdea(idea, false)}>Not for me</button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <button type="button" className="bw-btn bw-btn--link" onClick={() => void fetchIdeas()}>Show other ideas</button>
                    )
                  )}
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </SidePanel>
  );
}
