# Daymark — IT109 Todo Calendar

Daymark is a localhost demo with a Nuxt frontend and a NestJS API. It stores each user's tasks as private Google Calendar events. A second screen demonstrates CRUD-shaped requests to a public practice API.

## Requirements

- Node.js 22.22.3 or newer and npm (the included `.nvmrc` selects Node 26)
- A Google Cloud project with the Google Calendar API enabled
- A Google OAuth web client for the local callback

The current Nuxt installation guide requires Node.js 22 or newer. The Nest CLI requires Node.js 22.22.3 or newer on the 22.x line. See the [Nuxt installation guide](https://nuxt.com/docs/getting-started/installation) and [NestJS first steps](https://docs.nestjs.com/first-steps).

## Run locally

Use two terminals from this project directory.

### 1. Configure and start the API

```sh
cd backend
cp .env.example .env
npm install
npm run start:dev
```

Edit `backend/.env` before connecting Google:

```dotenv
PORT=3001
FRONTEND_URL=http://localhost:3000
SESSION_SECRET=use-a-random-value-at-least-32-characters-long
GOOGLE_CLIENT_ID=...
GOOGLE_CLIENT_SECRET=...
GOOGLE_REDIRECT_URI=http://localhost:3001/api/auth/google/callback
DEMO_API_BASE_URL=https://jsonplaceholder.typicode.com
```

Create a **Web application** OAuth client in Google Cloud. Enable the Google Calendar API, add `http://localhost:3000` as an authorized JavaScript origin, and add this exact authorized redirect URI:

```text
http://localhost:3001/api/auth/google/callback
```

The redirect URI must match the value in `.env`. Add the Google account you'll use for the demo as a test user if the consent screen is in testing mode. The app requests profile/email and the `calendar.events` scope. Follow Google's [web-server OAuth guide](https://developers.google.com/identity/protocols/oauth2/web-server) for the current Cloud Console steps.

### 2. Start the frontend

```sh
cd frontend
cp .env.example .env
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Keep the host as `localhost` in both apps so the browser sends the session cookie to the API.

## Google Calendar behavior

The browser is redirected to Google for consent. The API validates OAuth `state`, exchanges the returned code, and stores the user's tokens in a server-side session. Tokens and the client secret never go to the Nuxt app. The browser receives only an `HttpOnly`, `SameSite=Lax` session cookie.

This project uses an in-memory session store for a single-process classroom demo. Restarting the backend clears sessions, so connect again. A production deployment needs a persistent session store, HTTPS, and a reviewed OAuth consent configuration.

Calendar mapping:

| App field | Google Calendar event field |
| --- | --- |
| `id` | Event ID |
| `title` | `summary` |
| `dueAt` | `start.dateTime` |
| Duration | 30 minutes (`end.dateTime`) |
| `description` | `description` |
| `completed` | Private extended property `daymarkCompleted` |
| App-owned event marker | Private extended property `daymarkTodo=true` |

Only events created by Daymark are listed. Their private marker keeps unrelated events in the user's calendar out of the task list. Google documents private event metadata in its [extended properties guide](https://developers.google.com/workspace/calendar/api/guides/extended-properties).

### Calendar API routes

All routes use `http://localhost:3001/api` and the browser session cookie.

| Method | Route | Purpose |
| --- | --- | --- |
| `GET` | `/auth/status` | Check connection state |
| `GET` | `/auth/google` | Start Google OAuth in a browser |
| `GET` | `/auth/google/callback` | OAuth redirect target |
| `POST` | `/auth/disconnect` | Clear this browser session |
| `GET` | `/todos` | List Daymark events |
| `POST` | `/todos` | Create a Calendar event |
| `PATCH` | `/todos/:eventId` | Change title, due time, notes, or completion |
| `DELETE` | `/todos/:eventId` | Delete the Calendar event |

Example create request:

```http
POST /api/todos
Content-Type: application/json

{
  "title": "Prepare the project demo",
  "dueAt": "2026-12-12T09:30:00.000Z",
  "description": "Check the OAuth connection and Postman requests."
}
```

The Nest validation pipe rejects unknown fields, blank/long titles, malformed timestamps, and invalid completion values. Calendar errors and expired authorization return readable API errors for the UI.

## Secondary public API demo

The API playground proxies `/todos` requests to [JSONPlaceholder](https://jsonplaceholder.typicode.com/), a public sample API. This supports GET, POST, PUT, PATCH, and DELETE without a key. Its write operations are simulated: a successful response does not change the next GET result. The UI displays that behavior because it is useful when explaining the difference between an accepted write and persistent storage. See the [JSONPlaceholder project](https://github.com/typicode/jsonplaceholder).

The Postman API Network's current [Public REST APIs collection](https://www.postman.com/cs-demo/public-rest-apis/collection/tfzpqfc/public-rest-apis) lists public lookup services; the published request list does not expose a full CRUD resource. JSONPlaceholder is used here to complete the assignment's CRUD demonstration. If the instructor supplied a different course-specific collection or mandates one specific source API, replace the `DEMO_API_BASE_URL` integration and Postman folder with that endpoint.

### Local demo routes

The UI and Postman collection call the Nest proxy, which returns `{ "data": ..., "note": ... }`:

| Method | Route | Upstream request |
| --- | --- | --- |
| `GET` | `/api/demo/todos?userId=1` | `GET /todos?userId=1` |
| `GET` | `/api/demo/todos/:id` | `GET /todos/:id` |
| `POST` | `/api/demo/todos` | `POST /todos` |
| `PUT` | `/api/demo/todos/:id` | `PUT /todos/:id` |
| `PATCH` | `/api/demo/todos/:id` | `PATCH /todos/:id` |
| `DELETE` | `/api/demo/todos/:id` | `DELETE /todos/:id` |

Field mapping for the API playground:

| Playground field | JSONPlaceholder field | Notes |
| --- | --- | --- |
| `id` | `id` | Numeric sample record ID |
| `userId` | `userId` | Sample owner; defaults to `1` on create |
| `title` | `title` | Todo text |
| `completed` | `completed` | Boolean status |

## Postman

Import [`postman/daymark.postman_collection.json`](postman/daymark.postman_collection.json). Set `baseUrl` to `http://localhost:3001/api`; `upstreamUrl` is prefilled with the public service. The collection includes local proxy requests and direct upstream CRUD-shaped examples.

The Google Calendar routes require an authenticated browser session. Connect through the app first, then copy the `daymark.sid` cookie value into the Postman collection variable `sessionCookie`; the Calendar requests send it as a `Cookie` header. Avoid exporting or sharing a collection with a real session value.

The primary app flow is best demonstrated in the browser: connect Google Calendar, create a task, edit it, mark it complete, then delete it. The API playground can then show public API responses and the non-persistence behavior.
