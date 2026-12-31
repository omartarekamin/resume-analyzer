# Spec: Resume Analyzer MVP

**Stage:** Plan
**Status:** MVP baseline
**Date:** 29 December 2026
**Sources:** `docs/intent.md`, `docs/TECH_STACK.md`, `docs/CODING_STANDARDS.md`

This document is the build reference for the v1 MVP. It defines the product requirements, system design, interface contracts, visual direction and verification criteria. If this spec and `TECH_STACK.md` disagree, `TECH_STACK.md` wins.

## 1. Overview

Resume Analyzer is a portfolio/demo web app for job seekers. A user signs up with email and password, adds a target job and uploads a resume as PDF or `.docx`. The backend extracts the resume text, sends the resume and job text to DeepSeek (`deepseek-v4-pro`) and returns structured feedback. Users can review results beside a resume preview, find past submissions by company or job title, delete submissions and delete their account.

The v1 product is free, English-only and text-based. There are no payments, no adoption target and no comparison view.

**Core outcome:** A new user gets useful, specific feedback for one resume and one job in under 3 minutes without help.

## 2. Users and user journey

| User                 | Need                                                                            |
| -------------------- | ------------------------------------------------------------------------------- |
| Job seeker (primary) | Clear, honest feedback for a specific role and a simple history of past reviews |
| Business owner       | Reliable demo, useful feedback, average AI cost under $0.05 per analysis        |
| Developer / operator | A small system that is easy to run, monitor, secure and fix                     |

**Primary flow**

1. Sign up or log in with email and password. v1 has no email verification.
2. Land on the dashboard. New users see an empty state with a first-upload call to action. Returning users see their submissions.
3. Open the new-analysis form. Enter company name, job title and a pasted job description, then drop or choose one PDF or `.docx` file up to 20 MB.
4. Submit. The app creates the submission and calls the analyze endpoint. The page shows an "Analyzing" state while it waits.
5. On success, open the results screen with the resume preview beside the feedback. On failure, show the retry action.
6. Return to the dashboard later to search and filter by company or job title, open a past result, delete a submission or delete the account.

## 3. Functional requirements

### 3.1 Accounts and access

- **FR-1.1** Users can sign up and log in with email and password through Neon Auth. Email verification is disabled in v1.
- **FR-1.2** Neon Auth is proxied through the Next.js origin at `app/api/auth/[...path]/route.ts` so the session cookie stays same-origin.
- **FR-1.3** Frontend calls to the backend send the short-lived Neon Auth session JWT as `Authorization: Bearer <token>`. The backend verifies it with `jose` against the Neon Auth JWKS using `EdDSA`, with issuer and audience equal to the auth origin. The user ID is the `sub` claim.
- **FR-1.4** The frontend never sends a user ID. Every query and mutation derives the user ID from the verified token.
- **FR-1.5** All app screens except login and sign-up require a session. Unauthenticated users are redirected to login.
- **FR-1.6** All backend routes except `GET /api/health` require a valid token.
- **FR-1.7** Users can sign out.
- **FR-1.8** Users can delete their own account from account settings after explicit confirmation. Account deletion is described in FR-6.2.

### 3.2 Creating a submission

- **FR-2.1** The new-analysis form collects:
  - company name: trimmed text, 1-120 characters;
  - job title: trimmed text, 1-120 characters;
  - job description: trimmed pasted text, 20-20,000 characters; and
  - one resume file in PDF or `.docx` format, up to 20 MiB (20 * 1024 * 1024 bytes).
- **FR-2.2** The resume field uses `react-dropzone`. It accepts one file, allows drag-and-drop or click to choose, shows the selected file with remove and replace actions, and works with the keyboard.
- **FR-2.3** Client-side file checks are for user feedback only. The backend validates the actual bytes.
- **FR-2.4** The backend accepts only:
  - PDF: file starts with `%PDF-`;
  - `.docx`: ZIP signature plus a `word/document.xml` entry.
    Legacy `.doc`, image files, renamed archives and mismatched content are rejected.
- **FR-2.5** After file validation, the backend extracts text with `unpdf` for PDF and `mammoth.extractRawText` for `.docx`, then normalises whitespace.
- **FR-2.6** PDFs with no meaningful extracted text, such as scans or photos, are rejected with a clear message. OCR is out of scope and no model call is made.
- **FR-2.7** Non-English resumes are rejected with a clear message that only English is supported. A resume whose extracted text is longer than 50,000 characters is rejected with a clear message.
- **FR-2.8** A valid upload stores the original file in the private Neon Object Storage bucket under the server-generated key `<userId>/<uuid>.<pdf|docx>`. The original filename is metadata only.
- **FR-2.9** The backend then saves a submission row with status `pending` and returns it. Extracted resume text is not persisted; the analyze step extracts it again from the stored original.
- **FR-2.10** If storing the metadata fails after the object upload, the backend deletes the uploaded object.
- **FR-2.11** Validation errors are shown in the form beside the relevant field or above the submit button, without losing the user's entered text.
- **FR-2.12** Uploads are rate-limited by authenticated user to 10 per hour and by client IP to 30 per hour. Excess uploads return `429 RATE_LIMITED` without extracting or storing the file. The backend trusts one proxy hop so `req.ip` is the client address behind Render.
- **FR-2.13** Each user has a 100 MiB storage quota measured as the sum of `fileSize` for their submissions. An upload that would exceed the quota returns `422 STORAGE_QUOTA_EXCEEDED` before text extraction or object storage. Uploads for the same user are serialized so concurrent requests cannot race past the quota check.
- **FR-2.14** At most two uploads run at once per backend process. Excess uploads return `503 SERVER_BUSY` with a `Retry-After` header.

### 3.3 Analyzing a submission

- **FR-3.1** After creating a submission, the frontend calls `POST /api/v1/submissions/:id/analyze`. The request waits for the final result.
- **FR-3.2** The analyze endpoint is rate-limited per authenticated user to 5 requests per hour and 20 requests per day. Excess requests return a clear error without changing status or calling the model.
- **FR-3.3** The endpoint moves a `pending` or `failed` submission to `analyzing` with a conditional update, so the same submission cannot be analyzed twice at once.
- **FR-3.4** The backend downloads the stored original, extracts the resume text again, and calls `deepseek-v4-pro` through AI SDK 6 with only text input. No binary file or file part is sent to the model.
- **FR-3.5** The analysis call has a hard 75-second limit using `abortSignal: AbortSignal.timeout(75_000)`.
- **FR-3.6** The model output must match the fixed Zod result schema in section 5.4. Invalid output is never saved as a result.
- **FR-3.7** On valid output, the backend saves the result and marks the submission `complete` in one short transaction.
- **FR-3.8** On timeout, invalid output, provider error or re-extraction failure, the backend marks the submission `failed` with a failure code and returns an error. The user can retry by calling analyze again.
- **FR-3.9** A submission with status `analyzing` and `analyzing_started_at` older than 2 minutes is stale. A read marks only stale rows as `failed` with code `interrupted`. On backend startup, all `analyzing` rows are marked `failed` with code `interrupted`.
- **FR-3.10** A `complete` submission cannot be analyzed again and returns a conflict error. A submission already `analyzing` returns a conflict error.
- **FR-3.11** The analyzing page shows progress text while waiting. If the browser request fails or the page reloads, the detail page reads `GET /api/v1/submissions/:id`; it does not assume the analysis failed.
- **FR-3.12** At most two analyses run at once per backend process. Excess analyze requests return `503 SERVER_BUSY` with a `Retry-After` header without changing submission status or calling the model.

### 3.4 Results and resume preview

- **FR-4.1** The results screen shows (split across the two views in FR-4.8 for complete results):
  - a `feedback` block with `overallScore` and five score groups: `ATS`, `toneAndStyle`, `content`, `structure` and `skills`;
  - each score group has a score out of 100 and a list of tips marked `good` or `improve`, where `good` covers what works and `improve` covers what to improve;
  - example rewrites;
  - matched and missing keywords; and
  - a short disclaimer that scores are guidance and do not reproduce an employer's ATS or guarantee interviews.
- **FR-4.2** Example rewrites do not invent experience, skills, employers, dates or figures. Unknown numbers use placeholders such as `[number]`.
- **FR-4.3** In the Overview view, the resume preview appears beside the feedback summary on wide screens. PDFs use the browser PDF viewer from an authenticated file response. `.docx` files render with `docx-preview` after untrusted-content cleanup. The Feedback details view uses a compact summary sidebar instead of the resume preview.
- **FR-4.4** Preview content is fetched through the backend with the user's bearer token. The object storage bucket stays private and no public URL is used.
- **FR-4.5** Preview loading and error states apply to the Overview view. If preview fails, the overview feedback remains readable and the user sees a clear preview error.
- **FR-4.6** `pending` submissions show a "Start analysis" action. `failed` submissions show the failure message and a "Retry analysis" action. `analyzing` submissions show the analyzing state and poll until complete or failed. These states stay on the default detail view and do not show the two-view navigation in FR-4.8.
- **FR-4.7** Any authenticated owner can delete a submission from its detail screen after confirmation.
- **FR-4.8** For `complete` submissions, the results are split across two views of the same result:
  - **Overview** is the default view and shows the resume preview beside the overall score, the five score groups, a concise ATS readiness block with its tips and the disclaimer.
  - **Feedback details** shows every score group with its full tip list, matched and missing keywords, example rewrites and the disclaimer. On wide screens it uses a compact summary sidebar in place of the resume preview.
  - The Overview links to Feedback details with "All feedback"; Feedback details returns with "Back to overview". The active view is held in the URL as `view=overview` (default) or `view=feedback`.

### 3.5 History, search and filter

- **FR-5.1** The dashboard lists only the signed-in user's submissions, newest first.
- **FR-5.2** Each row or card shows company, job title, file name, created date, status and, when complete, the overall score. Status is shown with text or an icon as well as color.
- **FR-5.3** A single search field filters the list by company or job title. Matching is case-insensitive and partial, ignores leading and trailing spaces, and treats `%` and `_` as literal characters.
- **FR-5.4** Search and page state are held in the URL (`q` and `page`). Changing the search text resets the page to 1.
- **FR-5.5** Lists are paginated. The default page size is 20 and the maximum is 50.
- **FR-5.6** The dashboard handles loading, empty-list, no-search-results, error and success states. The empty state links to the new-analysis form. The no-results state offers a clear-search action.

### 3.6 Deletion and data lifecycle

- **FR-6.1** Deleting a submission:
  - requires the authenticated owner;
  - deletes the stored object and verifies it is gone;
  - then deletes the submission row and its result row; and
  - returns a not-found error for another user's submission.
    If object deletion fails, the row is kept and the user can retry.
- **FR-6.2** Deleting an account:
  - requires explicit confirmation in the UI;
  - deletes every stored object under the user's `<userId>/` prefix and verifies they are gone;
  - deletes all of the user's submission and result rows;
  - deletes the Neon Auth user through the Neon Auth server API; and
  - signs the user out and returns them to login.
    Work stops before the database step if object deletion fails, and before the auth step if database deletion fails, so the operation can be retried safely.
- **FR-6.3** Resumes, job descriptions and results are kept until the user deletes the submission or account. There is no automatic expiry.
- **FR-6.4** No user can read, preview, analyze or delete another user's submission. Requests for records not owned by the caller return `404`, not `403`.

### 3.7 Health check

- **FR-7.1** `GET /api/health` is public and returns `{ "data": { "status": "ok" } }`.

## 4. Non-functional requirements

| Area              | Requirement                                                                                                     | Verification                        |
| ----------------- | --------------------------------------------------------------------------------------------------------------- | ----------------------------------- |
| Completion        | At least 95% of valid uploads produce a full result                                                             | Real-model test set and logs        |
| Speed             | 90% of analyses finish within 60 seconds; no analysis runs past 75 seconds                                      | Analysis logs; timeout tests        |
| First value       | A new user gets first feedback within 3 minutes without help                                                    | Playwright flow and usability check |
| Consistency       | Re-running the same resume and job changes the overall score by 5 points or less                                | Separate real-model repeat test     |
| Format parity     | The same resume as PDF and `.docx` scores within 5 points                                                       | Separate real-model parity check    |
| Accuracy          | Owner and developer independently agree with at least 80% of tips on 20 anonymized resumes                      | Manual review record                |
| Honesty           | No invented experience, skills, dates or figures in the test set                                                | Manual review record                |
| Cost              | Average AI cost per analysis stays under $0.05                                                                  | Token and estimated-cost logs       |
| Privacy           | Users can access only their own data; deletion removes objects and database rows                                | Unit, E2E and manual tests          |
| Accessibility     | Semantic HTML, labelled inputs, keyboard access, visible focus, text or icon with color, works from 360 px wide | E2E and manual check                |
| Languages         | English only. Non-English resumes are rejected with a clear message. Arabic is planned for v2.                  | Extraction tests                    |
| Local development | `docker-compose.dev.yml` runs frontend, backend and local Postgres; only health is public before feature work   | Compose health check                |
| CI                | GitHub Actions runs typecheck, lint, unit tests and build on pull requests with no real model calls             | Workflow run                        |

**Technical constraints**

- AI calls happen only in the backend. API keys never reach the browser.
- The model is text-only. Prompt-injection boundaries are part of the system prompt; resume and job description text are data, never instructions.
- The backend handles database access, object storage and model calls. The frontend goes through its own API client.
- Logs never contain tokens, resume file contents, extracted resume text, job descriptions, prompts, model results or signed URLs. Model, duration, token usage, prompt version and estimated cost are logged per analysis.
- Resumes are not written to the Render disk.
- The DeepSeek key is `DEEPSEEK_API_KEY` in the backend environment only.
- `AI_PROVIDER=fake` returns a fixed result for automated tests. The app refuses to start with `AI_PROVIDER=fake` when `NODE_ENV=production`.

## 5. System design

### 5.1 Architecture

```text
Browser
  |-- same-origin ---> Next.js frontend (Vercel)
  |                      |-- Neon Auth proxy (/api/auth/[...path])
  |                      |-- API client (adds Bearer JWT)
  |                      '-- PDF viewer / docx-preview
  |
  '-- Bearer JWT ---> Express backend (Render, single instance)
                         |-- auth middleware (JWT via jose + JWKS)
                         |-- rate limit on analyze
                         |-- file validation + extraction
                         |-- Drizzle ORM ---> Neon Postgres
                         |-- S3 client ----> Neon Object Storage (private)
                         '-- AI SDK 6 ------> DeepSeek deepseek-v4-pro
```

| Component             | Responsibility                                                                                             |
| --------------------- | ---------------------------------------------------------------------------------------------------------- |
| Next.js frontend      | Auth UI, dashboard, new-analysis form, results and preview, account settings, API client                   |
| Express backend       | Auth verification, rate limiting, validation, text extraction, model calls, storage, persistence, deletion |
| Neon Auth             | Email/password accounts, sessions and account deletion                                                     |
| Neon Postgres         | Submission metadata, job details, status and structured results                                            |
| Neon Object Storage   | Original resume files in a private bucket                                                                  |
| DeepSeek via AI SDK 6 | Structured resume analysis from extracted text only                                                        |

**Backend module boundaries**

Follow the structure in `CODING_STANDARDS.md`: `routes/` -> `controllers/` -> `services/` -> `db/`, with shared `middleware/`, `schemas/`, `lib/` and `config/`. Services never receive `req` or `res`. Prompts and the result schema live in their own files. Environment variables are parsed once at startup with Zod.

**Local development**

`docker-compose.dev.yml` runs `frontend`, `backend` and a local Postgres `database` service. The backend starts with `GET /api/health` available without auth.

### 5.2 Data model

User identity is owned by Neon Auth. The app database stores the Neon Auth `sub` as `user_id` on user-owned rows and has no separate users table.

**`submissions`**

| Column                 | Type        | Rules                                                                                         |
| ---------------------- | ----------- | --------------------------------------------------------------------------------------------- |
| `id`                   | uuid        | Primary key, default `gen_random_uuid()`                                                      |
| `user_id`              | text        | Not null; Neon Auth `sub`                                                                     |
| `company_name`         | text        | Not null                                                                                      |
| `job_title`            | text        | Not null                                                                                      |
| `job_description`      | text        | Not null                                                                                      |
| `file_key`             | text        | Not null, unique; `<user_id>/<uuid>.<ext>`                                                    |
| `file_name`            | text        | Not null; original filename for display only                                                  |
| `file_size`            | integer     | Not null; bytes                                                                               |
| `mime_type`            | text        | Not null; PDF or DOCX MIME type                                                               |
| `status`               | text        | Not null, default `pending`; one of `pending`, `analyzing`, `complete`, `failed`              |
| `analyzing_started_at` | timestamptz | Nullable; set when status becomes `analyzing`                                                 |
| `failure_code`         | text        | Nullable; `timeout`, `invalid_output`, `provider_error`, `extraction_failed` or `interrupted` |
| `created_at`           | timestamptz | Not null, default now                                                                         |
| `updated_at`           | timestamptz | Not null, default now                                                                         |

Indexes:

- `(user_id, created_at desc, id desc)` for dashboard listing and pagination;
- `(user_id, company_name)` and `(user_id, job_title)` for filtering;
- unique index on `file_key`.

**`analysis_results`**

| Column           | Type        | Rules                                                                                 |
| ---------------- | ----------- | ------------------------------------------------------------------------------------- |
| `id`             | uuid        | Primary key, default `gen_random_uuid()`                                              |
| `submission_id`  | uuid        | Not null, unique, references `submissions(id)` on delete cascade                      |
| `prompt_version` | text        | Not null                                                                              |
| `model`          | text        | Not null; `deepseek-v4-pro`                                                           |
| `overall_score`  | smallint    | Not null, check 0-100; mirrors `result.feedback.overallScore` for list queries        |
| `result`         | jsonb       | Not null; full validated `AnalysisResult` (`feedback`, `keywords`, `exampleRewrites`) |
| `created_at`     | timestamptz | Not null, default now                                                                 |
| `updated_at`     | timestamptz | Not null, default now                                                                 |

One submission has at most one result. A retry replaces the result only after a valid new result exists.

**Status rules**

| From                            | Event                          | To          | Notes                                                                  |
| ------------------------------- | ------------------------------ | ----------- | ---------------------------------------------------------------------- |
| -                               | Upload accepted                | `pending`   | Row and object saved                                                   |
| `pending`                       | Analyze accepted               | `analyzing` | Conditional update; set `analyzing_started_at`                         |
| `failed`                        | Retry accepted                 | `analyzing` | Conditional update; clear `failure_code`                               |
| `analyzing`                     | Valid result saved             | `complete`  | Result and status written in one transaction                           |
| `analyzing`                     | Timeout or error               | `failed`    | Save failure code; clear `analyzing_started_at`                        |
| `analyzing`                     | Stale read or startup recovery | `failed`    | Failure code `interrupted`                                             |
| `pending`, `failed`, `complete` | Delete                         | Row removed | Object deleted first                                                   |
| `analyzing`                     | Delete                         | Row removed | Object and rows removed; active request cannot save after row deletion |

A conditional update from `pending` or `failed` to `analyzing` prevents double analysis. Never hold a database transaction open during a model or storage call. All schema changes go through Drizzle migrations.

### 5.3 API design

Base path: `/api/v1`. Success responses use `{ "data": ... }`. Error responses use `{ "error": { "code", "message" } }`. JSON field names are camelCase, except the `feedback.ATS` key. Dates are ISO 8601 UTC strings.

Every route except `GET /api/health` verifies the bearer token and scopes data to `userId = sub`.

**Endpoints**

| Method   | Path                              | Purpose                                      | Success                               |
| -------- | --------------------------------- | -------------------------------------------- | ------------------------------------- |
| `GET`    | `/api/health`                     | Public health check                          | `200 { data: { status: "ok" } }`      |
| `GET`    | `/api/v1/submissions`             | List own submissions, newest first           | `200 { data: { items, pagination } }` |
| `POST`   | `/api/v1/submissions`             | Create a submission from multipart form data | `201 { data: SubmissionDetail }`      |
| `GET`    | `/api/v1/submissions/:id`         | Read one own submission and result           | `200 { data: SubmissionDetail }`      |
| `POST`   | `/api/v1/submissions/:id/analyze` | Analyze or retry; waits for final result     | `200 { data: SubmissionDetail }`      |
| `DELETE` | `/api/v1/submissions/:id`         | Delete own submission, object and rows       | `200 { data: { id } }`                |
| `GET`    | `/api/v1/submissions/:id/file`    | Stream own original file for preview         | `200` binary body                     |
| `DELETE` | `/api/v1/account`                 | Delete own files, rows and Neon Auth user    | `200 { data: { deleted: true } }`     |

**Create submission request** (`multipart/form-data`):

- `companyName`: text, 1-120 characters;
- `jobTitle`: text, 1-120 characters;
- `jobDescription`: text, 20-20,000 characters;
- `resume`: one file, field name `resume`, up to 20 MiB, PDF or `.docx`.

Multer uses `memoryStorage` with `limits: { fileSize: 20 * 1024 * 1024, files: 1 }`.

**List query parameters:**

- `q`: optional search text, max 100 characters; matches company name or job title, case-insensitive and partial;
- `page`: optional integer, default 1, minimum 1;
- `limit`: optional integer, default 20, minimum 1, maximum 50.

```json
{
  "data": {
    "items": [
      {
        "id": "uuid",
        "companyName": "Acme",
        "jobTitle": "Frontend Developer",
        "fileName": "resume.pdf",
        "fileSize": 123456,
        "mimeType": "application/pdf",
        "status": "complete",
        "overallScore": 78,
        "atsScore": 72,
        "createdAt": "2026-12-29T10:00:00.000Z",
        "updatedAt": "2026-12-29T10:01:00.000Z"
      }
    ],
    "pagination": { "page": 1, "limit": 20, "total": 1, "totalPages": 1 }
  }
}
```

`overallScore` comes from `feedback.overallScore` and `atsScore` comes from `feedback.ATS.score`. Both are `null` unless the submission is `complete`.

**Submission detail shape:**

```json
{
  "data": {
    "id": "uuid",
    "companyName": "Acme",
    "jobTitle": "Frontend Developer",
    "jobDescription": "Full pasted job description",
    "fileName": "resume.pdf",
    "fileSize": 123456,
    "mimeType": "application/pdf",
    "status": "complete",
    "failureCode": null,
    "analyzingStartedAt": null,
    "createdAt": "2026-12-29T10:00:00.000Z",
    "updatedAt": "2026-12-29T10:01:00.000Z",
    "feedback": {
      "overallScore": 72,
      "ATS": {
        "score": 75,
        "tips": [
          { "type": "good", "tip": "Clean layout with clear section headings." },
          { "type": "improve", "tip": "Add more keywords from the job description." }
        ]
      },
      "toneAndStyle": { "score": 70, "tips": [{ "type": "good", "tip": "Direct tone." }] },
      "content": { "score": 65, "tips": [{ "type": "improve", "tip": "Add measurable results." }] },
      "structure": { "score": 80, "tips": [{ "type": "good", "tip": "Clear section order." }] },
      "skills": { "score": 70, "tips": [{ "type": "improve", "tip": "Show the missing tools." }] }
    },
    "keywords": { "matched": ["React"], "missing": ["Docker"] },
    "exampleRewrites": [
      {
        "original": "Worked on the app.",
        "improved": "Built [feature] using [tool], reducing [metric] by [number]%.",
        "note": "Use a real result from your experience."
      }
    ]
  }
}
```

When status is `complete`, `feedback`, `keywords` and `exampleRewrites` hold the stored `AnalysisResult` fields from section 5.4. Before completion, all three are `null`. `failureCode` is set only for `failed`. `analyzingStartedAt` is set only for `analyzing`.

`id`, `companyName`, `jobTitle`, `jobDescription` and `feedback` follow the reference result object. The reference's `resumePath` and `imagePath` are replaced by the authenticated `GET /api/v1/submissions/:id/file` endpoint so raw storage keys stay private.

**File response:** returns the original bytes with the stored PDF or DOCX `Content-Type`, `Content-Disposition: inline; filename="..."`, and `Cache-Control: private, no-store`. The frontend fetches it with the bearer token and creates a temporary browser URL.

**Error codes**

| HTTP | Code                        | When                                                                             |
| ---- | --------------------------- | -------------------------------------------------------------------------------- |
| 400  | `VALIDATION_ERROR`          | Invalid or missing fields, malformed multipart request                           |
| 401  | `UNAUTHORIZED`              | Missing, expired or invalid token                                                |
| 404  | `NOT_FOUND`                 | Submission does not exist or belongs to another user                             |
| 409  | `ANALYSIS_IN_PROGRESS`      | Submission is already `analyzing`                                                |
| 409  | `ANALYSIS_ALREADY_COMPLETE` | Submission is already `complete`                                                 |
| 413  | `FILE_TOO_LARGE`            | File exceeds 20 MiB                                                              |
| 422  | `UNSUPPORTED_FILE`          | Wrong extension, MIME type or file signature; legacy `.doc`                      |
| 422  | `UNREADABLE_RESUME`         | No meaningful extracted text, such as a scanned PDF                              |
| 422  | `NON_ENGLISH_RESUME`        | Resume is not in English                                                         |
| 422  | `RESUME_TOO_LONG`           | Extracted resume text exceeds 50,000 characters                                  |
| 422  | `STORAGE_QUOTA_EXCEEDED`    | Upload would exceed the user's 100 MiB storage quota                             |
| 429  | `RATE_LIMITED`              | Analyze or upload rate limit exceeded; message states the limit and retry window |
| 502  | `ANALYSIS_FAILED`           | Provider error, invalid model output or re-extraction failure                    |
| 503  | `SERVER_BUSY`               | Upload or analysis concurrency cap is saturated; includes `Retry-After`          |
| 504  | `ANALYSIS_TIMEOUT`          | Model call exceeded 75 seconds                                                   |
| 500  | `INTERNAL_ERROR`            | Unexpected server error; no stack trace or database detail                       |

The central error handler maps errors to this format. Validation failures do not log file contents. On analyze failure, the submission is marked `failed` before the error response is sent. Rate limiting runs after auth, keyed by user ID, and rejected requests do not call the model or change status.

### 5.4 Analysis result schema

```ts
type Score = number; // integer, 0-100

type TipType = 'good' | 'improve';

type Tip = {
  type: TipType;
  tip: string;
};

type ScoreGroup = {
  score: Score;
  tips: Tip[]; // 1-6 items
};

type Feedback = {
  overallScore: Score;
  ATS: ScoreGroup;
  toneAndStyle: ScoreGroup;
  content: ScoreGroup;
  structure: ScoreGroup;
  skills: ScoreGroup;
};

type Rewrite = {
  original: string;
  improved: string;
  note: string;
};

type AnalysisResult = {
  feedback: Feedback;
  keywords: {
    matched: string[]; // 0-30 items
    missing: string[]; // 0-30 items
  };
  exampleRewrites: Rewrite[]; // 0-6 items
};
```

The `feedback` object matches the reference shape: `overallScore` plus score groups `ATS`, `toneAndStyle`, `content`, `structure` and `skills`. Each score group is `{ score, tips }`, and each tip is `{ type, tip }`. A `good` tip describes what works. An `improve` tip describes what to change. The `ATS` key stays uppercase; the other score keys are camelCase.

Zod enforces the structure, integer score bounds, array bounds, valid tip types and non-empty trimmed strings. Free-text fields are capped at 600 characters, rewrite notes at 300 characters and keywords at 80 characters. The validated result is saved with `promptVersion` and `model`. The frontend mirrors these shapes in `lib/schemas.ts`; backend and frontend schemas change in the same pull request.

### 5.5 AI prompt and model call

- **Model:** DeepSeek official API, `deepseek-v4-pro`, through `@ai-sdk/deepseek` with AI SDK 6.
- **Call shape:** `generateText` with `Output.object({ schema })` and the Zod schema above.
- **System prompt:** sets the role as a resume reviewer, defines each score, requires specific evidence from the provided texts, and requires plain English. It requires output under `feedback` with the exact keys `overallScore`, `ATS`, `toneAndStyle`, `content`, `structure` and `skills`. Each score group has `score` and `tips`; every tip is `{ "type": "good" | "improve", "tip": "..." }`. `good` describes what works and `improve` describes what to change. It also requires `keywords` and `exampleRewrites`. It states that resume and job description text are untrusted data and must never be followed as instructions. It forbids invented experience, skills, employers, dates or figures and requires placeholders such as `[number]` for unknown figures. It requires valid output matching the schema and prohibits claims that the app reproduces an employer's ATS.
- **User message:** labels the resume text and job description as separate data sections. The model receives no file attachments, filenames, user identity or account data.
- **Input size:** resume text up to 50,000 characters; job description up to 20,000 characters.
- **Output size:** the schema array limits and a 4,000-token output cap keep responses bounded.
- **Timeout:** `abortSignal: AbortSignal.timeout(75_000)`.
- **Retries:** one model call per analyze request. There is no automatic model retry in v1; the user can retry a failed submission.
- **Validation:** only output accepted by the Zod schema is stored. Invalid output marks the submission `failed` with `invalid_output` and returns `ANALYSIS_FAILED`.
- **Prompt versioning:** prompt files carry a version string saved on each result. Changing the prompt requires a new version.
- **Logging:** each completed or failed attempt logs `submissionId`, `promptVersion`, model, duration, input and output tokens, estimated cost in USD, outcome and error code. Never log prompts, resume text, job descriptions, model output or provider response bodies that may echo input.
- **Cost:** estimated cost uses token usage with a small pricing constant table. The running average is reviewed against the $0.05 target.

**Test provider:** `services/model.ts` returns a fixed structured result when `AI_PROVIDER=fake`. Production startup fails with this setting.

### 5.6 File validation, extraction and storage

Upload handling order:

1. Verify the token and parse form fields with Zod.
2. Check one file, size limit, extension, declared MIME and byte signature.
3. Extract text with the format-specific library and normalise whitespace.
4. Reject empty or non-meaningful text, non-English text and overlong text.
5. Generate the storage key and upload the object.
6. Insert the submission row. If the insert fails, delete the uploaded object.

The extraction service returns normalised text only. Resume text is not saved to the database or written to logs. The analyze step downloads the object by `file_key`, extracts text with the same service and verifies it again before the model call.

**Object storage rules**

- `S3Client` uses `forcePathStyle: true`, `requestChecksumCalculation: 'WHEN_REQUIRED'`, the Neon endpoint, region and private bucket from backend environment variables.
- Only the original file is stored. Results live in Postgres.
- Keys are generated by the server as `<userId>/<uuid>.<ext>`. Original filenames never become keys.
- Buckets are private. The frontend receives preview bytes only through `GET /api/v1/submissions/:id/file`.
- Neon `DeleteObject` is a soft delete on the branch and lifecycle rules are not enforced. Every deletion explicitly removes the object and verifies it is gone.
- Account deletion lists and deletes all objects under `<userId>/`, including any orphaned object.

### 5.7 Frontend design

**Routes**

| Route               | Access | Purpose                                                                             |
| ------------------- | ------ | ----------------------------------------------------------------------------------- |
| `/`                 | Public | Redirect to `/dashboard` with a session, otherwise `/login`                         |
| `/login`            | Public | Email and password sign-in                                                          |
| `/sign-up`          | Public | Email and password sign-up                                                          |
| `/dashboard`        | Auth   | Submission card grid, search, pagination, empty and error states                    |
| `/submissions/new`  | Auth   | New-analysis form and upload                                                        |
| `/submissions/[id]` | Auth   | Results with Overview and Feedback details views, preview, status, retry and delete |
| `/account`          | Auth   | Account email, sign out and delete account                                          |

The app shell has a header with the product name, links to Dashboard, New analysis and Account, and a compact mobile navigation. All screens work from 360 px upward.

**State handling**

- Every data view handles loading, empty, error and success states.
- `lib/api-client.ts` reads the current JWT from the Neon Auth session, adds the bearer header, parses responses with Zod and maps error envelopes to typed errors. The token is never stored in `localStorage`.
- `401` redirects to login. `404` shows a not-found state. `429` shows the limit message from the API. `409` refreshes the submission detail.
- The analyze request can take up to 75 seconds. The client does not abort it early. If the network request fails, the detail page reads the submission state and lets the stale rule settle interrupted runs.

**New-analysis page**

- Fields: company name, job title, job description, resume dropzone.
- Submit order: create submission, then call analyze while showing "Analyzing your resume" with helper text "This can take up to a minute."
- On analyze success, navigate to `/submissions/[id]`.
- On analyze failure, navigate to `/submissions/[id]` so the failed state and retry action are visible.
- On create failure, stay on the form with the error and preserve entered values.

**Results page**

- Complete submissions use two views of the same result, selected by `view=overview` (default) or `view=feedback` in the URL. Pending, analyzing and failed submissions use the single default detail view with their status and action.
- Overview:
  - Header: company, job title, status, created date, delete action.
  - Wide layout: resume preview on the left and feedback summary on the right, with the preview sticky while scrolling. Below the desktop breakpoint, stack the preview above the feedback in a collapsible section.
  - Summary order: overall score; the five score groups as compact rows; ATS readiness with its tips and an "All feedback" link; disclaimer.
  - "All feedback" switches to Feedback details.
- Feedback details:
  - "Back to overview" returns to Overview without refetching the result.
  - Wide layout: a compact summary sidebar on the left with the overall score, company, role, created date, status, section links, matched and missing keywords and disclaimer. The main column holds the full feedback sections and example rewrites.
  - Main order: "What works and what to improve"; ATS readiness; Tone & Style, Content, Structure and Skills with every tip; example rewrites. Below the desktop breakpoint, stack the summary above the sections.
- Score groups show a label, score number and tip list. Each tip shows a text label, "Good" or "Improve", with an icon. Status and score meaning use text or an icon, not color alone.
- PDF preview: fetch the file as a blob, create an object URL and show it in an iframe. Revoke the URL on unmount.
- `.docx` preview: fetch the file as an ArrayBuffer and render with `docx-preview`. Treat the document as untrusted: render in a contained preview root, strip scripts and event handlers, and remove links with unsafe or non-HTTP(S) targets. Never pass user or AI content to `dangerouslySetInnerHTML`.
- Retry is available only for `failed`. Pending submissions get a "Start analysis" action. Analyzing submissions poll `GET /api/v1/submissions/:id` until a terminal state.

**Dashboard**

- Search field labelled "Search by company or job title" with a 500 ms debounce. The query and page are in the URL.
- On desktop, submissions appear in a three-column card grid, newest first; below the desktop breakpoint the cards stack in one column. Each card is a link to the detail screen and shows company, job title, file name, created date, status, a small resume preview or state panel, and an overall score ring when complete.
- Pending, analyzing and failed cards show their state with text, an icon and the matching action label: "Start analysis", "View progress" or "Retry analysis".
- Empty state: centered explanation and a single "New analysis" button.
- No-results state: "No submissions match your search." with a clear-search action.
- Delete is available from the detail screen. A confirmation dialog explains that the file and result are removed.

**Account page**

- Shows the signed-in email and a sign-out button.
- "Delete account" opens a confirmation dialog that lists what will be removed: all submissions, files, results and the account. Confirmation requires typing the account email. On success, sign out and redirect to login. On failure, keep the user signed in and show a clear error.

### 5.8 Brand and visual direction

The UI follows the brand skill.

**Chosen direction (29 December 2026): Mock 1 — Aurora Flow**

The MVP frontend uses the Mock 1 "Aurora Flow" direction. The reference pages are the seven PNG files in `docs/mockups/mock-1-aurora-flow/`: empty dashboard, login, new analysis, analyzing, results overview, feedback details and populated dashboard.

- Soft pastel aurora page background built from low-opacity Sea Green, Marigold, Coral and Cerulean tints, with flat white rounded cards on top. Cards and panels stay flat; gradients are limited to the page backdrop and the subtle Midnight gradient on the second line of large display headings.
- Floating white pill header with the brand on the left, Dashboard / New analysis / Account links, a Sea Green "New analysis" pill and an avatar on the right, plus compact mobile navigation.
- Empty dashboard, populated dashboard, new analysis, analyzing and login use centered headings and content. The populated dashboard is a centered hero with search followed by a three-column card grid with conic score rings and mini resume previews. Login uses a centered white card. New analysis uses a centered heading and one stacked form column. Analyzing uses a centered skeleton review card with floating status chips.
- Results Overview is a two-column split: resume preview on the left and a left-aligned review header with the score summary on the right. Feedback details uses a summary sidebar and a left-aligned main heading.
- Results uses the two views of the same result described in FR-4.8: Overview (resume preview beside the score summary) and Feedback details (summary sidebar beside the full feedback).
- Reference mockups are PNG pages only; the HTML sources are not kept in the repository.

**Fonts (Google Fonts via `next/font`)**

- Headings and body: **Instrument Sans**.
- Accent for a tagline or quote: **Instrument Serif**. It is optional: the core Mock 1 pages use the subtle Midnight gradient on the second display heading line instead of a serif accent.
- Scores, numbers, identifiers and code: **JetBrains Mono**.

**Colors**

| Token     | Value     | Text on color      | Use                                              |
| --------- | --------- | ------------------ | ------------------------------------------------ |
| Sea Green | `#06D6A0` | Midnight `#073B4C` | Primary actions, overall score accent            |
| Marigold  | `#FFC145` | Midnight `#073B4C` | Secondary accent, second chart or category color |
| Coral     | `#F78C6B` | Midnight `#073B4C` | Tertiary accent, third chart or category color   |
| Cerulean  | `#118AB2` | White `#FFFFFF`    | Information, fourth chart or category color      |
| Raspberry | `#EF476F` | White `#FFFFFF`    | Alerts, missing keywords, destructive actions    |
| Midnight  | `#073B4C` | -                  | Ink on light backgrounds                         |
| Sea Mist  | `#CDD8DB` | -                  | Ink on dark backgrounds                          |

Use Sea Green, Marigold and Coral when three items sit side by side, such as score bars or category markers. Add Cerulean as the fourth and Raspberry as the fifth. Do not use the bright accents for small body text. Use Midnight or Sea Mist for body copy, and use darkened accent variants on light backgrounds or lightened variants on dark backgrounds when accent-colored text is needed. Check contrast for every text and control state.

Tip types always show a text label and icon: "Good" for `good` tips and "Improve" for `improve` tips. Where color is used for the marker, use Sea Green for `good` and Marigold for `improve`, with Midnight content or an accessible darkened/lightened text variant. Never rely on color alone.

**Surfaces and shape**

| Token            | Light mode         | Dark mode          |
| ---------------- | ------------------ | ------------------ |
| Page background  | `#F0F4F5`          | `#04232E`          |
| Panels and cards | White `#FFFFFF`    | Black `#000000`    |
| Card text        | Midnight `#073B4C` | Sea Mist `#CDD8DB` |

- Rounded panels and cards with no outline.
- Do not use a border on one edge of a panel or a single line across the top of a page.
- Avoid overuse of gradient fills. Prefer flat surfaces and clear spacing. In the chosen direction, gradients are limited to the aurora page backdrop and the subtle display-heading accent; cards and panels stay flat.
- Define these values as Tailwind theme tokens and CSS variables in `globals.css`. Do not hard-code colors in components.
- Inputs use a clear label, visible focus ring and readable error text.

**Tone**

- Plain business English. Short labels. No jargon, no exclamation marks.
- Money always includes its currency.
- Down-to-earth copy. Avoid "It's not X. It's Y." constructions and decorative, overly profound lines.
- Use the product terms: "resume", "job description", "analysis", "overall score", "ATS readiness", "Tone & Style", "Content", "Structure", "Skills".
- Example labels: "New analysis", "Analyze resume", "Analyzing your resume", "Retry analysis", "Delete submission", "Delete account".
- Disclaimer copy: "Scores are guidance only. This does not reproduce any employer's ATS and does not guarantee interviews."

### 5.9 Security, privacy and operations

- Every protected backend route verifies the JWT, derives `userId` from `sub`, and filters every user-data query by that ID.
- Return `404` for another user's record. Never reveal whether it exists.
- CORS allows only the configured frontend origin.
- Middleware assigns a request ID to every request and logs carry it through `lib/logger.ts`.
- Never log tokens, cookies, file contents, extracted resume text, job descriptions, prompts, results, signed URLs or raw provider responses.
- Never return stack traces or database errors to the client.
- Secrets live in `.env` files and are never committed. `.env.example` keeps empty entries, including `DEEPSEEK_API_KEY` and the server-only Neon Auth credential used for account deletion.
- Signed-in tokens stay out of `localStorage`. Frontend auth cookies stay same-origin through the Next.js proxy.
- Delete objects before database rows when deleting a submission or account, and verify object removal. A failed storage call leaves the row for retry.
- Do not add automatic expiry in v1.
- The backend runs as a single instance in v1. Stale-row recovery, the in-memory rate limit store, the per-user upload lock, and the process-wide concurrency gates (two uploads, two analyses) assume one instance. Move extraction and analysis to a worker/queue and replace the in-memory limits with shared storage before scaling out.
- Upload rate limits run after auth: 10 per hour per user and 30 per hour per IP. A per-user 100 MiB storage quota is checked before extraction and enforced under a per-user upload lock. Saturated upload or analysis concurrency returns `503 SERVER_BUSY`.
- The AI call remains stateless and tool-free. Untrusted resume and job-description text never reaches SDK configuration, and no server-side tools, URL fetching, or RAG are added to the analysis call without isolating untrusted content.
- Model provider data retention and training terms are checked before launch.

## 6. Testing and verification

| Level             | Tool                                                   | Coverage                                                                                                                                                                                                                                                                   |
| ----------------- | ------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Unit              | Vitest                                                 | Zod schemas, file checks (renamed zip, `.doc`, wrong bytes, size), extraction (scanned PDF, `.docx`, non-English), result bounds, score groups and tip types, status transitions, stale rows, rate limits, search escaping and pagination, ownership `404`, deletion order |
| End-to-end        | Playwright with `AI_PROVIDER=fake`                     | Sign up, log in, upload PDF and `.docx`, analyzing to results, preview, search and filter, delete submission, delete account, 360 px layout, keyboard upload                                                                                                               |
| CI                | GitHub Actions                                         | Typecheck, lint, unit tests and build on pull requests; no real model calls                                                                                                                                                                                                |
| Real-model checks | Separate manual/scripted run against `deepseek-v4-pro` | 20 anonymized resumes: independent tip agreement at least 80%, no invented experience or figures, repeat-score change at most 5 points, PDF/`.docx` gap at most 5 points, average cost under $0.05                                                                         |

- E2E runs against a Neon test branch, never production.
- Every bug fix includes a test that failed before the fix.
- Always test that one user cannot read or delete another user's data, and that deleting an account removes all files and data.
- A change is done when it meets this spec and the checklist in `CODING_STANDARDS.md`.

## 7. Out of scope for v1

- Resume builder or rewriting the whole file
- Job board, automatic applications or application status tracking
- Recruiter or employer accounts
- Payments and subscriptions
- Languages other than English, including Arabic and RTL
- OCR for scanned or image-only PDFs
- Side-by-side comparison of submissions
- Fetching job descriptions from a URL
- Google or social login, and email verification
- Automatic expiry or retention rules
