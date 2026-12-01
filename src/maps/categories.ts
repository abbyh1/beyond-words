import type { NodeCategory, RecordedKey, ReflectionTopic } from './model';

/**
 * Single registry for node categories. It drives layout order, colour, line style,
 * the legend and the chip row. Add a category here; nothing else needs rewriting.
 */
export interface CategoryDef {
  id: NodeCategory;
  legendLabel: string;
  legendNote: string;
  /** Connecting line from the episode centre. */
  line: 'solid' | 'dotted';
  /** Shows a ✦ on the node. */
  sparkle: boolean;
  /** Disabled categories are never laid out or shown. */
  enabled: boolean;
  /** Shown in the legend. */
  inLegend: boolean;
}

export const CATEGORIES: Record<NodeCategory, CategoryDef> = {
  metaphor: { id: 'metaphor', legendLabel: 'Metaphor', legendNote: 'the episode centre', line: 'solid', sparkle: false, enabled: true, inLegend: false },
  recorded: { id: 'recorded', legendLabel: 'Recorded experiences', legendNote: 'what you wrote', line: 'solid', sparkle: false, enabled: true, inLegend: true },
  ai: { id: 'ai', legendLabel: 'AI-assisted exploration', legendNote: 'optional, dotted lines', line: 'dotted', sparkle: true, enabled: true, inLegend: true },
  strategy: { id: 'strategy', legendLabel: 'Personal strategies', legendNote: 'what might help you', line: 'solid', sparkle: false, enabled: true, inLegend: true },
  // Reserved for future wearable data (heart rate, skin temperature, movement, muscle activity). No UI yet.
  signals: { id: 'signals', legendLabel: 'Body signals', legendNote: 'from a wearable', line: 'dotted', sparkle: false, enabled: false, inLegend: false },
};

export const enabledCategories = () => Object.values(CATEGORIES).filter((c) => c.enabled && c.inLegend);

export interface RecordedMeta {
  key: RecordedKey;
  label: string;
  step: string;
  stepName: string;
  prompt: string;
  emptyPrompt: string;
}

/** Where each recorded node came from in the toolkit. Wording follows the toolkit screens. */
export const RECORDED_META: Record<RecordedKey, RecordedMeta> = {
  situation: { key: 'situation', label: 'Situation', step: 'Step 2', stepName: 'Place & People', prompt: 'Where did this happen, and what was going on?', emptyPrompt: 'Where were you, and what was happening?' },
  people: { key: 'people', label: 'People', step: 'Step 2', stepName: 'Place & People', prompt: 'Who was around?', emptyPrompt: 'Who was around, if anyone?' },
  feelings: { key: 'feelings', label: 'Feelings', step: 'Step 3', stepName: 'Seeing Through Metaphors', prompt: 'How did you see yourself, your supporters, and how did others see you?', emptyPrompt: 'What came up for you during this episode?' },
  body: { key: 'body', label: 'Physical sensations', step: 'Step 1', stepName: 'Pain Experience', prompt: 'What does this metaphor mean to you?', emptyPrompt: 'How did it feel in your body?' },
  reflection: { key: 'reflection', label: 'My reflection', step: 'Steps 4–5', stepName: 'My Approach · How I Handled It', prompt: 'What approach did you take, and how did you handle it?', emptyPrompt: 'Looking back, what stands out to you?' },
};

export const TOPIC_LABEL: Record<ReflectionTopic, { node: string; panel: string; saved: string }> = {
  feelings: { node: 'Explore feelings', panel: 'Explore my feelings', saved: 'Exploring my feelings' },
  help: { node: 'Explore what helps', panel: 'Explore what might help', saved: 'Exploring what might help' },
  support: { node: 'Explore support', panel: 'Explore my support system', saved: 'Exploring my support system' },
};

export type ClusterNode =
  | { id: string; category: 'recorded'; label: string; key: RecordedKey }
  | { id: string; category: 'ai'; label: string; topic: ReflectionTopic }
  | { id: string; category: 'strategy'; label: string };

/**
 * Nodes around an expanded episode, in clockwise order starting at the left.
 * Recorded experiences sit on the upper arc; exploration and strategies below.
 */
export const CLUSTER_NODES: ClusterNode[] = [
  { id: 'body', category: 'recorded', label: RECORDED_META.body.label, key: 'body' },
  { id: 'situation', category: 'recorded', label: RECORDED_META.situation.label, key: 'situation' },
  { id: 'people', category: 'recorded', label: RECORDED_META.people.label, key: 'people' },
  { id: 'feelings', category: 'recorded', label: RECORDED_META.feelings.label, key: 'feelings' },
  { id: 'reflection', category: 'recorded', label: RECORDED_META.reflection.label, key: 'reflection' },
  { id: 'ai-support', category: 'ai', label: TOPIC_LABEL.support.node, topic: 'support' },
  { id: 'ai-help', category: 'ai', label: TOPIC_LABEL.help.node, topic: 'help' },
  { id: 'strategies', category: 'strategy', label: 'What might help' },
  { id: 'ai-feelings', category: 'ai', label: TOPIC_LABEL.feelings.node, topic: 'feelings' },
];

/** Chip row order: recorded, then AI, then strategies (matches the legend). */
export const CHIP_ORDER: string[] = [
  'situation', 'people', 'feelings', 'body', 'reflection', 'ai-feelings', 'ai-help', 'ai-support', 'strategies',
];

export function nodeAriaLabel(node: ClusterNode): string {
  if (node.category === 'recorded') return `${node.label} — recorded experience`;
  if (node.category === 'ai') return `${TOPIC_LABEL[node.topic].panel} — optional AI-assisted exploration`;
  return `${node.label} — personal strategies`;
}

/** Overview star colours, chosen by metaphor so the same metaphor always looks the same. */
const METAPHOR_HUES: Record<string, number> = {
  cage: 205, storm: 245, fire: 40, 'heavy weight': 160, weight: 160, fog: 260, shadow: 280,
  companion: 180, battle: 15, thief: 320, teacher: 130, signal: 90,
};

export function metaphorHue(metaphor: string): number {
  const key = metaphor.toLowerCase();
  if (METAPHOR_HUES[key] !== undefined) return METAPHOR_HUES[key];
  let h = 0;
  for (let i = 0; i < key.length; i += 1) h = (h * 31 + key.charCodeAt(i)) % 360;
  return h;
}
