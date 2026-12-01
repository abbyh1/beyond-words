# Beyond Words

**A self-guided chronic pain journaling toolkit built with React.**

Beyond Words explores how visual mapping, reflection, and storytelling can help people express the lived experience of chronic pain. Developed through NYU's Undergraduate Summer Research Program, the project brings human-computer interaction research into an interactive web application.

## Why Beyond Words?

Pain is personal and can be difficult to put into words. A numerical pain rating captures only part of an experience: it may leave out the circumstances, emotions, care strategies, and meaning surrounding it.

Beyond Words explores a more expressive approach. Its toolkit invites people to describe pain experiences in their own terms and reflect at their own pace, with an emphasis on gentle, nonjudgmental interaction.

## The Toolkit

The project centers on three complementary activities:

- **Visual Pain Episode Map:** Map an experience through a sequence of prompts covering triggers, feelings, the body, care, reflection, and insight.
- **Reflection Card:** Reflect on an episode through guided prompts.
- **Personal Narrative:** Use storytelling to give context and meaning to a pain experience.

These activities are intended to support personal expression rather than require a single, standardized way of describing pain.

## Design Approach

- **Expression over precision:** Make room for subjective experiences, metaphor, and storytelling.
- **Gentle language:** Use prompts that invite reflection without judgment.
- **User choice:** Let people engage with what feels relevant and comfortable.
- **Research-informed interaction:** Translate ideas from HCI and self-tracking research into concrete interface decisions.

## Technology

- **React** — component-based frontend and interactive flows
- **Vite** — development tooling and application build

## Running locally

```bash
npm install
npm run dev          # http://localhost:5173/beyond-words/
npm test             # unit, layout, validator and accessibility tests
npm run build        # typecheck + production build
```

In development, open `/beyond-words/?seed` to replace your saved journeys with the four sample episodes from the design mockups (Cage, Storm, Heavy Weight, Fire). This only works in `npm run dev`.

## My Pain Episode Maps: constellation and optional AI reflection

The maps page has two views over the same data:

- **Constellation**: each saved episode is a star named by its metaphor. Opening one shows its recorded experiences (blue), optional AI-assisted exploration (lavender, dotted lines) and personal strategies (sage). Selecting a node opens a panel beside the canvas, or a bottom sheet on phones.
- **List**: the same episodes, recorded experiences, strategies and saved reflections in expandable cards.

Principles built into the code:

- The person's words come first. Editing keeps earlier wording in a history; "Add more detail" appends a dated note.
- AI is optional and only asks questions. Every question is labelled with its source ("AI-generated question" or "Prepared question"). Nothing is saved unless the person chooses to save it, and AI ideas join their strategies only when they save them.
- If what someone writes suggests they may be in crisis, nothing is sent anywhere and a calm support message is shown instead. Edit the resources in `src/config/support.ts` for your region and ethics approval.

### Data

Saved journeys stay in `localStorage` under `bw_past` and are never rewritten by this page. Each one is turned into an episode by `toEpisode()` (`src/maps/adapter.ts`), and the page keeps its own data under `bw_episodes_v1`, `bw_connections_v1` and `bw_ai_dismissed_v1`.

| Episode node | Comes from |
| --- | --- |
| Situation | Step 2 place, setup context and place note |
| People | Step 2 people |
| Feelings | Step 3 lenses and note |
| Physical sensations | Step 1 metaphor note |
| My reflection | Steps 4–5 approach and notes |
| What might help | Step 6 selections and note |

### Feature flags

Set at build time in `.env.local` (see `.env.example`), or per browser with `?flags=`, for example `?flags=connections` to turn connections on or `?flags=-ai` to turn AI off. The URL choice is remembered in that browser until changed.

| Flag | Env var | Default | What it does |
| --- | --- | --- | --- |
| `ai` | `VITE_FEATURE_AI` | on | AI exploration nodes and panels. Without an endpoint they use the prepared question bank and make no network calls. |
| `connections` | `VITE_FEATURE_CONNECTIONS` | off | Suggests a possible shared theme between two episodes, from the person's own words. |
| `researchLogging` | `VITE_RESEARCH_LOGGING` | off | Shows opt-in research settings. Once the person agrees, events and ids (never their words) are stored in the browser until exported. |

The app works fully with AI off.

### AI endpoint

The model is called only from a server, so the API key never reaches the browser. `server/reflect.ts` handles `POST /api/reflect`: it checks the request, refuses crisis language without calling the model, asks Claude for one question or two ideas as JSON, and runs the same checks as the client (one question ending in "?", no diagnostic, prescriptive, severity or emotion-labelling language, no new metaphors). Anything that fails falls back to the prepared bank.

**Local:** copy `.env.example` to `.env.local` and set `ANTHROPIC_API_KEY` and `VITE_REFLECT_URL=/api/reflect`. `npm run dev` then serves the endpoint itself.

**Production (GitHub Pages + Cloudflare Worker):**

1. In `wrangler.toml`, set `ALLOWED_ORIGINS` to your Pages origin.
2. `npx wrangler secret put ANTHROPIC_API_KEY`
3. `npx wrangler deploy`
4. Build the site with `VITE_REFLECT_URL=https://<your-worker>.workers.dev/api/reflect`. For the GitHub Actions deploy, add it as a repository variable and pass it to the build step.

| Variable | Where | Purpose |
| --- | --- | --- |
| `ANTHROPIC_API_KEY` | server only | API key (Worker secret, or `.env.local` for dev) |
| `REFLECT_MODEL` | server only | Optional model override (default `claude-opus-5-5`) |
| `ALLOWED_ORIGINS` | Worker | Origins allowed to call the endpoint |
| `VITE_REFLECT_URL` | client build | Endpoint URL; empty means prepared questions only |

## My Contribution

I contributed to Beyond Words as an undergraduate researcher and frontend developer during NYU's Summer 2026 Undergraduate Summer Research Program. Working with the research team, I built the React web application and translated toolkit concepts into interactive screens and flows.

My work connected frontend implementation with questions about how a digital tool could support sensitive, personal reflection. The project gave me experience turning open-ended research concepts into a usable prototype while collaborating across research and development.

## Research Context and Credits

Developed through **New York University's Undergraduate Summer Research Program (Summer 2026)**.

- **Faculty advisor:** Graham Dove
- **Project collaborators:** Roya, Anjana, and Abigail Huang
- **Frontend development:** Abigail Huang

## Project Status

Beyond Words is a research prototype exploring expressive approaches to chronic pain journaling. Future directions include refining the application and evaluating its usability with users. The project does not claim demonstrated clinical outcomes.
