# renthub-backend — Living specification

This document captures the high-level specification, runtime contracts, environment variables, and developer workflows for the RentHub backend API (the Express/Node service in `backend/`). It reflects the repository layout and current server configuration as of 2025-09-23.

## Quick overview

- Project root (this document): `backend/`
- Entry point: `src/server.js`
- Primary technologies: Node.js + Express, PostgreSQL (via `pg` & `knex`), file uploads (Cloudinary and Google Cloud Storage libs present), and JWT-based auth.
- Main folders:
  - `src/controllers/` — request handlers for features (auth, products, reviews, chat, upload)
  - `src/routes/` — route definitions wired in `src/server.js`
  - `src/middleware/` — auth and validation middleware
  - `src/config/` — database connection and config
  - `migrations/`, `seeds/`, `init.sql` — database schema & seed data

## Package & runtime

- Main: `src/server.js`
- Node engine (package.json): `>=16.0.0`
- Start scripts (package.json):
  - `npm run start` — production: `node src/server.js`
  - `npm run dev` — development with `nodemon`
  - `npm run test` — run Jest tests
  - `npm run migrate` — `knex migrate:latest`
  - `npm run seed` — `knex seed:run`
  - `npm run setup-db` — `node setup-db.js` (helper to initialise DB / run migrations), and `npm run setup-db-seed` to seed
  - `npm run db:create|db:drop|db:reset` — convenience wrappers for local DB lifecycle

## How the server starts (observed behavior)

- Loads environment variables via `dotenv`.
- Creates an Express app with common middleware: `helmet`, `cors`, `compression`, `express.json`/`urlencoded`, and `morgan` logging.
- Connects to the DB via `src/config/database` (knex/pg).
- Exposes a health check at `/health` which returns a JSON payload with `success`, `message`, `timestamp`, and `environment`.
- Mounts API routes under `/api`:
  - `/api/auth` — auth routes
  - `/api/products` — product CRUD and availability/rental endpoints
  - `/api/categories` — category list/details
  - `/api/reviews` — product reviews
  - `/api/chat` — chat endpoints
  - `/api` — upload routes are mounted at `/api` (see `upload` route file)

## Environment variables (observed / inferred)

The project contains an `.env` and an `env.example`. Key environment variables used or expected by the codebase include:

- `PORT` — server port (default: `3001`)
- `NODE_ENV` — `development` | `production` (affects logging and error payloads)
- `DATABASE_URL` or connection pieces (host, user, password, database) used by `src/config/database.js` (knex/pg)
- `JWT_SECRET` — secret for signing JWTs used by `auth` middleware and controllers
- `CLOUDINARY_*` or `GCLOUD_*` credentials — present in dependencies and upload controller; the project also includes `gcloud.json` in repo for Google Cloud setup
- `CLOUDINARY_URL` — often used with the cloudinary lib
- `OPENROUTER_API_KEY` — required for AI-assist feature that analyzes product images using LLM vision models
- `LOG_LLM_RESPONSE` — optional, set to 'true' to enable logging of raw LLM API responses (default: enabled in development)

If you plan to run locally, copy `env.example` to `.env` and check any provider credentials (Cloudinary, Google Cloud) and database connection details.

## Database (knex + Postgres)

- The project uses `knex` + `pg`. Database setup artifacts exist in the repo:
  - `init.sql` — quick SQL bootstrap (useful for local setups)
  - `setup-db.js` — helper script that runs migrations & seeds (invokable via `npm run setup-db`)
  - `migrations/` — create users, categories, products, rentals, reviews, chat tables and later alterations
  - `seeds/` — example categories and sample data

Developer flow for DB locally (recommended):

```bash
# create local DB (if using local postgres)
npm run db:create

# run migrations
npm run migrate

# seed sample data
npm run seed

# or run helper to do setup + seed
npm run setup-db-seed
```

Notes:
- Migrations are present for rental requests, payment/OTP fields, security deposit additions and chat tables — review migration files before resetting data.
- `knexfile.js` exists at the repo root for environment-specific knex config.

## API runtime contract (conventions)

The backend generally follows JSON APIs and returns structured responses. Observed patterns and recommendations for contract consumers (like the React Native frontend):

- Health endpoint: `/health` ->
  ```json
  { "success": true, "message": "RentHub API is running", "timestamp": "...", "environment": "development" }
  ```
- Typical success response pattern (observed across controllers in many Node projects):
  ```json
  { "success": true, "data": { ... }, "message": "Optional human message" }
  ```
- Error responses usually follow:
  ```json
  { "success": false, "message": "Error message" }
  ```
- Auth endpoints (expected by frontend): typically return `{ data: { user, token } }` on login/register. The frontend `AuthContext` expects this envelope; confirm the auth controller returns matching fields.

When adding or changing endpoints, prefer keeping responses predictable (use `success`, `data`, `message`) so clients can rely on consistent envelopes.

## Key endpoints (from `src/routes` names)

Routes are registered in `src/server.js`. The following route groups exist — inspect each route file for exact parameter schemas and behavior.

- Auth (`/api/auth`): registration, login, profile (GET/PUT), logout-like flows
- Products (`/api/products`): listing, featured, details, create/update/delete, owner products, availability, rental-requests, bookings and payment/OTP flows
- AI-Assist (`/api/products/ai-suggest`): AI-powered product analysis from images using OpenRouter LLM vision models
- Categories (`/api/categories`): list and details
- Reviews (`/api/reviews`): product reviews listing and creation
- Chat (`/api/chat`): create/get chat for product, messages listing/posting, list chats
- Upload (`/api/...`): file upload endpoints for images (Cloudinary/Google storage)

## Trust Score

- Purpose: Provide a numerical trust score for users (0-100) and a history of score-changing events to help lenders assess borrowers.
- DB changes: migration adds `trust_score` column (INTEGER default 50) to `users` and creates a `trust_score_events` table to record events (user_id, event_type, score_change, note, created_at).
- Service: `src/services/trustScoreService.js` contains logic to read stored score and events (`getTrustScore(userId, page, limit)`) and to apply events (`applyEvent(userId, eventType, scoreChange, note)`) which inserts an event and updates the stored `users.trust_score` clamped to [0,100].
- Controller: `src/controllers/trustScoreController.js` exposes an endpoint to get the authenticated user's score and paginated events.
- Route: `GET /api/v1/users/me/trust-score` (protected via `authenticateToken`) — returns the envelope `{ success: true, data: { trust_score, events, pagination } }`.
- Triggering events: other parts of the system (rental completion, dispute resolution) should call `TrustScoreService.applyEvent` with the configured weighting (currently +5 for successful rentals, -10 for disputes).

Notes:
- The migration file is present in the repo and must be run with the same DB the server uses (run `npm run migrate` or `npm run setup-db-seed`). If you see "relation \"trust_score_events\" does not exist" errors, confirm the migration ran against the active DATABASE_URL.
- Consider adding an owner-facing/read-only endpoint (e.g. `GET /api/v1/users/:id/trust-score`) if lenders should view other users' scores; apply access rules accordingly.

Example contract snippets (confirm by reading controllers):

- POST `/api/auth/login` — body { email, password } -> 200 OK with `{ success: true, data: { user, token } }` or 401-like error on invalid credentials
- GET `/api/products/:id` — 200 OK `{ success: true, data: product }`
- POST `/api/products/:id/rental-request` — create rental request; returns newly-created request in `data`
- POST `/api/products/ai-suggest` — multipart/form-data with 'image' field or JSON body with base64 'image' -> 200 OK `{ success: true, data: { name, description, specifications } }` where fields may be strings or null

## Security & middleware

- Helmet for basic HTTP headers
- CORS enabled (development defaults to allow all origins per `src/server.js`) — lock this down in production
- JWT-based auth middleware exists in `src/middleware/auth.js` and is used to protect protected routes
- Input validation uses `joi` (dependency present) — controllers likely validate request bodies and return 400s on validation errors

## File uploads

- Dependencies include `cloudinary` and `@google-cloud/storage` indicating support for Cloudinary or Google Cloud Storage for uploaded assets.
- `multer` is present for parsing multipart/form-data.
- `src/controllers/uploadController.js` and `src/routes/upload.js` contain the upload logic — check for signed URLs vs direct uploads depending on environment.

## AI-Assist feature

- **Vision service**: `src/services/visionService.js` provides AI-powered product analysis using OpenRouter's LLM vision models
- **Model**: Uses `x-ai/grok-4-fast:free` model for image analysis with structured JSON responses  
- **Endpoint**: POST `/api/products/ai-suggest` (authenticated) accepts either multipart image uploads or base64 JSON payloads
- **Response format**: Returns `{ success: true, data: { name, description, specifications } }` with extracted product information
- **Error handling**: Validates OpenRouter API responses, handles JSON parsing, and provides fallback error messages
- **Environment**: Requires `OPENROUTER_API_KEY` environment variable; supports optional `LOG_LLM_RESPONSE` for debugging
- **Integration**: Used in frontend AddProductScreen to auto-fill product details from uploaded images

## Observability & logging

- `morgan` is used for HTTP request logging. In `development` mode it uses `dev` format, otherwise `combined`.
- Global error handler prints stack traces in development and returns sanitized messages in other environments.

## Docker & deployment

- Dockerfiles and docker-compose manifests are present: `Dockerfile`, `Dockerfile.dev`, `docker-compose.yml`, and `docker-compose.dev.yml`.
- There is also a `gcloud.json` and `GOOGLE_CLOUD_SETUP.md` indicating GCP deployment instructions exist.

Basic local Docker workflow:

```bash
# build image
docker-compose -f docker-compose.dev.yml build

# bring up services (app + Postgres etc.)
docker-compose -f docker-compose.dev.yml up
```

## Tests

- Jest is present as a devDependency and `npm run test` runs tests. `supertest` is available for HTTP integration tests.
- If you add tests, prefer small unit tests for controllers and integration tests that spin up the Express app (module export exists in `src/server.js`) with a test DB connection.

## Developer workflows & tips

- Quick local start (without Docker):

```bash
npm install
# copy env example
cp env.example .env
# configure .env DB creds
npm run db:create   # optional, if using local postgres
npm run migrate
npm run seed
npm run dev
```

- Using the helper to setup DB and seed:

```bash
npm run setup-db-seed
```

- Run tests:

```bash
npm run test
```

## Quality gates

Before opening a PR or deploying:

- Ensure migrations run cleanly and that new migrations are idempotent.
- Run unit and integration tests: `npm run test`.
- Lint and static checks (if you add linters) and run the app in development: `npm run dev`.
- Manually smoke-test the API endpoints and `/health`.

## Next improvements (low-risk suggestions)

- Add a small OpenAPI/Swagger spec for the API so frontends and mobile apps can generate typed clients.
- Add a `test` knex config and CI job that runs migrations against a test Postgres instance and runs Jest integration tests.
- Harden CORS policy for production and document required origins in `env.example`.
- Centralize response envelope generation (success/error helpers) to keep controllers consistent.
- Add request/response validation decorators and contract tests that ensure frontend/backend contracts (e.g., auth response shape) remain compatible.

## Where to look in the repo

- Entry: `src/server.js`
- Config: `src/config/database.js`, `knexfile.js`
- Routes: `src/routes/*.js`
- Controllers: `src/controllers/*.js`
- Middleware: `src/middleware/*.js`
- Services: `src/services/visionService.js` (AI-assist), `src/services/categoryMappingService.js`
- Migrations: `migrations/`
- Seeds: `seeds/`
- DB helpers: `setup-db.js`, `init.sql`
- Deployment: `Dockerfile*`, `docker-compose*.yml`, `gcloud.json`, `GOOGLE_CLOUD_SETUP.md`

---

If you'd like, I can next:
- Add a minimal OpenAPI spec (yaml) for the most-used endpoints (auth, products, rental-requests) to help generate clients.
- Create a small integration test example using Jest + Supertest for the `/health` endpoint and a mocked DB connection.
- Add a CI job scaffold (GitHub Actions) that runs migrations and tests on push.
