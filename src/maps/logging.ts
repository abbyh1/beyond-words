import { features } from '../config/features';

/**
 * Opt-in research log. Records which AI prompts were shown and what the user did with them.
 * Events and ids only: never the user's words or the question text.
 * Logs stay in this browser until exported.
 */
export type ResearchEvent =
  | 'question_shown' | 'question_answered' | 'question_skipped' | 'question_not_fit' | 'question_another'
  | 'reflection_saved' | 'reflection_removed'
  | 'ideas_shown' | 'idea_saved' | 'idea_dismissed'
  | 'connection_shown' | 'connection_confirmed' | 'connection_dismissed' | 'connection_explored'
  | 'crisis_message_shown';

export interface LogEntry {
  event: ResearchEvent;
  ts: string;
  episodeId?: string;
  topic?: string;
  questionId?: string;
  source?: 'ai' | 'bank';
}

const LOG_KEY = 'bw_research_log';
const CONSENT_KEY = 'bw_research_consent';

export function hasConsent(): boolean {
  try { return localStorage.getItem(CONSENT_KEY) === 'yes'; } catch { return false; }
}

export function setConsent(yes: boolean) {
  try { localStorage.setItem(CONSENT_KEY, yes ? 'yes' : 'no'); } catch { /* ignore */ }
}

export function loggingActive(): boolean {
  return features.researchLogging && hasConsent();
}

export function logEvent(event: ResearchEvent, data: Omit<LogEntry, 'event' | 'ts'> = {}) {
  if (!loggingActive()) return;
  try {
    const list = JSON.parse(localStorage.getItem(LOG_KEY) || '[]') as LogEntry[];
    list.push({ event, ts: new Date().toISOString(), ...data });
    localStorage.setItem(LOG_KEY, JSON.stringify(list));
  } catch {
    // Logging must never break the app.
  }
}

export function exportLog(): string {
  try { return localStorage.getItem(LOG_KEY) || '[]'; } catch { return '[]'; }
}

export function clearLog() {
  try { localStorage.removeItem(LOG_KEY); } catch { /* ignore */ }
}
