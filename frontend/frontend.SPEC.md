## rent-ui (frontend) — Living specification

This document captures the high-level specification, runtime contracts, and developer workflows for the `rent-ui` service (the React Native frontend located at `frontend/`). It reflects the current state of the codebase and is intended to help AI coding-agents and developers understand how the app runs, what shapes are expected, and how to work on it.

Date: 2025-09-23

## Quick overview

- Project root (this document): `frontend/`
- Entry: `App.tsx` (functional React + TypeScript)
- Key runtime pieces:
  - `src/config/api.js` — base API config (BASE_URL)
  - `src/services/api.js` — ApiService singleton that performs HTTP requests and exposes endpoint helpers
  - `src/contexts/AuthContext.tsx` — authentication state and AsyncStorage integration
  - Components under `src/components/` — main UI
    - `src/components/RentHubHomepage.tsx` — product discovery/homepage (uses a FlatList with pagination + infinite-scroll for the main product feed)

## rent-ui (frontend) — Living specification

This document captures the high-level specification, runtime contracts, and developer workflows for the `rent-ui` service (the React Native frontend located at `frontend/`). It reflects the current state of the codebase and is intended to help AI coding-agents and developers understand how the app runs, what shapes are expected, and how to work on it.

Date: 2025-09-23

## Quick overview

- Project root (this document): `frontend/`
- Entry: `App.tsx` (functional React + TypeScript)
- Key runtime pieces:
  - `src/config/api.js` — base API config (BASE_URL)
  - `src/services/api.js` — ApiService singleton that performs HTTP requests and exposes endpoint helpers
  - `src/contexts/AuthContext.tsx` — authentication state and AsyncStorage integration
  - Components under `src/components/` — main UI

## Tech stack and requirements

- React Native 0.81.4
- React 19.1.0
- TypeScript (project contains typed files; `tsconfig.json` exists)
- Node: >=20 (see `package.json` engines)
- Metro bundler + native iOS/Android projects in `ios/` and `android/`
- Testing: Jest (config `jest.config.js`) and a sample test at `__tests__/App.test.tsx`

Install / run scripts (from `package.json`):

```bash
npm install
# iOS: install pods
npx pod-install ios

# Start Metro
npm run start

# Run on iOS simulator
npm run ios

# Run on Android emulator
npm run android

# Run tests
npm run test

# Lint
npm run lint
```

## Environment and configuration

- Base API URL is defined in `src/config/api.js` as `BASE_URL` (default: `http://localhost:3001/api`).
  - For iOS simulator, `localhost` usually works.
  - For Android emulator use the emulator host mapping (e.g. `10.0.2.2:3001` for Android emulator) or your machine IP if running on a device.
  - To use a physical device, set `BASE_URL` to your machine's LAN IP (eg `http://192.168.1.100:3001/api`) and ensure the device can reach the machine.

## Authentication runtime contract

- Stored keys in AsyncStorage (used by `AuthContext`):
  - `auth_token` — string (JWT or opaque token)
  - `auth_user` — JSON stringified user object

- `AuthContext` exposes:
  - state: `user: User | null`, `token: string | null`, `isLoading: boolean`, `isAuthenticated: boolean`
  - actions: `login(email, password)`, `register(userData)`, `logout()`, `updateProfile(profileData)`

- On login/register AuthContext expects `ApiService.login` / `register` to return a response shaped like:
```json
{
  "data": {
    "user": { /* user object */ },
    "token": "<authToken>"
  }
}
```
After success it stores `auth_token` and `auth_user` in AsyncStorage and calls `ApiService.setToken(authToken)`.

## ApiService (runtime contract)

- The `ApiService` singleton in `src/services/api.js`:
  - Maintains `token` in-memory and uses it to include `Authorization: Bearer <token>` header for requests when present.
  - Exposes `setToken(token)`, `getToken()`, and many endpoint helpers.
  - Uses `BASE_URL` from `src/config/api.js` and builds URLs as `${BASE_URL}${endpoint}`.
  - Generic `request(endpoint, options)` performs fetch and expects JSON body. If `response.ok` is false, it throws an Error using `data.message` or a default message.

- Header behavior: always sends `Content-Type: application/json`; adds `Authorization` when token present.

- Common expectations for server responses used by the app:
  - Auth endpoints: `{ data: { user, token } }`
  - Profile endpoints: `{ data: user }` or `{ data: updatedUser }`
  - Product list endpoints may return paginated structures, often under `data` (e.g. `data: { items: [...], page: n, total: m }`) — front-end code expects at least `data` to exist; adapt if backend differs.
    - Note (pagination/infinite-scroll): the homepage product feed (`RentHubHomepage`) now requests `page` and `limit` on `/products` and implements an infinite scroll using React Native's `FlatList`. The feed will:
      - pass `page` and `limit` as query params to `/products` (via `ApiService.getProducts(filters)`),
      - prefer and consume an explicit `pagination` envelope from the API (e.g. `{ pagination: { page, total_pages } }`) when present,
      - fall back to a simple heuristic: if returned items.length < limit then there are no more pages,
      - support pull-to-refresh (reloads page 1 + header data) and avoids duplicate concurrent page requests.

## Key endpoints (from `ApiService`) — method summary and expected params

- Auth
  - POST `/auth/register` — body: { email, password, first_name, last_name, phone? } -> { data: { user, token } }
  - POST `/auth/login` — body: { email, password } -> { data: { user, token } }
  - GET `/auth/profile` -> { data: user }
  - PUT `/auth/profile` — body: partial user -> { data: updatedUser }

- Products
  - GET `/products` — optional query filters -> { data: <list or paginated> }
  - Note: the frontend now sends `page` and `limit` query params to this endpoint for the homepage feed (infinite scroll). The endpoint should honor `page`/`limit` and preferably return a pagination envelope when possible.
  - GET `/products/featured`
  - GET `/products/:id` -> { data: product }
  - POST `/products` — create
  - PUT `/products/:id` — update
  - DELETE `/products/:id` — delete
  - GET `/products/my` — query pagination -> owner products
  - GET `/products/:id/bookings` -> { data: bookings }

- Availability & rental
  - GET `/products/:id/availability?start_date=...&end_date=...`
  - POST `/products/:id/rental-request` -> create rental request
  - GET `/products/rental-requests` (filters: type, status)
  - PUT `/products/rental-requests/:requestId` — update rental request
  - POST `/products/rental-requests/:id/payment` -> payment
  - POST `/products/rental-requests/:id/verify-otp` -> verify OTP
  - POST `/products/rental-requests/:id/rent-out` -> rent out with OTP

- Reviews
  - GET `/reviews/product/:productId` (page, limit)
  - POST `/reviews/product/:productId` -> create review

- Categories
  - GET `/categories`
  - GET `/categories/:id`

- Chat
  - GET/POST `/chat/product/:productId` (get or create chat)
  - GET `/chat/:chatId/messages`
  - POST `/chat/:chatId/messages`
  - GET `/chat` -> list chats

- AI-Assist
  - POST `/products/ai-suggest` — body: multipart/form-data with 'image' field -> { success: true, data: { name?, description?, specifications? } }

Note: The app code assumes the server returns JSON and that the response object contains a `data` property used by many callers (see `AuthContext` for examples). If the backend uses a different envelope, update `ApiService.request` mapping.

## Types (observed)

- `User` shape (from `AuthContext`):
  - id, email, first_name, last_name, phone?, profile_image_url?, is_verified: boolean, is_active: boolean

- `Product` (example from `App.tsx`):
  - id: string, name: string, daily_rate: number, rating: number, images: string[], security_deposit?: number, distance: string, discount?: number

When adding more types, prefer creating/augmenting `src/types/*` files.

## AI-Assist feature

- **Integration**: AddProductScreen includes AI-powered image analysis that auto-fills product details
- **User flow**: Users can take/select photos via "AI Assist" button to automatically populate name, description, and specifications
- **API integration**: Uses `ApiService.aiSuggestProduct()` method with FormData containing image file
- **User experience**: Shows loading indicator during AI processing, displays success/error alerts
- **Fallback behavior**: Only fills empty form fields, allows users to edit/override AI suggestions
- **Image handling**: Supports both camera capture and gallery selection with standard React Native image picker
- **Error handling**: Graceful error messages when AI processing fails or returns unusable data

## Developer workflows and tips

- Changing API base URL
  - Edit `src/config/api.js` and set the correct `BASE_URL` for your environment. For CI or environment-specific configuration consider introducing `.env` and react-native-config.

- Running locally
 1. `npm install`
2. `npx pod-install ios` (macOS for iOS pods)
3. `npm run start` (Metro)
4. `npm run ios` or `npm run android`

- Debugging network requests
  - Use Flipper or React Native Debugger to inspect network and logs.
  - For fast local testing from devices/emulators: remember emulator host mappings (`10.0.2.2` for Android emulator) or use your LAN IP.

- Running tests / lint
  - `npm run test` runs Jest tests.
  - `npm run lint` runs ESLint.

## Adding a new API call (recommended steps)

1. Add helper in `src/services/api.js` following existing patterns (use `this.request`).
2. Add/update TypeScript types (create or update `src/types/` files).
3. Add unit tests for the caller component/hook or small integration tests with a mocked `fetch`.
4. Update components or contexts that consume it, and ensure they handle loading/error states.
5. Run `npm run test` and `npm run lint`.

## AI-Assist development notes

- The AI feature is implemented in `AddProductScreen.tsx` with `pickImageForAi()`, `processImageWithAi()` functions
- Uses `react-native-image-picker` for image selection/capture with optimized settings (1024x1024, 0.8 quality)
- FormData construction requires `as any` type casting due to React Native's FormData implementation
- Backend expects multipart uploads with 'image' field name and supports common image formats
- Loading states are managed with `isAiProcessing` boolean to prevent multiple concurrent requests
- AI suggestions only populate empty form fields to avoid overwriting user input

## Trust Score

- Purpose: Surface a borrower's trust score (0-100) and history to lenders and allow borrowers to view their own score and history.
- Frontend changes:
  - `ApiService.getMyTrustScore(page, limit)` added to call `GET /api/v1/users/me/trust-score`.
  - `src/components/TrustScoreDisplay.tsx` — small visual component that shows the numeric score and can be tapped to open history.
  - `src/components/TrustScoreHistoryScreen.tsx` — modal screen that lists paginated trust score events and displays the current score.
  - `src/components/ProfileScreen.tsx` — integrated `TrustScoreDisplay`; the screen fetches the current score on mount and opens the history modal when tapped.
  - `src/contexts/AuthContext.tsx` — user type augmented with optional `trust_score?: number` so profile data may include the stored score when present.

API contract and UX expectations:
- Endpoint: `GET /api/v1/users/me/trust-score?page=1&limit=50` returns `{ success: true, data: { trust_score, events: [...], pagination: { page, per_page, total, total_pages } } }`.
- The frontend shows the stored `user.trust_score` immediately (fallback) and updates with the server response when available. Tapping the score opens the history modal which fetches paginated events.
- Weighting: initial backend implementation applies +5 for `rental_completed` events and -10 for `dispute_filed` events (this is in `TrustScoreService.applyEvent`).

Developer notes:
- Ensure the backend migrations are run against the same database used by the running server. If the history call returns "relation \"trust_score_events\" does not exist", run `npm run migrate` from the `backend/` folder (or use `npm run setup-db-seed`).
- Consider adding a read-only public endpoint so lenders can fetch another user's score (with access rules), or add this to the product/booking detail endpoints if you prefer to bundle borrower metadata.

## Error handling and observability

- `ApiService.request` logs errors to console with details (message, status, url, config). Components should catch thrown errors and surface user-friendly messages.
- Consider adding centralized error-to-UI patterns (toasts) and an analytics/error-reporting integration (Sentry, etc.) for production.
- `ApiService.aiSuggestProduct()` method handles both FormData uploads and base64 string payloads with custom fetch implementation for multipart data.

## Quality gates

- Local checks to run before PR:
  - Build + start Metro
  - Unit tests: `npm run test`
  - Linting: `npm run lint`
  - Manual smoke: run on iOS and Android simulators

## Next improvements (low-risk suggestions)

- Extract network response envelope mapping to a small adapter so the app doesn't rely on `response.data` being present everywhere.
- Add more TypeScript types for ApiService responses and enforce them in components.
- Add test coverage for `AuthContext` flows (login/logout/loadStoredAuth).

## Where to look in the repo

- Entry: `App.tsx`
- API config: `src/config/api.js`
- Network layer: `src/services/api.js`
- Auth state: `src/contexts/AuthContext.tsx`
- Components: `src/components/*` (including AI-assist in `AddProductScreen.tsx`)
- Tests: `__tests__/`

---