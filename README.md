<div align="center">

# Resume Analyzer

**A resume review that shows its work.**

Spec-driven, agent-built, and production-shaped. Upload a resume, paste a target job description, and get structured, evidence-based feedback in under a minute.

[**Try the live app →**](https://resume-analyzer-sigma-neon.vercel.app) · [**Watch the 76-second demo →**](https://drive.google.com/file/d/1cKkXCIAwJUlDkHcpQi2Niv3-LTZCrerx/view?usp=drive_link) · [Architecture](#architecture) · [Harness engineering](#harness-engineering) · [Planning docs](docs/) · [Run locally](#run-it-locally)

[![Live demo](https://img.shields.io/badge/live-resume--analyzer-06D6A0?style=for-the-badge&logo=vercel&logoColor=073B4C)](https://resume-analyzer-sigma-neon.vercel.app)
[![Watch the demo](https://img.shields.io/badge/watch-76--second%20demo-4285F4?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1cKkXCIAwJUlDkHcpQi2Niv3-LTZCrerx/view?usp=drive_link)
[![Next.js](https://img.shields.io/badge/Next.js-16-073B4C?style=for-the-badge&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![Express](https://img.shields.io/badge/Express-5-073B4C?style=for-the-badge&logo=express&logoColor=white)](https://expressjs.com/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Neon](https://img.shields.io/badge/Neon-Postgres%20%7C%20Auth%20%7C%20Storage-06D6A0?style=for-the-badge&logoColor=073B4C)](https://neon.com/)
[![AI SDK](https://img.shields.io/badge/AI%20SDK%206-DeepSeek-118AB2?style=for-the-badge)](https://ai-sdk.dev/)
[![Playwright](https://img.shields.io/badge/Playwright-E2E-2EAD33?style=for-the-badge&logo=playwright&logoColor=white)](https://playwright.dev/)

</div>

> **Demo note:** The API runs on Render's free tier and sleeps after 15 minutes without traffic. The first request can take about a minute to wake. The analysis call itself is capped at 75 seconds.

**Prefer to watch first?** The [76-second demo video](https://drive.google.com/file/d/1cKkXCIAwJUlDkHcpQi2Niv3-LTZCrerx/view?usp=drive_link) walks through sign-up, uploading a mock resume against a real job description, the generated review, feedback details, dashboard search, and account controls.

## What it does

Resume Analyzer compares a PDF or `.docx` resume with a pasted job description and returns a review that is specific to that role:

- **Overall score out of 100** plus five scored groups: ATS readiness, Tone & Style, Content, Structure, and Skills.
- **What works and what to improve** for every group, with an icon and text label so status is never conveyed by colour alone.
- **Matched and missing keywords** pulled from the job description and resume.
- **Example rewrites** that use placeholders such as `[number]` instead of inventing experience, employers, dates, or metrics.
- **A private resume preview** beside the feedback: native PDF viewing and sanitised `.docx` rendering, streamed through the backend rather than a public bucket URL.

Users can create an account, browse a three-column dashboard, search by company or job title, reopen past results, delete individual submissions, or delete their account and every associated file and row.

**The boundaries are part of the product:** English only, text-based PDFs and `.docx` up to 20 MB, a 100 MiB storage quota per user, ten uploads per hour per user and thirty per hour per IP, five analyses per hour and twenty per day per user, and no OCR in v1. At most two uploads and two analyses run concurrently per backend process; saturated requests get a `503` with `Retry-After`. Scanned PDFs and non-English resumes are rejected before any model call.

## Architecture

```mermaid
flowchart LR
    U["Job seeker"] --> F["Next.js 16<br/>Vercel"]
    F -->|"same-origin auth proxy"| NA["Neon Auth<br/>Managed Better Auth"]
    F -->|"Bearer JWT + multipart"| API["Express 5 API<br/>Render"]
    API -->|"JWKS · EdDSA"| NA
    API --> DB[("Neon Postgres<br/>Drizzle ORM")]
    API --> S3[("Neon Object Storage<br/>private bucket")]
    API -->|"text only · Output.object"| AI["DeepSeek deepseek-v4-pro<br/>via AI SDK 6"]
```

The backend is the only component that talks to the model, the database, and object storage. The browser never sees an API key, a storage key, or another user's record.

**Request lifecycle**

1. **Upload.** Verify the JWT, validate the multipart fields, check the file extension, MIME type, byte signature, and size, then extract and normalise text with `unpdf` or `mammoth`. Reject unreadable, non-English, or overlong resumes. Store the original under a server-generated `<userId>/<uuid>.<ext>` key, then insert a `pending` row.
2. **Analyze.** Move the row from `pending` or `failed` to `analyzing` with a conditional update, apply per-user hourly and daily limits, download the original, and re-extract its text. Send only text to `deepseek-v4-pro` through AI SDK 6 with `Output.object`, a Zod schema, and a 75-second abort signal.
3. **Commit or recover.** Validate the model output again and save the result plus `complete` in one short transaction. Timeout, invalid output, provider error, and extraction failure become typed failure codes on a `failed` row the user can retry. A row left in `analyzing` for more than two minutes, or interrupted by a deploy, is marked `failed` with `interrupted`.
4. **Read and delete.** Every query is filtered by the verified JWT `sub`. Another user's record returns `404`, not `403`. Deleting a submission removes and verifies the storage object before deleting rows; deleting an account removes all stored objects, all database rows, then the Neon Auth user, stopping safely if a step fails.

## Engineering decisions worth a review

| Decision                                | How it is implemented                                                                                                                                                                                                                                                                                                                                        | Why it matters                                                                                                                              |
| --------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Structured AI output, not parsed prose  | `generateText` + `Output.object({ schema })`, followed by a second `safeParse` before persistence                                                                                                                                                                                                                                                            | The UI can trust its types; invalid model output is a handled failure, never half-saved state                                               |
| Resumes and job descriptions are data   | The system prompt declares both as untrusted and the user message wraps them in labelled tags; only extracted text reaches the model                                                                                                                                                                                                                         | Limits prompt injection and keeps files, filenames, and account data out of the prompt                                                      |
| The client never supplies a user ID     | The frontend fetches a fresh JWT with `authClient.token()`; the backend verifies it with `jose` against Neon Auth's JWKS using EdDSA and derives `userId` from `sub`                                                                                                                                                                                         | Avoids the cached-session trap where `session.token` can be an opaque token instead of a JWT                                                |
| Ownership by construction               | All reads and writes filter by the authenticated `userId`; object keys are prefixed with the user ID; previews stream through the API                                                                                                                                                                                                                        | No public bucket URLs, no existence leaks, no cross-user access                                                                             |
| A job has an explicit state machine     | `pending → analyzing → complete` or `failed`; conditional transitions prevent double analysis; no transaction is held during model or storage calls                                                                                                                                                                                                          | Concurrent requests cannot analyze the same submission twice, and UI states are never ambiguous                                             |
| Deletion is verified, not assumed       | Storage list/delete/list-again check, then database rows; account deletion follows objects → rows → auth user                                                                                                                                                                                                                                                | Neon object deletion is soft on the branch, so the app explicitly verifies that files are gone                                              |
| Cost and abuse controls are first-class | Analysis limits run per user after auth; uploads are limited per user and per IP with a 100 MiB storage quota checked under a per-user lock; process-wide concurrency gates cap uploads and analyses at two each; logs capture model, duration, token usage, prompt version, and estimated cost but never prompts, resume text, job descriptions, or results | Protects the demo key and shared storage from farming, exhaustion, and privacy leaks while keeping the $0.05 average cost target measurable |
| The AI boundary is testable             | `AI_PROVIDER=fake` returns a fixed schema-valid result; startup refuses fake mode when `NODE_ENV=production`                                                                                                                                                                                                                                                 | Unit tests, E2E tests, and CI never call a paid model or need a model secret                                                                |

## Planning first: intent → spec → build

The app was specified before it was generated. The documents are part of the deliverable, not an afterthought:

| Artifact                                                               | What it owns                                                                                                                                                  |
| ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [`docs/intent.md`](docs/intent.md)                                     | The problem, users, constraints, explicit out-of-scope list, and success criteria                                                                             |
| [`docs/spec.md`](docs/spec.md)                                         | Functional requirements, data model and indexes, API contracts, error taxonomy, prompt and result schema, UI states, security rules, and verification targets |
| [`docs/TECH_STACK.md`](docs/TECH_STACK.md)                             | Chosen stack, supporting libraries, hosting limits, auth flow across origins, and storage rules                                                               |
| [`docs/CODING_STANDARDS.md`](docs/CODING_STANDARDS.md)                 | Module boundaries, TypeScript rules, security and logging rules, testing requirements, and definition of done                                                 |
| [`docs/mockups/mock-1-aurora-flow/`](docs/mockups/mock-1-aurora-flow/) | Seven PNG design references for the selected **Mock 1 — Aurora Flow** direction                                                                               |
| [`AGENTS.md`](AGENTS.md)                                               | The living contract for AI coding agents: mandatory reading, project flow, limits, privacy, and working rules                                                 |

Planning fixed the contracts before implementation: a full API error taxonomy, upload handling order, prompt versioning, state transitions, stale-row recovery, and measurable targets such as 80% independent tip agreement, a PDF/`.docx` score gap of at most 5 points, and an average AI cost under $0.05. The 80% unit-test coverage floor is enforced in code through Vitest thresholds. The Aurora Flow design tokens (Sea Green, Marigold, Coral, Cerulean, Raspberry, Midnight), typography choices, 360 px minimum layout, and non-colour status cues were also settled before the UI was built.

|                                                                      Dashboard                                                                      |                                                                     Overview                                                                     |                                                                     Feedback details                                                                     |
| :-------------------------------------------------------------------------------------------------------------------------------------------------: | :----------------------------------------------------------------------------------------------------------------------------------------------: | :------------------------------------------------------------------------------------------------------------------------------------------------------: |
| [![Dashboard design reference](docs/mockups/mock-1-aurora-flow/07-dashboard-reviews.png)](docs/mockups/mock-1-aurora-flow/07-dashboard-reviews.png) | [![Overview design reference](docs/mockups/mock-1-aurora-flow/05-results-overview.png)](docs/mockups/mock-1-aurora-flow/05-results-overview.png) | [![Feedback details design reference](docs/mockups/mock-1-aurora-flow/06-results-feedback.png)](docs/mockups/mock-1-aurora-flow/06-results-feedback.png) |

<sub>Design references from the selected Aurora Flow direction, not screenshots of the live app. The deployed UI follows these layouts.</sub>

## Harness engineering

The least deterministic part of an AI product is the model. The harness is everything around it.

I treated the coding agent as a fast teammate with no context and no memory: give it a constitution, the right references, scoped tools, hard boundaries, and a feedback loop it cannot negotiate with. The goal was not "let the agent write code." The goal was to make correct changes the path of least resistance.

```text
intent → spec → tech stack → coding standards → AGENTS.md
                                                 │
                                                 ▼
          plan → agent edits → targeted checks → human review → commit
                   ▲                                         │
                   └────── docs + AGENTS.md stay in sync ────┘
```

| Harness layer         | Artifact in this repo                                                                  | What it does                                                                                                                                                   |
| --------------------- | -------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Constitution**      | [`AGENTS.md`](AGENTS.md)                                                               | Forces agents to read the docs before coding and carries scope, privacy rules, limits, the live flow diagram, and commit rules into every session              |
| **Procedural memory** | [`.opencode/skills/`](.opencode/skills/)                                               | Domain playbooks loaded on demand: AI SDK 6, Neon and Neon Postgres, shadcn/ui, React performance, and Playwright CLI                                          |
| **Tools**             | [`opencode.json`](opencode.json)                                                       | Connects the Neon MCP server to the agent workspace for project-scoped branch, schema, and query work; Playwright CLI covers browser inspection                |
| **Policy hooks**      | [`.opencode/plugins/quality-gates/index.ts`](.opencode/plugins/quality-gates/index.ts) | Intercepts `edit`, `write`, `patch`, and `shell` calls before execution and blocks any operation targeting `.env` files, while leaving `.env.example` editable |
| **Local hooks**       | [`lefthook.yml`](lefthook.yml)                                                         | Pre-commit: format staged files, lint, typecheck, and run `gitleaks`                                                                                           |
| **Verification loop** | [`scripts/check.mjs`](scripts/check.mjs)                                               | One root command runs Prettier, ESLint, `tsc`, `gitleaks`, coverage-gated unit tests, and Playwright E2E                                                       |
| **CI**                | [`.github/workflows/ci.yml`](.github/workflows/ci.yml)                                 | On pull requests and `main`: quick checks, unit tests, backend build, frontend build — with placeholder auth values and no model secrets                       |
| **Test double**       | `AI_PROVIDER=fake` in [`backend/src/services/model.ts`](backend/src/services/model.ts) | Gives tests a stable structured result, and production startup rejects the fake provider                                                                       |
| **Human loop**        | Small commits, review before merge, agents never commit                                | The agent accelerates the work; the human keeps ownership and decides what ships                                                                               |

**Guardrails that actually bite**

- An agent cannot edit a `.env` file through the editor, patch tool, or shell; the plugin rejects the call before it runs.
- Secrets are scanned twice: on every commit by `lefthook` and in the full verification run by `gitleaks`.
- Tests cannot accidentally reach DeepSeek. They run against the fake provider, and `NODE_ENV=production` with `AI_PROVIDER=fake` fails fast at startup.
- "Done" is executable, not a claim: strict TypeScript with `noUncheckedIndexedAccess`, ESLint complexity capped at 15, accessibility and React Hooks rules, and 80% coverage thresholds for lines, functions, branches, and statements.
- Documentation stays alive. When a decision or flow changes, `AGENTS.md` and the relevant `docs/` file are required to change with it.
- Architecture rules have names: route → controller → service → database; services never receive `req` or `res`; environment parsed once with Zod; the frontend mirrors backend schemas and changes them in the same pull request.

### Quality gates

| Command               | What it runs                                                                                                                                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run check`       | Prettier check, ESLint, TypeScript, `gitleaks`, frontend and backend Vitest suites with coverage thresholds, and Playwright E2E smoke tests |
| `npm run check:quick` | The same checks without Playwright E2E                                                                                                      |
| `npm run format`      | Prettier writes for both apps                                                                                                               |
| `npm run test`        | Frontend and backend unit tests with coverage                                                                                               |
| `npm run test:e2e`    | Playwright auth smoke tests against the Next.js dev server                                                                                  |

The CI workflow runs on every pull request and push to `main`. It installs `gitleaks` with a checksum check, runs the quick checks, runs the unit tests, and builds both apps. The frontend build gets placeholder auth values and a generated cookie secret; no real model, database, or storage credentials are supplied. Real-model quality and parity checks are deliberately separate from CI.

## Reviewer's map

If you have ten minutes, these are the files that show how the system thinks:

| File                                                                                                                                                                | What to look for                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| [`docs/spec.md`](docs/spec.md)                                                                                                                                      | Requirements, data model, API contracts, error taxonomy, prompt rules, and verification targets                                            |
| [`AGENTS.md`](AGENTS.md)                                                                                                                                            | The agent constitution and the flow diagram kept in sync with the implementation                                                           |
| [`.opencode/plugins/quality-gates/index.ts`](.opencode/plugins/quality-gates/index.ts)                                                                              | A small policy hook that blocks secret-file edits at tool-call time                                                                        |
| [`backend/src/middleware/concurrency.ts`](backend/src/middleware/concurrency.ts) and [`backend/src/middleware/rate-limit.ts`](backend/src/middleware/rate-limit.ts) | Per-user and per-IP upload limits, process-wide upload/analysis concurrency gates, and `503 SERVER_BUSY` handling                          |
| [`backend/src/services/submissions.ts`](backend/src/services/submissions.ts)                                                                                        | Ownership-scoped listing, the storage quota check, the analysis state machine, conditional transitions, stale recovery, and deletion order |
| [`backend/src/services/model.ts`](backend/src/services/model.ts)                                                                                                    | Structured output, timeout classification, cost logging, schema validation, and the fake provider                                          |
| [`backend/src/services/resume.ts`](backend/src/services/resume.ts)                                                                                                  | Byte-level file validation and rejection of scans, non-English text, and oversized text                                                    |
| [`backend/src/services/storage.ts`](backend/src/services/storage.ts)                                                                                                | Private object keys, verified deletion, and account-wide cleanup                                                                           |
| [`frontend/lib/api-client.ts`](frontend/lib/api-client.ts) and [`frontend/lib/auth/token.ts`](frontend/lib/auth/token.ts)                                           | The typed API boundary and fresh-JWT token handling                                                                                        |

## Run it locally

**Prerequisites:** Node.js 24 (what CI uses), npm, and a Neon project with Auth, Postgres, and Object Storage. A DeepSeek API key is needed for real analyses; Docker is optional.

```bash
# 1. Install dependencies
npm ci
npm --prefix frontend ci
npm --prefix backend ci

# 2. Configure — never commit .env files
#    Copy frontend/.env.example -> frontend/.env
#    Copy backend/.env.example  -> backend/.env
#    Fill in the Neon, auth, storage, and DeepSeek values.

# 3. Apply database migrations (uses DATABASE_URL_UNPOOLED)
npm --prefix backend run db:migrate

# 4. Start each app in its own terminal
npm --prefix backend run dev      # http://localhost:4000
npm --prefix frontend run dev     # http://localhost:3000
```

Prefer containers? `docker compose -f docker-compose.dev.yml up --build` starts the frontend, backend, and a local Postgres 16 service. Compose supplies the local database URLs; add your Neon Auth, storage, and AI values to the git-ignored `.env` files.

To explore the UI without a DeepSeek key, set `AI_PROVIDER=fake` in `backend/.env`. It returns a fixed schema-valid result and is rejected when `NODE_ENV=production`. See [`backend/.env.example`](backend/.env.example) and [`frontend/.env.example`](frontend/.env.example) for every variable name.

## Project layout

```text
.
├── frontend/              Next.js App Router app, Playwright E2E, Vitest tests
├── backend/               Express API, Drizzle schema and migrations, AI/storage services
├── docs/                  intent, spec, tech stack, coding standards, mockups
├── .opencode/             skills/ playbooks and the quality-gates plugin
├── .github/workflows/     CI pipeline
├── AGENTS.md              agent contract: mandatory reading, flow, rules
├── docker-compose.dev.yml frontend + backend + local Postgres
├── lefthook.yml           pre-commit format, lint, typecheck, secret scan
└── scripts/check.mjs      root verification runner
```

## Deliberate trade-offs

- **Single backend instance for v1.** The in-memory rate-limit store, per-user upload locks, process-wide concurrency gates (two uploads and two analyses), startup recovery of interrupted analyses, and stale-row rule assume one instance. Scaling out means moving extraction and analysis to a worker/queue, moving rate limits to a shared store, and introducing explicit job ownership.
- **Free-tier hosting.** Render sleeps after inactivity, and Vercel Hobby is non-commercial. Both are accepted for a portfolio demo and must be revisited before a real launch.
- **Small language and file surface.** No OCR, no URL import, no side-by-side comparison, and no payments. Rejecting scans and non-English resumes explicitly is more honest than silently producing bad analysis.

If this moved past v1, the next steps would be recording the 20-resume real-model evaluation, expanding Playwright from auth smoke tests to the full upload-to-delete flow on a Neon test branch, and moving the in-process limiter and concurrency gates to shared storage plus a worker queue.

---

<div align="center">

**Live app:** [resume-analyzer-sigma-neon.vercel.app](https://resume-analyzer-sigma-neon.vercel.app)

_The product is live. The engineering is in the repo._

</div>
