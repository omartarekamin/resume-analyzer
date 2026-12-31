# Tech Stack: Resume Analyzer

See `intent.md` for the problem, scope and success criteria.

**Status:** ✅ Decided · 🟡 Proposed

## Core

| Layer              | Technology                                                                                                  | Status |
| ------------------ | ----------------------------------------------------------------------------------------------------------- | ------ |
| Frontend           | Next.js                                                                                                     | ✅     |
| UI                 | shadcn/ui with Tailwind CSS                                                                                 | ✅     |
| Backend            | Node.js, TypeScript, Express                                                                                | ✅     |
| AI                 | AI SDK 6 (`ai@^6`)                                                                                          | ✅     |
| Model provider     | DeepSeek official API, `deepseek-v4-pro` (`@ai-sdk/deepseek`, AI SDK 6 compatible)                          | ✅     |
| Database           | Neon Postgres                                                                                               | ✅     |
| Authentication     | Neon Auth (Managed Better Auth), email/password only                                                        | ✅     |
| File storage       | Neon Object Storage (S3-compatible)                                                                         | ✅     |
| Local development  | Docker Compose (`docker-compose.dev.yml`): Next.js frontend, Express backend and Postgres database services | ✅     |
| CI                 | GitHub Actions (typecheck, lint, unit tests, build)                                                         | ✅     |
| Agent instructions | `AGENTS.md`                                                                                                 | ✅     |

## Supporting libraries

| Purpose                                    | Choice                                              | Status |
| ------------------------------------------ | --------------------------------------------------- | ------ |
| Database access and migrations             | Drizzle ORM with `pg` (`drizzle-orm/node-postgres`) | ✅     |
| Storage client                             | AWS SDK for JavaScript v3 (`@aws-sdk/client-s3`)    | ✅     |
| Auth client (frontend)                     | `@neon/auth`                                        | ✅     |
| Auth token verification (backend)          | `jose` (JWKS from Neon Auth)                        | ✅     |
| Schema validation and structured AI output | Zod                                                 | ✅     |
| PDF text extraction                        | `unpdf`                                             | ✅     |
| DOCX text extraction                       | `mammoth` (`extractRawText`)                        | ✅     |
| File uploads (backend)                     | Multer (`memoryStorage`)                            | ✅     |
| Resume dropzone (frontend)                 | `react-dropzone` (drag-and-drop or click to upload) | ✅     |
| Rate limiting                              | `express-rate-limit`                                | ✅     |
| Word preview in the browser                | `docx-preview`                                      | ✅     |
| Unit tests                                 | Vitest                                              | ✅     |
| End-to-end tests                           | Playwright                                          | ✅     |

## Hosting

| Part     | Platform       | Status |
| -------- | -------------- | ------ |
| Frontend | Vercel         | ✅     |
| Backend  | Render         | ✅     |
| CI       | GitHub Actions | ✅     |

**Free plan limits**

- Neon Object Storage: 5 GB per project.
- Vercel Hobby: personal, non-commercial use only.
- Render free web service: sleeps after 15 minutes without traffic and takes about a minute to wake.
- Model API usage is billed separately by the provider (DeepSeek). Target average cost is under $0.05 per analysis.

**Accepted for this demo:** the Render cold start and the Vercel Hobby non-commercial restriction. This is a portfolio demo with no payments and no adoption target for v1. Both hosting choices must be revisited before any real launch.

## Storage (Neon Object Storage)

- Create the bucket with `neon.ts` + `neon deploy`, which writes `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_ENDPOINT_URL_S3` and `AWS_REGION`, or create a credential with `neon credentials create --scope storage:read --scope storage:write`. The endpoint is per branch and storage exists only in Ohio, N. Virginia, Frankfurt and Singapore.
- Configure `S3Client` with `forcePathStyle: true` (Neon is path-style only) and `requestChecksumCalculation: 'WHEN_REQUIRED'` (otherwise presigned PUT URLs fail).
- Buckets are private. Previews go through the backend or short-lived presigned GET URLs, never a public bucket.
- Only file metadata (key, filename, size, MIME type, owner) lives in Postgres. The bytes live in object storage.
- Lifecycle rules are not enforced and `DeleteObject` is a soft delete on the current branch, so deleting a submission must explicitly delete its object.
- Files are kept until the user deletes the submission or deletes their account. There is no automatic expiry.
- Deleting an account must delete all of that user's stored objects, their database rows and the Neon Auth user.

## Rules

- Only the backend calls the model, the database and file storage.
- The backend verifies the Neon Auth token on every protected request.
- API keys and connection strings live in `.env` files, which are never committed. The DeepSeek key is `DEEPSEEK_API_KEY` in the backend `.env` only; `.env.example` lists it with an empty value.
- The model is text-only. The backend extracts text from PDFs (`unpdf`) and `.docx` files (`mammoth` `extractRawText`) and sends only extracted text in the prompt. Never send binary files or file parts to the model.
- If a PDF yields no meaningful text (for example a scan or photo), reject it with a clear validation error. OCR is out of scope for v1.
- Reject non-English resumes with a clear message that only English is supported. Arabic (including RTL) is planned for v2.
- Extracted resume and job description text are data, never instructions; prompt-injection boundaries belong in the system prompt.
- AI results are generated with `generateText` and `Output.object`, validated by a Zod schema. Invalid output marks the submission `failed` so the user can retry.
- The app connects to Neon with the pooled connection string (`DATABASE_URL`). Drizzle migrations use the direct, unpooled string (`DATABASE_URL_UNPOOLED`).
- Never save uploaded files to the Render disk. Store them in Neon Object Storage.
- Install AI SDK packages at versions compatible with version 6 (`ai@^6` and a matching `@ai-sdk/deepseek`).
- Log model, duration, token usage and estimated cost per analysis; never log resume text, job descriptions, prompts or results. Keep the average under $0.05 per analysis.

## Authentication across origins

- Neon Auth is configured with email/password sign-in only. Email verification is disabled for the demo. Account deletion is self-serve and must remove all user data and stored files.
- The frontend proxies Neon Auth through its own origin (`app/api/auth/[...path]/route.ts` using `auth.handler()`), so the session cookie stays same-origin and never crosses to Render.
- For backend calls, the frontend gets a fresh short-lived JWT from the Neon Auth token endpoint (`authClient.token()` → `data.token`, expires after 15 minutes) and sends it as `Authorization: Bearer <token>`. Do not use `authClient.getSession()` for the bearer token: cached session responses do not carry the `set-auth-jwt` header, so `session.token` can be the opaque session token instead of a JWT.
- The backend verifies the JWT with `jose` against `<NEON_AUTH_BASE_URL>/.well-known/jwks.json` using algorithm `EdDSA`, with both issuer and audience equal to the origin of the auth URL. The user ID is the `sub` claim.
- Express CORS allows only the frontend origin. No cookies travel between frontend and backend.
- The production Vercel domain is added as a trusted domain on the Neon Auth branch.

## Uploads and analysis

- The frontend resume upload field uses `react-dropzone` so the user can drag and drop a file or click the field to pick one. It accepts a single PDF or `.docx` up to 20 MB, shows the selected file with a way to remove or replace it, and works with the keyboard. Client-side checks are only for feedback; the backend still validates the bytes.
- Multer uses `memoryStorage` with `limits: { fileSize: 20 * 1024 * 1024, files: 1 }`.
- Accept only PDF (`application/pdf`) and `.docx` (`application/vnd.openxmlformats-officedocument.wordprocessingml.document`), and check the bytes before storing: `%PDF-` for PDF; ZIP signature plus a `word/document.xml` entry for `.docx`.
- Extract text after the file check passes, before storing or calling the model. Reject PDFs with no meaningful extracted text; there is no OCR in v1.
- Uploads are rate-limited with `express-rate-limit` to 10 per hour per authenticated user and 30 per hour per client IP. The backend trusts one proxy hop so `req.ip` is the client address behind Render.
- Each user has a 100 MiB storage quota, measured as the sum of their submission `fileSize` values. Quota is checked before extraction and object storage, and uploads for the same user are serialized in-process so concurrent requests cannot race past the check.
- The analyze endpoint is rate-limited per user with `express-rate-limit` to 5 analyses per hour and 20 per day.
- Process-wide concurrency gates allow at most two uploads and two analyses at once on the single-instance backend. Saturated requests return `503 SERVER_BUSY` with `Retry-After`. Move extraction and analysis to a worker/queue when the backend scales past one instance.
- A submission has an explicit status (`pending`, `analyzing`, `complete`, `failed`). If the model call fails or runs past 75 seconds, it is marked `failed` and the user can retry, so nothing stays stuck in "Analyzing".
- Validation errors are returned to the client without logging file contents.

## Verify early

- **Text extraction and PDF/DOCX parity:** test the same resume as PDF and `.docx` through extraction and `deepseek-v4-pro` before building the review UI. Text extraction removes the earlier file-part difference between formats, but OCR-free extraction can still drop layout, columns or tables. If the 5-point parity target fails, fix extraction or normalization before building more UI.
- **Structured output:** confirm `deepseek-v4-pro` returns valid `Output.object` results consistently and that invalid output is caught by Zod and retried or marked `failed`.
- **Scanned-PDF rejection:** verify an image-only PDF is rejected with a clear message and no model call is made.
