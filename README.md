# AI DSA Mentor

AI DSA Mentor is a Next.js practice platform with a searchable DSA catalog, Monaco workspace, problem-specific mentoring, timed interviews, and PostgreSQL-backed progress.

## Run locally on Windows

Install Git, Node.js 22 LTS (22.12 or later) or Node.js 24 LTS, and Docker Desktop with Compose. An existing PostgreSQL 16 database can replace Docker. Run these commands in PowerShell from an empty parent folder.

```powershell
git clone --branch complete-mentor-local https://github.com/Krutika-Raut/dsa_mentor.git
cd dsa_mentor
Copy-Item .env.example .env
node -e "console.log(require('node:crypto').randomBytes(32).toString('base64url'))"
```

Paste the generated value into `NEXTAUTH_SECRET` in `.env`. If using an existing PostgreSQL server, set `DATABASE_URL` to its connection string and skip the Compose command. Run migrations against a new local database for the first demo.

```powershell
docker compose up -d db
npm ci
npx prisma migrate deploy
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) and register using an email and password. The seed adds a small catalog of 13 problems and skips existing problems and patterns. Account records, progress, and submissions are preserved when you reseed.

### External services

| Setting | Purpose |
| --- | --- |
| `DATABASE_URL` | PostgreSQL connection. The example matches Compose. |
| `NEXTAUTH_SECRET`, `NEXTAUTH_URL`, `AUTH_TRUST_HOST` | Session signing secret and application origin. |
| `PISTON_API_URL` | Isolated Piston base URL with `/runtimes` and `/execute`. Configure a trusted service with Java, Python, C++, and JavaScript runtimes installed. |
| `PISTON_API_TOKEN` | Optional bearer token sent to the configured runner. |
| `GROQ_API_KEY`, `GROQ_MODEL` | Enable Groq for the mentor and interviews. Select a model available to your account if the existing default is unavailable. |
| `OPENROUTER_API_KEY`, `OPENROUTER_MODEL` | Alternative server-side provider and model. |
| `OLLAMA_BASE_URL` | Optional operator-configured Ollama origin, for example `http://127.0.0.1:11434`. |
| `ADMIN_EMAILS` | Comma-separated administrator emails for catalog maintenance. |

For Ollama, start Ollama on the machine running the Next.js server, pull a supported chat model with `ollama pull <model>`, set `OLLAMA_BASE_URL`, restart Next.js, then select the Ollama provider and enter the model name in Settings. The application reads the destination from the server environment.

To enable Run and Submit, start or provision Piston separately and set its base URL in `.env`. Open `<PISTON_API_URL>/runtimes` from the app host to confirm it reports the four languages. Enter programs that read stdin and print the required output. Java uses `public class Main`. A missing service produces a configuration error in the output panel.

### Troubleshooting

- If PostgreSQL is unreachable, run `docker compose ps` and wait for database startup. If port 5432 is occupied, change the published port and `DATABASE_URL` together.
- If the library is empty, run migrations and then `npm run seed` using the same database as Next.js.
- If sign-in fails after changing the secret, restart Next.js and clear the old localhost session cookie.
- If an AI request fails, check the configured provider and model access. The problem library and written hints are available without AI.
- If the runner returns an authorization or runtime error, check its token and installed runtimes. A Run evaluates examples or custom input. A Submit evaluates the full test suite and records the result.
- For a local production start, run `npm run build` followed by `npm start`.

## Architecture

```mermaid
flowchart TD
  UI["Next.js pages and Monaco"]
  Auth["Auth.js session"]
  API["Next.js route handlers"]
  DB["PostgreSQL through Prisma"]
  AI["Configured AI provider"]
  Runner["Isolated Piston service"]
  UI --> API
  API --> Auth
  API --> DB
  Auth --> DB
  API --> AI
  API --> Runner
```

| Directory | Responsibility |
| --- | --- |
| `app/` | Landing, authentication, community, problem workspace, roadmap, dashboard, interview, history, and settings |
| `app/api/` | Authenticated mutations, catalog reads, judging, mentoring, and interviews |
| `components/` | Navigation, editor support, and reusable components |
| `lib/` | Prisma, Auth.js, evaluation, provider clients, rate limiting, and mentor orchestration |
| `prisma/` | Schema, versioned SQL migrations, and repeatable catalog seed |

### Main database relationships

| Records | Relationship |
| --- | --- |
| `User`, `Account`, `Session`, `UserAiSettings` | Account data and AI preferences |
| `Problem`, `Pattern`, `ProblemPattern` | Many-to-many problem and topic mapping |
| `TestCase`, `Hint` | Ordered examples, private checks, and hints attached to each problem |
| `UserProblemStats`, `CodeSubmission` | Per-user and per-problem progress with individual submission records |
| `MentorSession`, `MentorMessage` | Conversation state and conversation turns |
| `InterviewSession` | User and problem references, deadline, transcript, AI feedback, and revision |

### API

| Method and route | Behavior |
| --- | --- |
| `POST /api/auth/register` | Create a user from `email`, `username`, `password`, and optional `name` |
| `GET /api/problems` | Retrieve published problem metadata |
| `GET /api/problems/:slug` | Retrieve statement, constraints, hints, and public test cases |
| `POST /api/problems/:slug/run` | Evaluate `code` and `language` against sample tests or optional `stdin` |
| `POST /api/problems/:slug/submit` | Evaluate all tests and record the submission and progress atomically |
| `POST /api/mentor` | Send `problemId`, `language`, `userMessage`, optional `mode`, and optional `userCode` |
| `GET /api/mentor/history?problemId=…` | Retrieve the signed-in user’s history for a problem |
| `GET /api/interviews` | List interviews belonging to the signed-in user |
| `POST /api/interviews` | Use `action: start` with `topic`, `difficulty`, and `minutes` or use `reply`/`finish` with `id` and `answer` |

Submit omits private test input, expected values, and program output from the response. A correct sample run never sets `solvedAt`. Existing aggregate-only progress may need a successful resubmission to appear as verified on the dashboard. Interview feedback is model-generated.

## Verification

```powershell
npx prisma validate
npx tsc --noEmit
npm run lint
npm test -- --runInBand
npm run build
```

The production build, Prisma validation, and three judge regression tests passed. A production-server smoke test applied the SQL migrations and seeded twice against fresh PGlite. It exercised registration, sign-in, the catalog, Run and Submit, hidden test redaction, the dashboard, the roadmap, submission history, mentor history, and interview follow-up and feedback. The smoke test used local test doubles for Piston and the AI provider.

The full Jest run passed 90 tests and failed 58. The same 58 failed on the original branch. Standalone type checking and repository-wide lint also report existing errors. The production build retains the repository’s type-check override. Live Piston runtimes, live AI credentials, and Docker Desktop on Windows still need verification in the target environment.

## Portfolio summary

Built a full-stack AI DSA practice platform using Next.js, Auth.js, Prisma, PostgreSQL, and Monaco. Integrated isolated code evaluation with hidden test cases, persisted submission and progress data, and added structured AI mentoring and timed mock interviews.

In an interview, explain the Submit flow first. Auth.js identifies the user and the server looks up the published problem and test cases. Piston evaluates the program in its isolated service. The application records the verdict and updates progress in one PostgreSQL transaction. Then explain how the AI provider receives a problem and conversation context for coaching while runner results determine acceptance.
