/**
 * Feature flags. Build-time defaults come from env vars (see .env.example).
 * For study sessions, `?flags=ai,connections,-ai` in the URL turns flags on (name) or off (-name)
 * for that browser; the choice is remembered in localStorage until changed.
 */
export interface Features {
  /** AI-assisted exploration nodes and panels. Without an endpoint they use the local question bank. */
  ai: boolean;
  /** Screen 6: possible connections across episodes. Off by default. */
  connections: boolean;
  /** Opt-in research event log (events and ids only). Also needs in-app consent. */
  researchLogging: boolean;
}

type Env = Record<string, string | boolean | undefined>;

const truthy = (v: unknown, fallback: boolean) => {
  if (v === undefined || v === '') return fallback;
  return v === true || v === 'true' || v === '1' || v === 'on';
};

const OVERRIDE_KEY = 'bw_flags';

export function resolveFeatures(env: Env, search: string, stored: string | null): Features {
  const features: Features = {
    ai: truthy(env.VITE_FEATURE_AI, true),
    connections: truthy(env.VITE_FEATURE_CONNECTIONS, false),
    researchLogging: truthy(env.VITE_RESEARCH_LOGGING, false),
  };
  const apply = (list: string) => list.split(',').map((s) => s.trim()).filter(Boolean).forEach((item) => {
    const off = item.startsWith('-');
    const name = (off ? item.slice(1) : item) as keyof Features;
    if (name in features) features[name] = !off;
  });
  if (stored) apply(stored);
  const fromUrl = new URLSearchParams(search).get('flags');
  if (fromUrl !== null) apply(fromUrl);
  return features;
}

function load(): Features {
  let stored: string | null = null;
  let search = '';
  try {
    search = window.location.search;
    const fromUrl = new URLSearchParams(search).get('flags');
    if (fromUrl !== null) localStorage.setItem(OVERRIDE_KEY, fromUrl);
    stored = localStorage.getItem(OVERRIDE_KEY);
  } catch {
    // Storage unavailable: build defaults only.
  }
  return resolveFeatures(import.meta.env as Env, search, stored);
}

export const features: Features = load();
