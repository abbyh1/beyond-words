# Plan: AI-enhanced constellation (My Pain Episode Maps)

Status: **draft, awaiting approval**. Nothing outside this file has changed yet.

## 1. What the repo looks like today

| Concern | Current state |
| --- | --- |
| Framework / build | React 18 + TypeScript (strict), Vite 6. `npm run build` = `tsc && vite build`. |
| Routing | None. `App.tsx` holds a `screen` string state (`'home' \| 'past' \| 'step1'…`). |
| State | Plain `useState` in `App.tsx`, passed down as props. No context or library. |
| Persistence | `localStorage`: `bw_draft` (one `Draft`) and `bw_past` (`Journey[]`, where `Journey = Draft & { id, savedAt }`). Written by `useEffect`s in `App.tsx`. |
| Styling | One global stylesheet, `src/styles/app.css`, BEM-ish `bw-` classes, tokens as CSS custom properties on `:root` (`--bg`, `--surface`, `--accent`…). Sizes in `rem`; `html` font-size scales up at 768/1200px. |
| Fonts | Quicksand (headings, `.bw-quicksand`) and Karla (body), loaded from Google Fonts in `index.html`. |
| Maps page | `src/components/Past.tsx`. List view = simple cards with step dots; Constellation view = `div`s placed on a circle (not buttons, first 6 only, no interaction). |
| Toolkit fields | Step 1 `painMetaphor`, `painNote` · Step 2 `places`, `people`, `placeNote` (+ setup `title`, `context`, `timeOfDay`) · Step 3 `selfLens`, `supportersLens`, `societyLens`, `lensNote` · Step 4 `approach`, `approachNote` · Step 5 `handlingPractices`, `handlingWorked`, `handlingHelped`, `handlingMissing`, `handlingNote` · Step 6 `nextPractices`, `nextFromSelf`, `nextFromSupporters`, `nextFromSystems`, `nextNote`. |
| Tests / lint | None configured. |
| Backend | None. Deployed as static files to GitHub Pages (`.github/workflows/deploy.yml`, `base: '/beyond-words/'`). |

## 2. Files to add or change

I'll keep the existing conventions (default-exported function components, props interfaces above the component, `bw-` class names, no CSS-in-JS). Because this feature adds about 15 components, I'll put them in a subfolder instead of the flat `components/` folder.

### New

```
src/maps/
  model.ts              Episode, RecordedEntry, Strategy, SavedReflection, EpisodeConnection types
  adapter.ts            toEpisode(journey) and helpers (pure)
  store.ts              reducer + actions (pure) and useEpisodeStore() hook (localStorage)
  categories.ts         node-category registry: colour tokens, legend text, line style, enabled flag
  layout.ts             radial layout for overview + expanded cluster (pure, returns px/%, radii)
  connections.ts        local theme detection for Screen 6 (behind a flag)
  questionBank.ts       curated fallback questions and ideas, keyed by topic and metaphor quality
  ai/client.ts          fetch wrapper for POST /api/reflect, with timeout and fallback to questionBank
  ai/validate.ts        output validator: JSON shape, blocklist, "question must end with ?", length
  ai/safety.ts          crisis-language check on user input, before any request is sent
  logging.ts            opt-in research event log (event + ids only)
src/config/features.ts  feature flags (ai, connections, researchLogging) from env vars, with ?flags= override for studies
src/components/maps/
  MapsPage.tsx          replaces the body of Past.tsx (tabs, header, + New Episode)
  ConstellationCanvas.tsx   overview + expanded cluster, star buttons, SVG lines
  Star.tsx              one <button> star
  NodeChips.tsx         accessible chip row mirroring every node
  Legend.tsx
  SidePanel.tsx         shared shell: desktop side panel / mobile bottom sheet, focus management, Escape
  RecordedPanel.tsx     Screens 3 / 3B
  ReflectionPanel.tsx   Screen 4 (AI reflection thread)
  SavedReflectionPanel.tsx  Screen 4B
  StrategiesPanel.tsx   Screen 5
  ConnectionPanel.tsx   Screen 6
  EpisodeListView.tsx   Screen 7
  SupportMessage.tsx    calm, non-AI crisis message (resources from config)
src/styles/maps.css     all new styles, imported from main.tsx next to app.css
server/
  reflect.ts            platform-neutral handler: (body, env) => JSON. Holds prompts and calls validate/safety
  worker.ts             Cloudflare Worker wrapper (see §4)
  devPlugin.ts          Vite dev-server middleware that mounts reflect.ts at /api/reflect locally
tests/                  vitest specs (see §7)
.env.example            documents every env var
```

### Changed

- `src/components/Past.tsx`: becomes a thin wrapper rendering `MapsPage` (so `App.tsx` routing stays as is).
- `src/App.tsx`: minimal. It passes `pastJourneys` to the page as now. The episode store lives in `useEpisodeStore`, so `App.tsx` does not need any new episode logic.
- `src/types.ts`: no changes to `Draft` / `Journey`.
- `src/data/content.ts`: add `METAPHOR_QUALITY` (e.g. cage → "restriction", storm → "unpredictability", fire → "burning", weight → "heaviness") and the toolkit prompt text per recorded key.
- `src/styles/app.css`: only the new tokens are added to `:root` (category colours, constellation gradient, `--accent-primary: #7C5CD6`). The old `.bw-constellation*` rules are removed once nothing uses them.
- `vite.config.ts`: register `devPlugin` in dev only; add a `test` block for Vitest.
- `package.json`: scripts `test`, `test:watch`; dev dependencies (§7).
- `README.md`: new section for running, env vars and flags.

## 3. Data model and how it maps onto existing journeys

The types are exactly as in the brief (`Episode`, `RecordedEntry`, `Strategy`, `SavedReflection`, `EpisodeConnection`, `NodeCategory` with `'signals'` reserved and disabled).

### Storage: non-destructive

- `bw_past` is **never rewritten** by this feature. The toolkit flow and Insights keep reading it unchanged.
- New key `bw_episodes_v1`: `Record<journeyId, Episode>`, plus `bw_connections_v1` and `bw_ai_dismissed_v1` (dismissed question and idea texts, as hashes).
- On load, `useEpisodeStore(pastJourneys)` runs `toEpisode(journey)` for any journey that has no stored episode yet, and stores the result. So journeys saved later (via the existing `saveJourney`) show up automatically. If a journey is deleted from `bw_past`, its episode is hidden; it is not deleted.
- Both List and Constellation read and write through the same `useEpisodeStore` reducer, so an edit in one view appears in the other.

### `toEpisode(journey)` mapping

| Episode field | Source |
| --- | --- |
| `id` | `journey.id` |
| `metaphor` | `painMetaphor` (falls back to "Episode") |
| `metaphorQuality` | `METAPHOR_QUALITY[key]`, else `undefined` (custom metaphors get no quality, so questions use the metaphor word only) |
| `title` | `title` (falls back to "Untitled episode") |
| `createdAt` | `new Date(savedAt).toISOString()` |
| `recorded.situation` (step 2) | `context` + "At {places}." + `placeNote`, joined |
| `recorded.people` (step 2) | `people` joined, + any people custom entries |
| `recorded.feelings` (step 3) | "I saw myself as {selfLens}; my supporters as {supportersLens}; others saw me as {societyLens}." + `lensNote` |
| `recorded.body` (step 1) | `painNote` |
| `recorded.reflection` (steps 4–5) | `approach` + `approachNote` + `handlingNote` |
| `strategies` | each of `nextPractices`, `nextFromSelf`, `nextFromSupporters`, `nextFromSystems`, plus `nextNote` if not empty → `{ source: 'user', helpful: null }` |
| `savedReflections` | `[]` |

Each `RecordedEntry` starts with `history: []` and `additions: []`. An empty composed string gives `response: ''`, and the node still renders with the "add something whenever it feels right" empty state. The composed sentences use the toolkit's own labels and never add interpretation. The adapter is pure and deterministic, so it is easy to test.

**Edit** writes `{ text: old, editedAt }` to `history`, then replaces `response`. **Add more detail** appends to `additions`. Neither touches `bw_past`.

## 4. Where the AI endpoint goes

The site is static on GitHub Pages, so it cannot host the API key. The smallest fit I'd suggest:

- **`server/reflect.ts`**: one platform-neutral handler for `POST /api/reflect`. It holds the system prompts, enforces the request schema, calls the LLM, and runs `validate.ts` on the output.
- **Production:** a **Cloudflare Worker** (`server/worker.ts`, deployed with `wrangler`). It is free tier, has one secret (`ANTHROPIC_API_KEY`), and uses a CORS allowlist for the Pages origin. The client reads its URL from `VITE_REFLECT_URL`.
- **Local dev:** `server/devPlugin.ts` mounts the same handler inside `vite dev` at `/api/reflect`. It reads the key from a non-`VITE_`-prefixed `.env` var, so the key never enters the client bundle.
- **No URL configured, or AI flag off:** the client never makes network calls. All AI-labelled features use the local `questionBank`, so the app works fully with AI disabled. (When AI is off and no bank is wanted, the AI nodes still render but open a short "AI exploration is turned off" panel.)

Request and response follow the brief: `{ mode, topic, metaphor, metaphorQuality, recordedExcerpts, thread, dismissedQuestions }` → `{ question }` / `{ ideas }` / `{ question, theme }`. The client sends only the excerpts relevant to the topic: feelings → feelings + body; help → situation + reflection + existing strategy texts; support → people + feelings.

The guardrails are enforced in code on both sides:

1. **Input safety check** (client, before sending): crisis or self-harm phrases → show `SupportMessage` and send nothing. The same check runs server-side.
2. **Output validation:** strict JSON parse; `question` is one sentence of 200 characters or fewer that ends in "?"; ideas are 1–4 items of 140 characters or fewer. A blocklist rejects diagnostic or prescriptive terms (diagnos-, disorder, depress-, anxiety disorder, mg, dose, medication names list, "you should", "you must", "you feel", "you are suffering"…) and new metaphors (the reply may mention only the user's metaphor). Any failure falls back to the question bank.
3. Requests time out after 8s, then fall back too.

## 5. Feature flags

In `src/config/features.ts`, with build-time defaults from env and an optional `?flags=ai,connections` URL override for study sessions:

| Flag | Env | Default |
| --- | --- | --- |
| `ai` | `VITE_FEATURE_AI` | on (uses the local bank if no endpoint is set) |
| `connections` (Screen 6) | `VITE_FEATURE_CONNECTIONS` | **off** |
| `researchLogging` | `VITE_RESEARCH_LOGGING` | off, and needs an in-app consent toggle too |

Research logging records `{ event, questionId, episodeId, topic, ts }` only, with no free text. At first it goes to `localStorage` with an export button. A remote sink can be added later if the study needs one.

## 6. Layout, accessibility and design notes

- `layout.ts` takes `{ width, height, nodes: {id, category}[] }` and returns centres and radii. Categories are placed in angular sectors ordered by the registry, so a new category (e.g. `signals`) only adds a sector. Node radius clamps between 28px at 360px wide and 44px at 1280px. A final pass checks pairwise distances and shrinks radii if needed. Saved-reflection stars orbit their parent AI node.
- The canvas is HTML `<button>` stars, absolutely positioned over an `aria-hidden` SVG for lines and background dust. Tab order goes stars → chips → panel. Focus moves into the panel on open and returns to the originating star on close. Escape closes the panel first, then collapses the episode.
- Motion: 0.5s staggered scale/opacity, a selection glow, and a panel slide-in. All of it is turned off under `prefers-reduced-motion`.
- Category colours and the canvas gradient use the oklch values from the brief, as tokens. Contrast will be checked with axe in tests. I'll also check `--text-muted` (55% L), which may fail 4.5:1 on cards at small sizes; if so I'll darken it for the new screens only.

## 7. Tests (new setup)

There's no test setup yet, so I'd add these dev dependencies: `vitest`, `jsdom`, `@testing-library/react`, `@testing-library/user-event`, `axe-core`.

- `adapter.test.ts`: full, partial and empty journeys; custom metaphor; strategies from step 6.
- `layout.test.ts`: no overlapping circles at 360 / 768 / 1280 widths, for 1–12 episodes and for the expanded cluster with 0–6 reflection stars.
- `store.test.ts`: edit pushes to history; add detail appends; AI idea only enters `strategies` on save; "Not for me" and dismissed connections are never re-suggested; the remove-strategy undo works.
- `validate.test.ts`: blocklist, the "?" rule, malformed JSON, new-metaphor rejection, crisis detection.
- `maps.a11y.test.tsx`: renders the maps page with sample data and runs axe with no violations (in jsdom, so colour-contrast rules can't run there; I'll check contrast manually in a browser).

## 8. Commit sequence

1. Test setup + `model.ts` + `adapter.ts` + `store.ts` (with tests)
2. Category registry, tokens, `layout.ts` (with tests)
3. Screen 1: overview canvas (replaces the old constellation)
4. Screen 2: expanded episode, chips, legend, collapse
5. Screens 3/3B: `SidePanel` + recorded panel + bottom sheet
6. AI plumbing: question bank, validator, safety, client, flags (no UI)
7. Screens 4/4B: reflection panel + saved-reflection stars
8. Screen 5: strategies panel + undo toast
9. Screen 7: list view on the shared store
10. Server: `reflect.ts`, dev plugin, Worker, `.env.example`
11. Screen 6 behind `connections`, plus research logging
12. README section + a11y pass

After each screen I'll summarise what changed and anything I wasn't sure about.

## 9. Questions for you

1. **Endpoint hosting:** is a Cloudflare Worker OK, or do you prefer Vercel/Netlify functions (which would mean moving off GitHub Pages)? Or should I keep AI local-bank-only for now?
2. **LLM provider and model:** is Anthropic's Claude OK (model set by env var)? Does the IRB or consent text cover sending excerpts to a third party?
3. **Crisis resources:** which region and which services should `SupportMessage` list by default?
4. **Design canvas:** I can't open the Claude Design canvas from here. Please drop the screenshots into `docs/design/` (I'm working from the 10-page PDF until then).
5. **Primary colour:** the brief says `#7C5CD6`, but the app's current `--accent` is `oklch(62% 0.11 280)`. Should the new purple apply to the maps page only, or replace the global accent?
6. **Feelings mapping:** step 3 records metaphor lenses ("Warrior", "Invisible"), not feelings words. Is the composed "I saw myself as…" sentence fine for the Feelings node?
