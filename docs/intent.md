# Intent: Resume Analyzer

**Stage:** Plan
**Author:** Business owner
**Status:** Approved
**Date:** 29 December 2026

## Problem

Job seekers send out resumes without knowing how well they fit the role. Rejections usually come with no explanation, so they cannot tell what to fix.

- Generic advice does not reflect the job they are applying for.
- They do not know whether screening software (ATS) can read their resume or will find the right keywords in it.
- Paid human review is slow and costs money for every version.
- Resume versions and their feedback get lost across folders and chats.

## Proposed outcome

A web app where a job seeker uploads a resume, adds the target job, and gets clear, actionable feedback within about a minute.

**User journey**

1. Sign up or log in with email and password (no email verification in v1).
2. See past submissions, or an empty state that invites the first upload.
3. Enter company name, job title and a pasted job description, then upload a PDF or `.docx` file.
4. See an "Analyzing" state while the AI works.
5. Review the results next to a preview of the resume.
6. Return later to search and filter submissions by company and job title.

**Feedback includes**

- An overall score out of 100.
- An ATS readiness score with specific tips.
- Scores for Tone & Style, Content, Structure and Skills.
- For each category, what works and what needs improvement, with example rewrites and matched or missing keywords.

## Affected users and systems

**Users**

| User                 | Need                                                          |
| -------------------- | ------------------------------------------------------------- |
| Job seeker (primary) | Honest, specific feedback for a particular role               |
| Business owner       | Working portfolio demo; quality of feedback, cost per analysis |
| Developer / operator | Ability to run, monitor and fix the service                   |

**Systems**

| System                                    | Role                                                                       |
| ----------------------------------------- | -------------------------------------------------------------------------- |
| Frontend (Next.js)                        | Login, dashboard, upload, review and search screens                        |
| Backend (Node.js, TypeScript, Express)    | API, file handling, text extraction, AI calls, access control              |
| AI SDK 6 and DeepSeek official API        | Resume analysis with structured results (`deepseek-v4-pro`, text-only)     |
| Neon Postgres                             | Users, submissions, job details, results                                   |
| Neon Auth                                 | Email/password accounts and account deletion                               |
| Neon Object Storage                       | Original resumes and previews (private bucket)                             |
| Local dev containers                      | Docker Compose services for frontend, backend and Postgres for local development |
| GitHub Actions                            | CI checks on pull requests                                                 |
| `docs/`                                   | `intent.md`, `spec.md`, `CODING_STANDARDS.md`, `TECH_STACK.md`             |
| `AGENTS.md`                               | Project rules for AI coding agents                                         |

## Constraints

**Technical**

- Use the stack listed above. AI calls happen only in the backend, and API keys never reach the browser.
- Accept PDF and `.docx` files up to 20 MB. Legacy `.doc` is out of scope.
- The model is text-only. The backend extracts text from PDFs and `.docx` files and sends only that text to the model. Image-only or scanned PDFs are rejected with a clear message; OCR is out of scope for v1.
- Word files must give results of the same quality as PDFs. The same resume as PDF and `.docx` must score within 5 points.
- AI results must follow a fixed, validated structure so scores and tips display consistently.
- Job description is pasted text only; job URLs are not fetched.
- Each user is limited to 5 analyses per hour and 20 per day to protect the demo API key.
- Accounts use email and password only. Email verification is off in v1. Users can delete their own account.
- v1 is a demo with no payments and no user adoption target.

**Privacy and security**

- Resumes contain personal data. Users can see only their own submissions.
- Users can delete a submission, including its stored file and results.
- Users can delete their account, which removes all their submissions, files and account data.
- Resumes and results are kept until the user deletes them or deletes their account. There is no automatic expiry.
- Resume contents are not written to application logs.
- The model provider's data retention and training terms are checked before launch.
- Text inside a resume or job description is treated as data, never as instructions to the AI.

**Product**

- Scores are guidance. The app does not promise interviews or claim to reproduce any employer's ATS.
- The AI must not invent experience, skills or figures. Suggested rewrites use placeholders for unknown numbers.
- The attached screens are a design reference. The product uses its own name and branding.
- English only in v1. A non-English resume is rejected with a clear message that only English is supported. Arabic support (including RTL) is planned for v2.
- Search and filter the submission list by company and job title. There is no side-by-side comparison view in v1.

**Out of scope for version 1**

- Resume builder or automatic rewriting of the whole file
- Job board or automatic applications
- Application status tracking (applied, interview, offer)
- Recruiter or employer accounts
- Payments and subscriptions
- Languages other than English (Arabic planned for v2)
- OCR for scanned or image-only PDFs (revisit in v2)
- Side-by-side comparison of submissions
- Fetching job descriptions from a URL
- Google or social login, and email verification

## Success criteria

| Area          | Target                                                                                                                                                          |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Completion    | At least 95% of valid uploads produce a full result                                                                                                             |
| Speed         | 90% of analyses finish within 60 seconds                                                                                                                        |
| Consistency   | Re-running the same resume and job changes the overall score by 5 points or less                                                                                |
| Accuracy      | On 20 anonymized test resumes (owner-collected real resumes with permission plus a few public samples), the owner and developer independently agree with at least 80% of the tips; disagreements are discussed |
| Honesty       | No invented experience or figures in that test set                                                                                                              |
| Format parity | The same resume as PDF and `.docx` scores within 5 points                                                                                                       |
| Privacy       | Tests show no user can access another user's data; deleting a submission or account removes its files and data                                                   |
| Usability     | A new user gets first feedback within 3 minutes without help                                                                                                    |
| Cost          | Average AI cost per analysis stays under $0.05                                                                                                                  |
| Adoption      | Demo/portfolio release; no user-number target for v1. Revisit before any real launch                                                                            |

## Decisions (29 December 2026)

| Topic                      | Decision                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------- |
| Model provider and model   | DeepSeek official API, `deepseek-v4-pro`, called through AI SDK 6 on the backend               |
| Model input                | Text only; backend extracts text from PDF and `.docx`                                          |
| Scanned PDFs               | Rejected with a clear message; OCR is out of scope for v1                                      |
| Cost limit                 | Under $0.05 average per analysis                                                               |
| File storage               | Neon Object Storage                                                                            |
| Database                   | Neon Postgres                                                                                  |
| Login                      | Neon Auth, email and password only; no email verification in v1                                |
| Account deletion           | Self-serve; removes all submissions, files and account data                                    |
| Retention                  | Kept until the user deletes them or deletes their account                                      |
| AI SDK version             | Stay on AI SDK 6                                                                               |
| Usage limits               | 5 analyses per hour and 20 per day per user                                                    |
| Commercial model           | Demo/portfolio app; no payments and no adoption target for v1                                  |
| Search                     | Search/filter the list by company and job title; no compare view                               |
| Job description input      | Pasted text only                                                                               |
| Languages                  | English in v1; non-English resumes rejected with a clear message; Arabic planned for v2       |
| Accuracy and honesty test  | 20 anonymized resumes (owner-collected with permission plus public samples); owner and developer judge |
| CI                         | GitHub Actions runs typecheck, lint, unit tests and build on pull requests                     |
| Documentation location     | `docs/intent.md`, `docs/CODING_STANDARDS.md`, `docs/TECH_STACK.md`                             |

## Open questions

None for v1. Revisit before any real launch: Vercel Hobby non-commercial restriction, Render cold start, DeepSeek data retention and training terms, Arabic v2, OCR, and adoption targets.
