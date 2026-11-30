import { useCallback, useEffect, useId, useRef, useState } from 'react';
import { TOPIC_LABEL } from '../../maps/categories';
import { askQuestion, excerptsFor, type Source } from '../../maps/ai/client';
import { suggestsCrisis } from '../../maps/ai/safety';
import type { ReflectMode, ReflectRequest } from '../../maps/ai/types';
import { logEvent } from '../../maps/logging';
import type { Episode, RecordedKey, ReflectionEntry, ReflectionTopic, SavedReflection } from '../../maps/model';
import { newId, nowIso } from '../../maps/store';
import SidePanel from './SidePanel';
import SupportMessage from './SupportMessage';

interface ReflectionPanelProps {
  episode: Episode;
  topic: ReflectionTopic;
  /** Recorded node this reflection was opened from, if any. */
  seed?: RecordedKey;
  /** Continue an existing saved reflection ("Keep reflecting"). */
  continueFrom?: SavedReflection;
  /** Questions the user marked as not fitting before (normalised). */
  dismissedQuestions: string[];
  onDismissQuestion: (text: string) => void;
  /** Called with the saved reflection; the page then shows it. */
  onSave: (reflection: SavedReflection, isUpdate: boolean) => void;
  onClose: () => void;
}

interface Current { id: string; text: string; source: Source; angle?: string }

type Status = 'loading' | 'ready' | 'exhausted' | 'crisis';

export const QuestionLabel = ({ aiGenerated }: { aiGenerated: boolean }) => (
  <span className="bw-q-label">
    <span aria-hidden="true">✦</span> {aiGenerated ? 'AI-generated question' : 'Prepared question'}
  </span>
);

export default function ReflectionPanel(props: ReflectionPanelProps) {
  const { episode, topic, seed, continueFrom, dismissedQuestions, onDismissQuestion, onSave, onClose } = props;
  const [thread, setThread] = useState<ReflectionEntry[]>(() => continueFrom?.entries ?? []);
  const [current, setCurrent] = useState<Current | null>(null);
  const [status, setStatus] = useState<Status>('loading');
  const [answer, setAnswer] = useState('');
  const [showAsStar, setShowAsStar] = useState(continueFrom?.showAsStar ?? true);
  const [notice, setNotice] = useState('');
  const shown = useRef<string[]>((continueFrom?.entries ?? []).map((e) => e.question));
  const requestNo = useRef(0);
  const answerId = useId();
  const starId = useId();

  const request = useCallback(async (mode: ReflectMode, threadNow: ReflectionEntry[], avoidAngle?: string) => {
    const mine = ++requestNo.current;
    setStatus('loading');
    const req: ReflectRequest = {
      mode,
      topic,
      metaphor: episode.metaphor,
      metaphorQuality: episode.metaphorQuality,
      recordedExcerpts: excerptsFor(episode, topic, seed),
      thread: mode === 'followup' ? threadNow.slice(-3).map(({ question, answer: a }) => ({ question, answer: a })) : [],
      dismissedQuestions: [...dismissedQuestions, ...shown.current].slice(-30),
    };
    const result = await askQuestion(req, { avoidAngle });
    if (mine !== requestNo.current) return; // a newer request replaced this one
    if (result.kind === 'crisis') {
      setStatus('crisis');
      logEvent('crisis_message_shown', { episodeId: episode.id, topic });
      return;
    }
    if (result.kind === 'exhausted') { setCurrent(null); setStatus('exhausted'); return; }
    shown.current.push(result.text);
    setCurrent({ id: result.id, text: result.text, source: result.source, angle: result.angle });
    setStatus('ready');
    logEvent('question_shown', { episodeId: episode.id, topic, questionId: result.id, source: result.source });
    // episode and dismissedQuestions are read at request time on purpose, so they are not deps.
  }, [topic, seed]);

  // First question when the panel opens (or the topic changes).
  useEffect(() => {
    setThread(continueFrom?.entries ?? []);
    setAnswer('');
    setNotice('');
    void request(continueFrom?.entries.length ? 'followup' : 'question', continueFrom?.entries ?? []);
    return () => { requestNo.current += 1; };
  }, [topic, continueFrom?.id, request]);

  const answered = answer.trim();

  const pendingEntries = (): ReflectionEntry[] => (current && answered
    ? [...thread, { question: current.text, answer: answered, aiGenerated: current.source === 'ai' }]
    : thread);

  const continueReflecting = () => {
    if (!current || !answered) return;
    if (suggestsCrisis(answered)) { setStatus('crisis'); logEvent('crisis_message_shown', { episodeId: episode.id, topic }); return; }
    const next = pendingEntries();
    logEvent('question_answered', { episodeId: episode.id, topic, questionId: current.id, source: current.source });
    setThread(next);
    setAnswer('');
    setNotice('');
    void request('followup', next);
  };

  const anotherQuestion = () => {
    if (current) logEvent('question_another', { episodeId: episode.id, topic, questionId: current.id, source: current.source });
    setNotice('');
    void request(thread.length ? 'followup' : 'question', thread);
  };

  const doesNotFit = () => {
    if (!current) return;
    onDismissQuestion(current.text);
    logEvent('question_not_fit', { episodeId: episode.id, topic, questionId: current.id, source: current.source });
    setNotice('Thanks for saying so. Here’s a different angle — or skip this whenever you like.');
    void request(thread.length ? 'followup' : 'question', thread, current.angle);
  };

  const skip = () => {
    if (current) logEvent('question_skipped', { episodeId: episode.id, topic, questionId: current.id, source: current.source });
    onClose();
  };

  const entriesToSave = pendingEntries();
  const save = () => {
    if (!entriesToSave.length) return;
    const reflection: SavedReflection = continueFrom
      ? { ...continueFrom, entries: entriesToSave, showAsStar }
      : { id: newId('r'), topic, entries: entriesToSave, showAsStar, savedAt: nowIso() };
    logEvent('reflection_saved', { episodeId: episode.id, topic, source: current?.source });
    onSave(reflection, !!continueFrom);
  };

  const labels = TOPIC_LABEL[topic];

  return (
    <SidePanel
      panelKey={`ai:${topic}:${continueFrom?.id ?? ''}`}
      tone="ai"
      eyebrow={<><span aria-hidden="true">✦</span> AI-assisted reflection</>}
      title={labels.panel}
      subtitle={`Based on your ${episode.metaphor.toLowerCase()} metaphor`}
      onClose={onClose}
    >
      <div className="bw-stack">
        {thread.length > 0 && (
          <ol className="bw-thread" aria-label="Your reflection so far">
            {thread.map((t, i) => (
              <li key={i}>
                <p className="bw-thread__q"><span aria-hidden="true">✦</span> {t.question}</p>
                <p className="bw-thread__a">{t.answer}</p>
              </li>
            ))}
          </ol>
        )}

        {status === 'crisis' ? (
          <SupportMessage />
        ) : (
          <div aria-live="polite" aria-busy={status === 'loading'}>
            {notice && <p className="bw-panel__note bw-notice">{notice}</p>}
            {status === 'loading' && <p className="bw-q-card bw-q-card--loading">Finding a question…</p>}
            {status === 'exhausted' && (
              <p className="bw-q-card">That’s all the questions for now. You can save what you’ve written, or come back another time.</p>
            )}
            {status === 'ready' && current && (
              <div className="bw-q-card">
                <QuestionLabel aiGenerated={current.source === 'ai'} />
                <p className="bw-q-card__text bw-quicksand">{current.text}</p>
              </div>
            )}
          </div>
        )}

        {status !== 'crisis' && (
          <div className="bw-stack bw-stack--tight">
            <label htmlFor={answerId} className="bw-panel__label">
              Your response <span className="bw-field__label-optional">(optional)</span>
            </label>
            <textarea
              id={answerId}
              className="bw-textarea bw-panel__textarea"
              rows={3}
              placeholder="Write as much or as little as you like…"
              value={answer}
              onChange={(e) => setAnswer(e.target.value)}
              disabled={status !== 'ready'}
            />
            <div className="bw-row">
              <button type="button" className="bw-btn bw-btn--primary" onClick={continueReflecting} disabled={!answered || status !== 'ready'}>
                Continue reflecting
              </button>
              <button type="button" className="bw-btn" onClick={anotherQuestion} disabled={status === 'loading'}>
                Try another question
              </button>
            </div>
          </div>
        )}

        <div className="bw-row">
          <button type="button" className="bw-btn bw-btn--sage" onClick={save} disabled={!entriesToSave.length}>
            Save reflection
          </button>
          <button type="button" className="bw-btn bw-btn--text" onClick={skip}>Skip for now</button>
        </div>
        <label className="bw-check" htmlFor={starId}>
          <input id={starId} type="checkbox" checked={showAsStar} onChange={(e) => setShowAsStar(e.target.checked)} />
          Show saved reflection as a star in this constellation
        </label>

        {status === 'ready' && current && (
          <div className="bw-panel__ai">
            <button type="button" className="bw-btn bw-btn--link" onClick={doesNotFit}>This question doesn’t fit my experience</button>
          </div>
        )}
        <p className="bw-panel__note">
          Questions are prompts to think with — not conclusions about you. Disagree, reword, or skip anything.
          Nothing is saved unless you choose to.
        </p>
      </div>
    </SidePanel>
  );
}
