# Coding Guidelines: Resume Analyzer

For developers and AI agents. `TECH_STACK.md` says **what** we use; this file says **how** we write it. If they disagree, `TECH_STACK.md` wins. All docs live in `docs/`.

## 1. Principles

- Write the simplest code that meets the spec. No features or abstractions "for later".
- One module, one job. If a file passes about 300 lines, consider splitting it.
- Validate at every boundary: requests, environment, AI output, API responses.
- Fail loudly in code and politely to users.
- Add a dependency only if `TECH_STACK.md` lists it or the change is approved.

## 2. TypeScript

- `strict: true` and `noUncheckedIndexedAccess: true`.
- No `any`. Use `unknown` and narrow it. Avoid `as` and `!`; if unavoidable, explain why.
- Infer types from Zod and Drizzle (`z.infer`, `$inferSelect`) instead of writing them twice.
- Prefer named exports, except where Next.js requires a default export.
- Use `async`/`await`. No floating promises.
- Use string unions, not `enum`: `'pending' | 'analyzing' | 'complete' | 'failed'`.

## 3. Naming and style

| Item                       | Convention       | Example               |
| -------------------------- | ---------------- | --------------------- |
| Files and folders          | kebab-case       | `score-card.tsx`      |
| React components and types | PascalCase       | `ScoreCard`           |
| Variables and functions    | camelCase        | `getSubmission`       |
| Hooks                      | `use` prefix     | `useSubmission`       |
| Constants                  | UPPER_SNAKE_CASE | `MAX_FILE_BYTES`      |
| DB tables and columns      | snake_case       | `submissions.user_id` |

ESLint and Prettier are configured in both apps and must pass before merge. ESLint enforces the recommended TypeScript, React Hooks and accessibility rules, plus a maximum cyclomatic complexity of 15 per function. Unit tests must keep at least 80% coverage. From the repository root, `npm run check` runs Prettier, ESLint, `tsc`, `gitleaks`, coverage tests and Playwright E2E; `npm run check:quick` skips E2E; `npm run format` fixes formatting. GitHub Actions CI runs typecheck, lint, unit tests and build on every pull request, with no real model calls. Comments explain why, not what.

## 4. Frontend (Next.js)

```
frontend/
  app/          routes, layouts, loading and error files; each page keeps its own components in app/<route>/components/
  components/   shared UI primitives (ui/) and components used by more than one page
  lib/          API client, auth client, schemas, utils
  hooks/
```

**Components**

- Keep page-specific components in a `components/` folder inside the page's route folder (`app/<route>/components/`). That folder holds only components for its own page. Shared primitives live in `components/ui/`; components used by more than one page live in `components/`.
- Every page route folder must include `loading.tsx` and `error.tsx`. `error.tsx` is a Client Component and offers a reset action. Route loading and error UI stays simple and page-appropriate; shared fallback UI lives in `components/`.
- Use the App Router. Server Components by default; add `'use client'` only for state, effects or browser APIs, as low in the tree as possible.
- `params`, `searchParams`, `cookies()` and `headers()` are async. Await them.
- Do not fetch in `useEffect` when a Server Component can do it. In a Server Component, get the session from the server auth instance (`auth.getSession()`); in a Client Component, use `authClient.getSession()`. Client fetching goes through one hook per resource.
- Every data view handles loading, empty, error and success states.
- Sign-up and login use email/password only, with no email-verification step. Provide a self-serve "Delete account" action in account settings that requires confirmation.

**API calls**

- All backend calls go through `lib/api-client.ts`, which takes the JWT from `getAccessToken()` (`lib/auth/token.ts`, which calls `authClient.token()` on the client; the server uses `auth.token()`), adds it as the bearer token, and parses the response with Zod. Do not use `authClient.getSession()` for the bearer token: cached session responses return the opaque session token instead of a JWT.
- The backend derives the user ID from the verified token's `sub` claim. The frontend never sends a user ID.
- Get the token from `getSession()` when the request is made. Never store it in `localStorage`.
- Only public values use `NEXT_PUBLIC_`.

**UI**

- Use shadcn/ui first. Style with Tailwind and theme tokens, not hard-coded colors.
- The resume upload field uses `react-dropzone` (drag-and-drop or click to upload), accepting one PDF or `.docx` up to 20 MB. Show the selected file with remove/replace actions and keep it keyboard accessible.
- Use semantic HTML, labelled inputs, keyboard access and visible focus.
- Never show score status by color alone; add text or an icon.
- Layouts work from 360 px wide upward.
- Never use `dangerouslySetInnerHTML` with user or AI content. Treat `.docx` previews as untrusted and remove unsafe links.

## 5. Backend (Express)

```
backend/src/
  routes/        paths and middleware only
  controllers/   read request, call service, send response
  services/      business logic, AI, storage
  db/            schema, queries, migrations
  middleware/    auth, upload, rate limit, errors
  schemas/       Zod schemas
  lib/           logger, AppError and small helpers
  config/        validated environment
```

**Structure**

- Flow is route → controller → service → database. Services never receive `req` or `res`.
- Parse environment variables once, with Zod, at startup. Do not read `process.env` elsewhere.
- Validate body, params and query with Zod before use.
- Uploads enforce the per-user storage quota before extraction and object storage. Serialize same-user uploads so concurrent requests cannot race past the quota check.
- Use one central error handler. Throw typed errors such as `AppError(status, code, message)`.

**API**

- Prefix routes with `/api/v1` and use plural nouns: `/api/v1/submissions`.
- Success: `{ "data": ... }`. Error: `{ "error": { "code", "message" } }`.
- `POST /api/v1/submissions/:id/analyze` does the work inside the request and returns the final result. The client shows "Analyzing" while awaiting it, and reads `GET /api/v1/submissions/:id` after a reload or on a poll.
- The analyze endpoint accepts each user's requests up to 5 per hour and 20 per day; excess requests return a clear error without calling the model.
- `DELETE /api/v1/account` deletes the authenticated user's account, all submissions, stored files and results.
- Paginate lists. Never return stack traces or database errors.
- Job descriptions are accepted as pasted text only; there is no URL import endpoint.
- Request schemas live in `backend/src/schemas`. The frontend mirrors response schemas in `lib/schemas.ts`. Change both in the same pull request.

## 6. Database

- Every query on user data filters by the authenticated `userId`. Never accept a user ID from the client.
- Return `404`, not `403`, for another user's record.
- Change the schema only through Drizzle migrations. Never edit an applied migration.
- Index foreign keys and columns used for filtering or sorting.
- Use transactions for related writes. Never hold one open during a model or storage call.
- Deleting a submission deletes its storage object and its database rows. Deleting an account deletes all of the user's storage objects, database rows and the Neon Auth user. Never rely on database cascades alone to delete stored files.

## 7. Files and AI

- Generate storage keys on the server: `<userId>/<uuid>.<ext>`. The original filename is metadata only.
- If saving metadata fails after an upload, delete the object.
- Keep prompts and the result schema in their own files, with a version saved on each result.
- Put instructions in the system prompt. The resume and job description are data, never instructions. Keep the AI call stateless and tool-free; do not add server-side tools, URL fetching, or RAG without isolating untrusted content.
- Extract text from PDFs with `unpdf` and from `.docx` with `mammoth` (`extractRawText`), then send only the extracted text to `deepseek-v4-pro`. Never send binary files or file parts to the model.
- Reject PDFs with no meaningful extracted text (scanned or image-only) with a clear message and without calling the model. OCR is out of scope for v1.
- Reject non-English resumes with a clear message that only English is supported. Arabic is planned for v2.
- Schema scores are integers from 0 to 100.
- Set the 75-second limit with `abortSignal: AbortSignal.timeout(75_000)`.
- A row is stale when its status is `analyzing` and `analyzing_started_at` is older than 2 minutes (the 75-second limit plus margin). On read, mark only stale rows as `failed`, so a poll cannot cancel a live analysis. On startup, mark all `analyzing` rows as `failed`; this is safe while the backend runs a single instance.
- Move to `analyzing` with a conditional update, so one submission cannot be analyzed twice at once.
- Log model, duration, token usage and estimated cost, never prompts or results. Keep the average cost under $0.05 per analysis.

## 8. Security and logging

- Every route requires auth except the health check.
- Rate limiting is keyed by user ID and runs after auth. The analyze endpoint allows 5 analyses per hour and 20 per day per user. Uploads allow 10 per hour per user and 30 per hour per IP.
- Each user has a 100 MiB storage quota checked before extraction and storage under a per-user upload lock. Process-wide concurrency gates allow at most two uploads and two analyses at once; saturated requests return `503 SERVER_BUSY`. Move extraction and analysis to a worker/queue before scaling past one backend instance.
- CORS allows the configured frontend origin only, never `*`.
- Never commit secrets. Keep `.env.example` up to date with empty values, including `DEEPSEEK_API_KEY`.
- Logs go through `lib/logger.ts`, a small wrapper around `console.log(JSON.stringify(...))`. No logging library is needed.
- Middleware generates a request ID for every request, and every log line carries it. Never log tokens, file contents, extracted resume text, job descriptions or signed URLs.
- Resumes and results are kept until the user deletes them or deletes their account. Do not add automatic expiry in v1.
- To delete a submission or account, delete the stored objects and then the database rows; verify the objects are gone.

## 9. Testing

| Level      | Tool       | Covers                                                                     |
| ---------- | ---------- | -------------------------------------------------------------------------- |
| Unit       | Vitest     | Services, schemas, file checks, extraction, helpers                        |
| End-to-end | Playwright | Sign-up, login, upload, results, search, delete submission, delete account |

- Name tests by behavior: `rejects a renamed zip as docx`.
- Automated tests mock the model through a test-only provider. The analyze service gets its model from `services/model.ts`: when `AI_PROVIDER=fake`, it returns a fixed structured result instead of calling DeepSeek. The app refuses to start with `AI_PROVIDER=fake` when `NODE_ENV=production`. Playwright runs the backend with `AI_PROVIDER=fake`.
- Real-model quality and parity checks run separately, against `deepseek-v4-pro`, and are never part of CI.
- Accuracy and honesty checks use 20 anonymized resumes (owner-collected real resumes with permission plus a few public samples). The owner and developer independently review the tips, discuss disagreements, and record the agreement rate (target 80% or higher) and PDF/`.docx` score gap (target 5 points or less).
- CI runs typecheck, lint, unit tests and build on every pull request, with no real model calls. Playwright E2E runs against the Neon test branch.
- Test on a Neon test branch, never production.
- Every bug fix includes a test that failed before the fix.
- Always test that one user cannot read or delete another's data, and that deleting an account removes its files and data.

## 10. Git and definition of done

- Short branches: `feat/…`, `fix/…`, `chore/…`. Conventional Commits.
- Small pull requests with one purpose, reviewed by a human before merge.

A change is done when:

- [ ] It meets the spec.
- [ ] `npm run check` and the build pass locally and in CI.
- [ ] Errors and empty states are handled.
- [ ] No secrets or personal data appear in code or logs.
- [ ] Docs and `.env.example` are updated.
