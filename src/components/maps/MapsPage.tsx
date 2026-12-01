import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useEpisodeStore } from '../../maps/store';
import { episodeNodeId, focusSelector, shortDate } from '../../maps/format';
import type { Episode, RecordedKey, ReflectionTopic, Strategy } from '../../maps/model';
import type { Journey, PastView } from '../../types';
import ConstellationCanvas from './ConstellationCanvas';
import Legend from './Legend';
import NodeChips from './NodeChips';
import RecordedPanel from './RecordedPanel';
import ReflectionPanel from './ReflectionPanel';
import SavedReflectionPanel from './SavedReflectionPanel';
import StrategiesPanel from './StrategiesPanel';
import UndoToast from './UndoToast';
import EpisodeListView from './EpisodeListView';
import SidePanel from './SidePanel';
import { logEvent } from '../../maps/logging';
import { TOPIC_LABEL } from '../../maps/categories';
import { features } from '../../config/features';
import { detectConnections } from '../../maps/connections';
import ConnectionPanel from './ConnectionPanel';
import ResearchConsent from './ResearchConsent';

/** Which AI topic a recorded node leads into. */
export const TOPIC_FOR_KEY: Record<RecordedKey, ReflectionTopic> = {
  situation: 'help', people: 'support', feelings: 'feelings', body: 'feelings', reflection: 'help',
};

export type Selection =
  | { kind: 'recorded'; key: RecordedKey }
  | { kind: 'ai'; topic: ReflectionTopic; seed?: RecordedKey; continueFrom?: string }
  | { kind: 'reflection'; id: string }
  | { kind: 'strategies' }
  | { kind: 'connection'; id: string };

export function selectionNodeId(sel: Selection | null): string | null {
  if (!sel) return null;
  switch (sel.kind) {
    case 'recorded': return sel.key;
    case 'ai': return `ai-${sel.topic}`;
    case 'reflection': return `ref:${sel.id}`;
    case 'strategies': return 'strategies';
    case 'connection': return `conn:${sel.id}`;
    default: return null;
  }
}

function selectionFromNodeId(nodeId: string): Selection | null {
  if (nodeId.startsWith('ref:')) return { kind: 'reflection', id: nodeId.slice(4) };
  if (nodeId.startsWith('ai-')) return { kind: 'ai', topic: nodeId.slice(3) as ReflectionTopic };
  if (nodeId === 'strategies') return { kind: 'strategies' };
  if (['situation', 'people', 'feelings', 'body', 'reflection'].includes(nodeId)) return { kind: 'recorded', key: nodeId as RecordedKey };
  return null;
}

interface MapsPageProps {
  pastJourneys: Journey[];
  pastView: PastView;
  onSetList: () => void;
  onSetConstellation: () => void;
  onBack: () => void;
  onStartNew: () => void;
}

export default function MapsPage({ pastJourneys, pastView, onSetList, onSetConstellation, onBack, onStartNew }: MapsPageProps) {
  const store = useEpisodeStore(pastJourneys);
  const { episodes } = store;
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [selection, setSelection] = useState<Selection | null>(null);
  const [undo, setUndo] = useState<{ message: string; run: () => void } | null>(null);
  const clearUndo = useCallback(() => setUndo(null), []);
  const triggerRef = useRef<HTMLElement | null>(null);
  const pendingFocus = useRef<string | null>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);

  const expanded = episodes.find((e) => e.id === expandedId) ?? null;
  const selectedId = selectionNodeId(selection);

  // Move focus after the DOM has updated (e.g. back to a star after collapsing).
  useEffect(() => {
    const target = pendingFocus.current;
    if (!target) return;
    pendingFocus.current = null;
    if (target === '#heading') headingRef.current?.focus();
    else document.querySelector<HTMLElement>(focusSelector(target))?.focus();
  });

  const openEpisode = useCallback((id: string) => {
    setExpandedId(id);
    setSelection(null);
    pendingFocus.current = '#heading';
  }, []);

  const collapse = useCallback(() => {
    if (expandedId) pendingFocus.current = episodeNodeId(expandedId);
    setSelection(null);
    setExpandedId(null);
  }, [expandedId]);

  const openSelection = useCallback((sel: Selection, trigger?: HTMLElement | null) => {
    if (trigger) triggerRef.current = trigger;
    setSelection(sel);
  }, []);

  const closePanel = useCallback(() => {
    const trigger = triggerRef.current;
    let fallback = selectionNodeId(selection);
    // A saved reflection may have no star (hidden or removed): return to its AI node instead.
    if (selection?.kind === 'reflection' && fallback && !document.querySelector(focusSelector(fallback))) {
      const r = expanded?.savedReflections.find((x) => x.id === selection.id);
      fallback = r ? `ai-${r.topic}` : null;
    }
    setSelection(null);
    if (trigger && document.contains(trigger)) {
      // Focus after the panel unmounts so the trigger keeps focus.
      requestAnimationFrame(() => trigger.focus());
    } else if (fallback) {
      pendingFocus.current = fallback;
    }
  }, [selection, expanded]);

  const onSelectNode = useCallback((nodeId: string, trigger: HTMLElement) => {
    if (selectedId === nodeId) { closePanel(); return; }
    const sel = selectionFromNodeId(nodeId);
    if (sel) openSelection(sel, trigger);
  }, [selectedId, closePanel, openSelection]);

  // Escape closes the panel first, then collapses the episode.
  // Panels call preventDefault on Escape when they handle it themselves (e.g. cancelling an edit).
  useEffect(() => {
    if (pastView !== 'constellation') return undefined;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      if (selection) { e.preventDefault(); closePanel(); } else if (expanded) { e.preventDefault(); collapse(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [pastView, selection, expanded, closePanel, collapse]);

  // On phones the panel is a bottom sheet: keep the canvas (and the selected star) in view above it.
  // The sheet can cover the lower canvas, so scroll the selected star into the band between
  // the sticky nav and the top of the sheet.
  useEffect(() => {
    if (!selection || !window.matchMedia?.('(max-width: 759px)').matches) return undefined;
    const behavior: ScrollBehavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth';
    const id = selectionNodeId(selection);
    const frame = requestAnimationFrame(() => {
      const star = id ? document.querySelector(focusSelector(id)) : null;
      const sheet = document.querySelector('.bw-panel');
      const nav = document.querySelector('.bw-nav');
      if (!star || !sheet) { document.querySelector('.bw-sky')?.scrollIntoView({ block: 'start', behavior }); return; }
      const top = nav?.getBoundingClientRect().bottom ?? 0;
      const bottom = sheet.getBoundingClientRect().top;
      const s = star.getBoundingClientRect();
      window.scrollBy({ top: s.top + s.height / 2 - (top + bottom) / 2, behavior });
    });
    return () => cancelAnimationFrame(frame);
  }, [selection]);

  // If the expanded episode disappears (e.g. deleted elsewhere), return to the overview.
  useEffect(() => {
    if (expandedId && !expanded) { setExpandedId(null); setSelection(null); }
  }, [expandedId, expanded]);

  const { dispatch } = store;

  /** Remove a strategy with an undo toast (shared by the panel and the list view). */
  const removeStrategy = useCallback((episodeId: string, strategy: Strategy, index: number) => {
    dispatch({ type: 'removeStrategy', episodeId, strategyId: strategy.id });
    setUndo({
      message: `Removed “${strategy.text}”`,
      run: () => dispatch({ type: 'restoreStrategy', episodeId, strategy, index }),
    });
  }, [dispatch]);

  // Screen 6 (flagged): suggest at most one possible connection at a time, from the person's own words.
  useEffect(() => {
    if (!features.connections) return;
    detectConnections(episodes, store.state.connections).forEach((connection) => dispatch({ type: 'suggestConnection', connection }));
  }, [episodes, store.state.connections, dispatch]);

  const visibleConnections = features.connections
    ? store.state.connections.filter((c) => c.status !== 'dismissed' && c.episodeIds.every((id) => episodes.some((e) => e.id === id)))
    : [];
  const openConnection = selection?.kind === 'connection' && !expanded
    ? visibleConnections.find((c) => c.id === selection.id) ?? null
    : null;

  let panel: ReactNode = null;
  if (pastView === 'constellation' && selection) {
    if (openConnection) {
      const pair = openConnection.episodeIds.map((id) => episodes.find((e) => e.id === id)!) as [Episode, Episode];
      const connectionId = openConnection.id;
      panel = (
        <ConnectionPanel
          connection={openConnection}
          episodes={pair}
          aiEnabled={features.ai}
          onConfirm={() => dispatch({ type: 'setConnectionStatus', connectionId, status: 'confirmed' })}
          onInterpretation={(text) => dispatch({ type: 'setConnectionInterpretation', connectionId, text })}
          onExplore={() => {
            setExpandedId(pair[0].id);
            setSelection({ kind: 'ai', topic: 'feelings' });
          }}
          onDismiss={() => {
            dispatch({ type: 'setConnectionStatus', connectionId, status: 'dismissed' });
            setSelection(null);
            pendingFocus.current = episodeNodeId(pair[0].id);
          }}
          onClose={closePanel}
        />
      );
    } else if (expanded && selection.kind === 'recorded') {
      const key = selection.key;
      panel = (
        <RecordedPanel
          episode={expanded}
          recordedKey={key}
          aiEnabled={features.ai}
          onEdit={(text, at) => dispatch({ type: 'editRecorded', episodeId: expanded.id, key, text, at })}
          onAddDetail={(text, at) => dispatch({ type: 'addDetail', episodeId: expanded.id, key, text, at })}
          onExploreWithAi={() => openSelection({ kind: 'ai', topic: TOPIC_FOR_KEY[key], seed: key })}
          onClose={closePanel}
        />
      );
    } else if (expanded && selection.kind === 'ai' && !features.ai) {
      panel = (
        <SidePanel
          panelKey="ai-off"
          tone="ai"
          eyebrow={<><span aria-hidden="true">✦</span> AI-assisted reflection</>}
          title={TOPIC_LABEL[selection.topic].panel}
          onClose={closePanel}
        >
          <p className="bw-panel__note">AI exploration is turned off in this version. Your recorded experiences and strategies are all still here.</p>
        </SidePanel>
      );
    } else if (expanded && selection.kind === 'ai') {
      const continueFrom = selection.continueFrom
        ? expanded.savedReflections.find((r) => r.id === selection.continueFrom)
        : undefined;
      panel = (
        <ReflectionPanel
          key={`${selection.topic}:${continueFrom?.id ?? ''}`}
          episode={expanded}
          topic={selection.topic}
          seed={selection.seed}
          continueFrom={continueFrom}
          dismissedQuestions={store.state.dismissed.questions}
          onDismissQuestion={(text) => dispatch({ type: 'dismissQuestion', text })}
          onSave={(reflection, isUpdate) => {
            if (isUpdate) {
              dispatch({ type: 'updateReflection', episodeId: expanded.id, reflectionId: reflection.id, entries: reflection.entries, showAsStar: reflection.showAsStar });
            } else {
              dispatch({ type: 'saveReflection', episodeId: expanded.id, reflection });
            }
            // Show what was saved, in the user's own words.
            openSelection({ kind: 'reflection', id: reflection.id });
          }}
          onClose={closePanel}
        />
      );
    } else if (expanded && selection.kind === 'reflection') {
      const reflection = expanded.savedReflections.find((r) => r.id === selection.id);
      if (reflection) {
        panel = (
          <SavedReflectionPanel
            reflection={reflection}
            aiEnabled={features.ai}
            onKeepReflecting={() => openSelection({ kind: 'ai', topic: reflection.topic, continueFrom: reflection.id })}
            onUpdate={(entries) => dispatch({ type: 'updateReflection', episodeId: expanded.id, reflectionId: reflection.id, entries })}
            onToggleStar={(show) => dispatch({ type: 'updateReflection', episodeId: expanded.id, reflectionId: reflection.id, showAsStar: show })}
            onRemove={() => {
              dispatch({ type: 'removeReflection', episodeId: expanded.id, reflectionId: reflection.id });
              logEvent('reflection_removed', { episodeId: expanded.id, topic: reflection.topic });
              setSelection(null);
              pendingFocus.current = `ai-${reflection.topic}`;
            }}
            onClose={closePanel}
          />
        );
      }
    } else if (expanded && selection.kind === 'strategies') {
      const episodeId = expanded.id;
      panel = (
        <StrategiesPanel
          episode={expanded}
          aiEnabled={features.ai}
          dismissedIdeas={store.state.dismissed.ideas}
          onAdd={(text) => store.addStrategy(episodeId, text)}
          onEdit={(strategyId, text) => dispatch({ type: 'editStrategy', episodeId, strategyId, text })}
          onRemove={(strategy, index) => removeStrategy(episodeId, strategy, index)}
          onHelpful={(strategyId, value) => dispatch({ type: 'setHelpful', episodeId, strategyId, value })}
          onSaveIdea={(text) => store.saveAiIdea(episodeId, text)}
          onDismissIdea={(text) => dispatch({ type: 'dismissIdea', text })}
          onClose={closePanel}
        />
      );
    }
  }

  return (
    <div className="bw-screen bw-maps">
      <div className="bw-header-row" style={{ padding: '20px 0 4px' }}>
        <button type="button" className="bw-back-btn" onClick={onBack} aria-label="Back to home">←</button>
        <h1 className="bw-maps__h1 bw-header-row__title--strong bw-quicksand">My Pain Episode Maps</h1>
      </div>
      <div className="bw-screen--body" style={{ padding: '14px 0 32px', gap: 18 }}>
        <div className="bw-tab-row" role="group" aria-label="View">
          <button type="button" className="bw-tab" data-active={pastView === 'list'} aria-pressed={pastView === 'list'} onClick={onSetList}>List</button>
          <button type="button" className="bw-tab" data-active={pastView === 'constellation'} aria-pressed={pastView === 'constellation'} onClick={onSetConstellation}>Constellation</button>
        </div>

        {pastView === 'list' && (
          <EpisodeListView
            episodes={episodes}
            aiEnabled={features.ai}
            onOpenInConstellation={(id) => { onSetConstellation(); openEpisode(id); }}
            onReflectWithAi={(id) => {
              onSetConstellation();
              setExpandedId(id);
              triggerRef.current = null;
              setSelection({ kind: 'ai', topic: 'feelings' });
            }}
          />
        )}

        {pastView === 'constellation' && (
          episodes.length === 0 ? (
            <div className="bw-empty-state">Your constellation will appear here once you save an episode.</div>
          ) : (
            <>
              <div className="bw-maps__head">
                <div>
                  <h2 className="bw-maps__h2 bw-quicksand" ref={headingRef} tabIndex={-1}>
                    {expanded ? `${expanded.metaphor} · ${shortDate(expanded.createdAt)}` : 'Your constellation'}
                  </h2>
                  <p className="bw-maps__sub">
                    {expanded ? expanded.title : 'Each star is an episode you mapped. Open one to explore it.'}
                  </p>
                </div>
                {expanded && (
                  <button type="button" className="bw-pill-btn" onClick={collapse}>Collapse {expanded.metaphor}</button>
                )}
              </div>

              <div className="bw-maps__stage" data-panel={!!panel}>
                <div className="bw-maps__canvas-col">
                  <ConstellationCanvas
                    episodes={episodes}
                    expanded={expanded}
                    selectedId={selectedId}
                    connections={visibleConnections}
                    highlightedEpisodes={openConnection ? openConnection.episodeIds : []}
                    onOpenEpisode={openEpisode}
                    onSelectNode={onSelectNode}
                    onOpenConnection={(id, t) => openSelection({ kind: 'connection', id }, t)}
                    onCollapse={collapse}
                  />
                  {expanded && (
                    <>
                      <Legend />
                      <NodeChips episode={expanded} selectedId={selectedId} onSelect={onSelectNode} />
                    </>
                  )}
                </div>
                {panel}
              </div>
            </>
          )
        )}

        <button type="button" className="bw-btn-primary bw-maps__new bw-quicksand" onClick={onStartNew}>
          + New Episode
        </button>
      </div>
      {features.researchLogging && <ResearchConsent />}
      {undo && <UndoToast key={undo.message} message={undo.message} onUndo={undo.run} onDone={clearUndo} />}
    </div>
  );
}
