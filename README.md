# HRIS staff portal

The HRIS frontend is a React 19 and TypeScript 6 single-page application built with Vite 8. It provides sign-in with authenticator support, account recovery, a permission-aware dashboard, password changes, sign-out and six searchable, read-only directories. Identity and Organization have working pages. The other 18 business modules have entry points for future development.

[Local setup](#local-setup) · [Configuration](#configuration) · [Verification](#verification) · [Deployment](#deployment) · [Architecture](#architecture) · [Troubleshooting](#troubleshooting)

## Local setup

Use Node.js 24 and npm in Windows CMD. This repository has its own Git history and [package lock](package-lock.json). The example paths assume it sits inside the backend checkout as `ui_hris`. The frontend can also be checked out independently.

**Start the API.** Complete the backend README's signing key and database setup once. If the API is already running, check [health](http://localhost:5068/health) and skip the first command block.

```cmd
cd /d C:\Development\HrisSys
dotnet run --project src\HrisSys.Api --launch-profile http
```

**Start the portal in a second CMD window.** Use `npm ci` on first checkout or after the lockfile changes. It replaces the local dependency installation. For an initialized checkout, run `npm run dev`.

```cmd
cd /d C:\Development\HrisSys\ui_hris
node --version
npm --version
npm ci
npm run dev
```

Open [http://localhost:5174](http://localhost:5174). Sign in with an active account. The initial username is `administrator` and the password is chosen during backend setup. After any required verification, sign-in opens `/dashboard` unless a mandatory password change redirects to `/account`.

## Configuration

| Setting | Default | Where to change it |
| --- | --- | --- |
| API origin | `http://localhost:5068` | `VITE_API_BASE_URL` before starting Vite or building |
| Portal origin | `http://localhost:5174` | [Vite server settings](vite.config.ts) |
| Allowed browser origin | `http://localhost:5174` | Backend `Cors__Origin`, matching the portal URL exactly |

Defaults work without a local override. To customize the API address, create a local copy of the [example](.env.example) once, edit it and restart Vite.

```cmd
if not exist .env.local copy .env.example .env.local
```

Use the API origin without a trailing slash or `/api` suffix. The client appends paths such as `/api/users/me`. **All `VITE_*` values are public in the built application.** Never put signing keys, administrator passwords, tokens, private registry credentials or SQL connection strings in frontend configuration.

## Account security

- If prompted for two-step verification, enter an authenticator code or one unused recovery code. To enroll, select **Start setup**, enter the displayed key in a TOTP authenticator app or open the app link, then confirm the generated code. Save the single-use recovery codes securely before signing in again. You can also start enrollment from **Account**.
- A mandatory password change limits navigation to **Account** until you change your password. New passwords must be 12 to 128 characters. Changing your password ends the session.
- **Forgot password?** requests a reset email. The portal gives the same success message regardless of account existence. Email links use `/reset-password#token=…`, `/verify-email#token=…` or `/accept-invitation#token=…`. The portal reads the fragment into memory and removes it from the address bar. If you reload before finishing, reopen the original link. Email verification requires a button click.
- Sign-out immediately clears the local session and requests server revocation. If revocation fails, the portal warns you and uses a non-secret sign-out flag to prevent automatic restoration where browser storage is available. On a shared computer, clear site data if revocation cannot be confirmed.

## Verification

Run these commands from the frontend root. The tests use mocked HTTP responses and require no SQL Server or live API.

```cmd
npm run lint
npm test
npm run build
```

| Command | Purpose |
| --- | --- |
| `npm run test:watch` | Rerun Vitest during development |
| `npm run build` | Type-check and generate static assets under `dist` |
| `npm run preview -- --port 5174 --strictPort` | Serve the last build locally after stopping the dev server. The default backend already allows this origin. |
| `npm audit` | Check dependencies against the configured npm registry. Review findings before upgrading. |

For an end-to-end check, sign in, refresh a permitted directory URL, search the list, then sign out. Reopening the protected page should return to login. Use an account without the relevant permission to verify that direct navigation is denied.

## Deployment

1. Install dependencies with `npm ci` in a clean build environment. Run lint and tests. Set the public API origin **before** the production build. Replace the example domain with the actual API host.

   ```cmd
   set "VITE_API_BASE_URL=https://api.example.com"
   npm run build
   set "VITE_API_BASE_URL="
   ```

2. Publish only `dist/` to an HTTPS static host at the origin root. Vite embeds the API origin during compilation. Changing the server environment after deployment requires a new build to change that URL.
3. Configure the host to serve existing assets directly and return `index.html` for browser routes such as `/organization/employees`. Exclude missing static files and API paths from this fallback. If the API shares the origin, route `/api/*` to ASP.NET Core first.
4. Set the backend's `Cors__Origin` to the exact public portal origin. Use same-site HTTPS origins for the portal and API so the browser can send the HttpOnly refresh cookie. Allow credentialed CORS requests, `Authorization`, `Content-Type` and `X-HRIS-CSRF`, and expose `X-Total-Count` to the portal. Restrict the site's Content Security Policy to trusted sources and permit requests to the API in `connect-src`.
5. Revalidate `index.html` on each visit. Cache fingerprinted assets with long immutable lifetimes. Deploy assets and HTML together and retain the previous build for rollback. Test login, deep links, authorization and logout after deployment.

Keep employee exports, private documents and credentials outside `public/` and the build workspace. Git ignore rules do not prevent Vite from copying files in `public/` into a release.

## Architecture

| Directory | Responsibility |
| --- | --- |
| `src/app` | Module registry, providers, React Router guards and Redux Toolkit session state |
| `src/features` | Business modules plus shared authentication and dashboard features |
| `src/components` | Shared layout, directory view and shadcn/ui controls using Base UI and Tailwind CSS |
| `src/services` | HTTP transport and session rejection handling |
| `src/types`, `src/lib` | Shared TypeScript contracts and utilities |
| `src/test` | Vitest and React Testing Library setup |

The 20 business modules live under `src/features`. Folder names use lowercase and hyphens, so PersonnelActions maps to `personnel-actions` and EmployeeRelations maps to `employee-relations`. Each module exports one typed definition from `module.ts`. The shared `auth` and `dashboard` features support all modules.

- [Module registry](src/app/config/modules.ts) collects the definitions. A route declares its URL, permission, labels, icon and lazy page import. Empty route arrays keep the 18 future modules out of navigation.
- [AppRouter](src/app/router/AppRouter.tsx) composes protected routes. [AppLayout](src/components/layout/AppLayout.tsx) and the dashboard use the same metadata for navigation. Login leads to the dashboard. A required password change takes priority.
- [AppProviders](src/app/providers/AppProviders.tsx) provides the Redux store for local session state and TanStack Query for server data. Scope query keys by module and resource. Sign-out clears cached data.
- [API client](src/services/api-client.ts) centralizes the base URL, JSON requests, bearer token, cancellation and error handling. Every request includes credentials and `X-HRIS-CSRF: 1`. The server enforces every permission. The portal gets effective permissions from `/api/users/me`.
- [Session handling](src/features/auth/api/session.ts) uses `POST /api/users/refresh` on startup and near access-token expiry. The browser manages the HttpOnly cookie. Concurrent requests in a tab share a refresh, and Web Locks serialize cookie changes across tabs in supported browsers. Other browsers serialize within each tab. A protected request can retry once after a 401. Failed renewal or a rejected retry ends the local session. Login, verification and refresh can each return an MFA challenge instead of a session.

### Available read-only directories

Identity requests 25 records per page with `page` and `pageSize`. The response array contains one page, and `X-Total-Count` determines whether another page is available. Search filters the current page and clears when you switch pages. Organization continues to search the entire returned list.

| Module | Route | Backend GET | Permission |
| --- | --- | --- | --- |
| Identity | /users | /api/users | identity.users.read |
| Identity | /identity/roles | /api/roles | identity.roles.read |
| Identity | /identity/permissions | /api/permissions | identity.permissions.read |
| Organization | /organization/employees | /api/organization/employees | employees.read |
| Organization | /organization/departments | /api/organization/departments | departments.read |
| Organization | /organization/positions | /api/organization/positions | positions.read |

### Adding a feature

Use [Departments](src/features/organization/departments) as a reference. Verify the endpoint, response DTO and permission in the backend first.

```text
src/features/organization/
  module.ts
  departments/
    api/department-api.ts
    hooks/use-departments.ts
    pages/DepartmentsPage.tsx
    schemas/department-schema.ts
```

1. Define the response fields used by the page with Zod and infer their TypeScript type. Add local components, types and utilities when needed.
2. Call `apiRequest` from the feature API file. Use an explicit method and body for writes. Pass the query's abort signal for reads. Validate responses before caching them.
3. Expose the request through a query hook. For writes, invalidate the affected query keys after success.
4. Render the hook result in the page. Keep feature-specific UI inside the feature and reusable components under `src/components`.
5. Add the route in the module definition. Test both authorized and forbidden access, request mapping and relevant validation. No extra router or dashboard registration is needed.

Use React Hook Form and Zod for forms. Keep server data in TanStack Query. Store only local application state in Redux. Access tokens and pending MFA challenges exist only in memory. Startup removes the legacy `hris.session` entry from session storage. Permission checks in the browser control visibility. The API must authorize every operation.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Port 5174 is occupied | Stop the other local server or update Vite and the allowed backend origin together. Vite uses strict port selection. |
| Cannot reach the server | Check the API health endpoint, browser network errors, TLS and the build-time API URL. |
| Login succeeds but a link is missing | Check effective permissions and required password changes on `/api/users/me`. Sign in again after role changes. |
| Login works but reload requires another sign-in | Check that the browser accepted the refresh cookie, both origins use the same site and the API permits credentialed requests. |
| HTTP 401 or 403 | A rejected session requires sign-in. For forbidden access, check the matching permission in the table above. |
| Refreshing a directory gives 404 | Configure the host's browser-route fallback to `index.html`. |

## Repository hygiene

Commit the lockfile, source, tests, [sanitized environment example](.env.example) and shared tool configuration. The [ignore rules](.gitignore) cover installed dependencies, local settings, reports, credentials and generated files. Check `git status --short --untracked-files=all` and `git diff --cached` before committing. Use synthetic fixtures in tests. If a secret reaches Git or a browser bundle, revoke or rotate it immediately.
