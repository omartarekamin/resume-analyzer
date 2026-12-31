# AGENTS.md: Resume Analyzer

## MANDATORY: Read docs before any code

**ALWAYS MUST read these files before generating, writing or editing ANY code:**

- [`docs/CODING_STANDARDS.md`](docs/CODING_STANDARDS.md) — how we write code
- [`docs/TECH_STACK.md`](docs/TECH_STACK.md) — what we use; if the docs disagree, `TECH_STACK.md` wins

Read [`docs/spec.md`](docs/spec.md) as well when the task touches scope, users, requirements, constraints, design or success criteria. Do not generate code until you have read the relevant docs.

## Environment files: DO NOT READ OR EDIT

**Never read, print or edit `.env` files. Use `.env.example` for variable names.**

## Git commits: DO NOT RUN

**Never run `git commit`, `git push` or any other command that creates commits, after finishing a task or at any other time.** Leave all changes uncommitted in the working tree for the user to review and commit.

## Self-updating AGENTS.md (required)

`AGENTS.md` is a living document and you are allowed and required to update it yourself. Update it without waiting for a separate request whenever:

- The user states a new decision, scope change, constraint, limit, flow change or success criterion in a prompt.
- Any file in `docs/` (`intent.md`, `spec.md`, `TECH_STACK.md`, `CODING_STANDARDS.md`) changes in a way that affects the brief, scope, limits, privacy, mandatory reading list or flow diagram.
- A new doc, service, tool or architectural rule is added that agents must know before writing code.

When updating `AGENTS.md`:

- Edit only the affected parts: project brief, scope/limits/privacy bullets, mermaid flow diagram, or the mandatory reading list.
- Keep the mermaid diagram in sync with the real flow (new steps, services, statuses, validation rules, storage or deletion behavior).
- Add any new required document to the "MANDATORY: Read docs before any code" list above.
- Update the relevant file in `docs/` too when the decision makes it out of date, then reflect the same decision in `AGENTS.md`.
- Do this as part of the current task and briefly mention what changed in `AGENTS.md` in your response. Do not ask for permission to keep it up to date.

## Project brief

**Resume Analyzer** is a portfolio/demo web app for job seekers. A user signs up with email and password, uploads a resume (PDF or `.docx`) and pastes a target job description. The backend extracts the resume text, sends the resume and job text to DeepSeek (`deepseek-v4-pro`) and returns structured feedback: an overall score out of 100, an ATS readiness score, scores for Tone & Style, Content, Structure and Skills, plus what works, what to improve, example rewrites and matched/missing keywords. Users can search and filter their past submissions and delete submissions or their account. There are no payments and no adoption target for v1.

- **Repository:** one Git repository at the project root holds everything: `frontend/` (Next.js), `backend/` (Express + TypeScript) and `docs/`. Do not create separate or nested repositories.
- **Frontend structure:** each page keeps its page-specific components in `app/<route>/components/`, and that folder holds only components for its own page. Shared shadcn/ui primitives live in `components/ui/`, and components used by more than one page live in `components/`. Every page route folder must include `loading.tsx` and `error.tsx`; shared route loading/error fallbacks live in `components/`.
- **v1 scope:** English only, pasted job text only, text-based PDFs and `.docx`, search/filter list only (no compare view).
- **Chosen UI direction:** Mock 1 — Aurora Flow (`docs/mockups/mock-1-aurora-flow/`, PNG pages only). The populated dashboard uses a three-column card grid. A complete result has two views of the same result: Overview (resume preview, score summary, ATS snapshot) and Feedback details (all tips, matched and missing keywords, example rewrites). "All feedback" opens Feedback details, "Back to overview" returns, and the active view is held in the URL as `view=overview` (default) or `view=feedback`.
- **Limits:** files up to 20 MB, 100 MiB storage quota per user, uploads limited to 10 per hour per user and 30 per hour per IP, 5 analyses per hour and 20 per day per user, at most 2 concurrent uploads and 2 concurrent analyses per backend process (503 `SERVER_BUSY` when saturated), analyses limited to 75 seconds, target average AI cost under $0.05 per analysis. The AI call stays stateless and tool-free; untrusted resume and job-description text never reaches SDK configuration.
- **Privacy:** users see only their own data; resumes are never logged; deleting a submission removes its stored file and results; deleting an account removes all data and files.
- **Local development:** `docker-compose.dev.yml` runs three services: `frontend` and `backend` (built from `Dockerfile.dev`) and a local Postgres `database` service. The backend exposes public `GET /api/health` (`{ "data": { "status": "ok" } }`), authenticated `POST /api/v1/submissions` for multipart uploads (10 per hour per user and 30 per hour per IP, 100 MiB per-user storage quota, 2 concurrent uploads per process, PDF/`.docx` byte validation, text extraction and private object storage), authenticated `POST /api/v1/submissions/:id/analyze` for DeepSeek analysis (5 per hour and 20 per day per user, 2 concurrent analyses per process, with `AI_PROVIDER=fake` for tests), authenticated `GET /api/v1/submissions` for the dashboard list (JWT verified with `jose` + JWKS, filtered by `sub`, with `q`, `page` and `limit`), authenticated `GET` and `DELETE /api/v1/submissions/:id` for owner-only review details and deletion (the detail endpoint returns stored feedback, keywords and example rewrites for complete submissions), authenticated `GET /api/v1/submissions/:id/file` for owner-only inline resume previews, and authenticated `DELETE /api/v1/account` (deletes the user's storage objects, database rows and Neon Auth user; requires the S3 `AWS_*`/`S3_BUCKET_NAME` settings and server-only `NEON_API_KEY` with `NEON_PROJECT_ID` and `NEON_BRANCH_ID`). Client-side backend calls get a fresh bearer JWT with `authClient.token()` through `frontend/lib/auth/token.ts`, never from cached `authClient.getSession().session.token`, which can be the opaque session token.
- **Checks:** run `npm run check` from the repository root. It runs Prettier and ESLint (recommended TypeScript, React Hooks and accessibility rules, with maximum cyclomatic complexity 15 per function), `tsc`, `gitleaks` (allowing the git-ignored `.env`), unit tests with at least 80% coverage, and Playwright end-to-end tests, and fails if any check fails. `npm run check:quick` runs the same checks without the end-to-end tests. `npm run format` fixes formatting. **Agents must not run `npm run check:quick` at the end of a code change**; run targeted checks instead.
- **Hooks:** the `lefthook` pre-commit hook formats staged files, then runs lint, typecheck and gitleaks (no tests). The OpenCode plugin at `.opencode/plugins/quality-gates/index.ts` blocks edits to `.env` files. It does not run `npm run check:quick` when an agent finishes a turn.

## Project flow

```mermaid
flowchart TD
    U["Job seeker"] -->|"Sign up or log in: email + password"| A["Neon Auth via Next.js proxy"]
    A -->|"Session JWT sent as Bearer token"| F["Next.js frontend"]
    F -->|"Dashboard: GET /api/v1/submissions with Bearer JWT; backend verifies with JWKS and filters by sub; search and pagination"| L{"Submissions exist?"}
    L -->|"No"| E["Empty state inviting first upload"]
    L -->|"Yes"| S["List of submissions by company and job title"]
    E --> N["Enter company, job title, pasted job description; drop or click to upload PDF or .docx via react-dropzone"]
    S --> N
    N -->|"POST /api/v1/submissions"| B["Express backend"]
    B -->|"Verify JWT with jose; derive userId from sub"| B1["Auth + limits: uploads 10/hour per user and 30/hour per IP; 100 MB quota; 2 concurrent uploads (503 when busy)"]
    B1 -->|"Check quota, size <= 20 MB, PDF/.docx signature"| V{"Valid file?"}
    V -->|"No"| X["Clear validation error to user"]
    V -->|"Yes"| T["Extract text: unpdf for PDF, mammoth for .docx"]
    T --> Q{"Meaningful English text?"}
    Q -->|"No: scanned PDF or non-English"| X
    Q -->|"Yes"| ST[("Neon Object Storage: original file")]
    ST --> DB[("Neon Postgres: metadata + status pending")]
    DB --> AN["POST /api/v1/submissions/:id/analyze: 2 concurrent analyses (503 when busy), 5/hour and 20/day per user, status to analyzing"]
    AN -->|"Extracted text only, no files"| AI["DeepSeek deepseek-v4-pro via AI SDK 6: Output.object + Zod, 75s limit"]
    AI -->|"Timeout or invalid output or error"| FAIL["Mark submission failed; user can retry"]
    AI -->|"Valid structured result"| OK["Save scores, tips, keywords; status complete"]
    OK --> R["Results screen: Overview view with resume preview, overall score, five score groups and ATS readiness"]
    R -->|"All feedback"| FD["Feedback details view: all tips, matched and missing keywords, example rewrites"]
    FD -->|"Back to overview"| R
    R --> D{"User action"}
    D -->|"Delete submission"| DEL["Delete stored object + database rows"]
    D -->|"Delete account"| ACC["Delete all user objects, database rows and Neon Auth user"]
```

## Behavioral guidelines

Guidelines to reduce common LLM coding mistakes. Merge with the project-specific rules above as needed.

**Tradeoff:** These guidelines bias toward caution over speed. For trivial tasks, use judgment.

### 1. Think Before Coding

**Don't assume. Don't hide confusion. Surface tradeoffs.**

Before implementing:

- State your assumptions explicitly. If uncertain, ask.
- If multiple interpretations exist, present them - don't pick silently.
- If a simpler approach exists, say so. Push back when warranted.
- If something is unclear, stop. Name what's confusing. Ask.

### 2. Simplicity First

**Minimum code that solves the problem. Nothing speculative.**

- No features beyond what was asked.
- No abstractions for single-use code.
- No "flexibility" or "configurability" that wasn't requested.
- No error handling for impossible scenarios.
- If you write 200 lines and it could be 50, rewrite it.

Ask yourself: "Would a senior engineer say this is overcomplicated?" If yes, simplify.

### 3. Goal-Driven Execution

**Define success criteria. Loop until verified.**

Transform tasks into verifiable goals:

- "Add validation" → "Write tests for invalid inputs, then make them pass"
- "Fix the bug" → "Write a test that reproduces it, then make it pass"
- "Refactor X" → "Ensure tests pass before and after"

For multi-step tasks, state a brief plan:

```
1. [Step] → verify: [check]
2. [Step] → verify: [check]
3. [Step] → verify: [check]
```

Strong success criteria let you loop independently. Weak criteria ("make it work") require constant clarification.
