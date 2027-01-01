# HRIS staff portal

The HRIS frontend is a React 19 and TypeScript 6 single-page application built with Vite 8. It provides sign-in with authenticator support, account recovery, a permission-aware dashboard, password changes, sign-out, company administration and switching, database-driven menu management, Approvals workflow management and route preview, employee Biometrics IDs, read-only Raw Attendance Logs, and Personnel Management reference data and employment contracts.

## Recruitment Management

Select one company and open **Recruitment Management → Recruitment Settings** (`/recruitment/settings`). The page presents recruitment reference values and ordered pipelines in one workspace. Users need `recruitment.settings.read` to open it and `recruitment.settings.manage` to save changes. Stage order can be changed with labeled buttons in the pipeline editor.

**My Manpower Requests** (`/recruitment/my-manpower`) lets an employee prepare requests for their department, attach supporting files and track the approval cycle. **Manage Manpower Requests** (`/recruitment/manpower`) gives authorized staff a company queue and a return for correction action. Proposed compensation uses separate read and manage permissions.

**Job Requisitions and Vacancies** (`/recruitment/vacancies`) shows approved demand, available headcount, vacancy details and assignments. **Job Postings** (`/recruitment/postings`) manages internal and external channels and previews job content from the underlying vacancy.

**Candidates** (`/recruitment/candidates`) provides profiles, private documents, notes and a record of applications to individual vacancies. **Talent Pool** (`/recruitment/talent-pool`) uses the same profiles and filters candidates by availability and the categories they have consented to join. Duplicate review requires a separate merge grant and a recorded reason.

Public careers start at `/careers` or `/careers/:company`. The flow includes public job search, company privacy notices, verified online applications, optional resumes and a private tracking code. Authenticated employees use **Internal Job Opportunities** (`/recruitment/opportunities`) and **My Applications** (`/recruitment/my-applications`). These use the selected company employment and let employees select eligible documents already in Employee Files.

## Employees and Biometrics IDs

Employees can optionally store a company-scoped Biometrics ID of up to 50 characters. Enter it in the **Biometrics ID** field on the employee create or edit form. Leading zeros are preserved, whitespace is trimmed on save, and a blank value is submitted as `null`. The ID appears on the employee directory row, details dialog, profile overview and employment tab. The directory search matches employee number, name or Biometrics ID. Reusing an ID previously assigned to another employee is rejected by the API. Saving requires the existing employee write permissions.

The existing Employee 201 profile is the central workspace for Organization-owned personal records and Employee Files, plus permission-gated read projections of Personnel Management contracts/movements and Employee Relations history. Employee Files uses the existing document types, private storage and version history; documents are archived rather than permanently deleted. Source records remain editable in their owning module. The backend [Employee 201 and Employee Files guide](https://github.com/jhsz0412/api_hris/blob/dev/docs/EMPLOYEE_201_FILES.md) records the ownership audit and known gaps.

## Raw Attendance Logs

Attendance Applications will reuse the Timekeeping workspace and the existing CTO and Change Schedule owner workflows. Raw Attendance Logs remains the source of biometric evidence.

Attendance Applications and My Attendance Applications share the type selector, company-scoped application list and draft editor. Use the selector to open CTO and Change Schedule in their owning workspaces.

My Attendance Applications shows employee CTO balances and usage from the existing ledger and opens a preselected CTO draft in My Leave.

Change Schedule lets employees load future published dates, select replacements by row, preview the revised shifts and submit the dates in one application.

The DTR form supports multiple correction lines, shows the assigned shift and original punches, and previews the requested changes before submission.

Attendance Applications shows an evidence-based tardiness estimate and previews requested undertime against the published shift.

The Official Business form previews offsite hours from published work intervals and includes the destination, visit purpose and activity details.
The Biometrics Data workspace reuses the raw attendance route, company selector and Timekeeping read permission.
The Remote Work form previews planned days and hours and captures location, breaks, deliverables and optional contact availability.
Attendance Overview and Attendance Applications share department, employment and application filters with an approved exception calendar. Rest Day Work previews net hours on a published rest day and links to Overtime when needed.
Employee 201 provides a permission-gated Attendance tab, and Offboarding shows an outstanding attendance count with a link to the filtered workspace.

Choose a single company and open **Workspace → Workshift & Schedules → Raw Attendance Logs** or `/timekeeping/attendance`. The page requires `timekeeping.attendance.read` and is read-only: it has no create, edit or delete controls. The API rejects requests unless exactly one company is selected, so the page shows a selection notice instead of data for combined company selections.

The directory shows the matched employee or **Unmatched punch**, employee number, Biometric ID, original local punch timestamp with its source time zone, punch state (for example Check In (0) or Check Out (1)), device terminal and area, and source system. Imported rows are paged server-side and can be filtered by employee, inclusive **From** and **To** dates on the original local punch date, and cleared with **Clear filters**. Punch timestamps are displayed as received without browser time-zone conversion. Rows with `source_system = Simulation` show a **Simulated** badge and the page displays a notice that simulated rows are development demonstration data, not live device captures. Unmatched punches remain visible to company-wide readers but are hidden from scoped readers unless their employee falls inside the reader's scope. See the backend [biometric attendance guide](https://github.com/jhsz0412/api_hris/blob/dev/docs/BIOMETRIC_ATTENDANCE.md).

## Personnel Management

Choose one company and open **Workspace > Personnel Management > Contract Types** (`/personnel/contract-types`) or **Movement Types** (`/personnel/movement-types`). Contract Types requires `personnel.contract-types.read`; Movement Types requires `personnel.movement-types.read`. Each page lists the selected company's reference types with client-side search, row details, create/edit dialogs and activate/deactivate actions. Write controls (`New contract type` / `New movement type`, `Edit`, `Activate`/`Deactivate`) are visible only with the matching `.manage` permission.

Forms validate required code and name, maximum lengths (code 30, name 100, description 500) and the allowed code characters, trim values on save, submit blank descriptions as `null`, and send `rowVersion` on edits and status changes to detect concurrent edits. Pages show a company-selection notice when no company is selected, use the explicit write company for changes and reload when the company selection changes. See the backend [personnel management guide](https://github.com/jhsz0412/api_hris/blob/dev/docs/PERSONNEL_MANAGEMENT.md).

**Employment Contracts** (`/personnel/contracts`) requires `personnel.contracts.read` for the selected company. Choose a single company, then filter or search contracts, or switch to Upcoming expirations and set a 1–365 day window. The list and detail view keep contract, approval, signature and employment statuses separate. Details show linked renewals and amendments, approval progress, dates, versions and private attachments. Employment status comes from the employee record; when unavailable, the UI directs readers to that record. Future activation appears as a contract schedule, not an employment status.

Users with `personnel.contracts.manage` can create new, renewal and amendment drafts, link them to a previous contract, edit or cancel drafts, and submit drafts for approval. After approval, upload the signed document and confirm its attachment and signed date. Active or signed contracts can be terminated with a date and reason. All changes send `rowVersion`; reopen a contract after a concurrent update. Attachments use authenticated downloads without public file URLs. Approval progress uses the contract-scoped read endpoint; the Approvals inbox link is available for users who handle approval tasks. Employee Details shows a contract summary only for readers with `personnel.contracts.read`.

**Employee Movements** (`/personnel/movements`) requires `personnel.movements.read` for the selected company. Readers can filter by employee, movement type, status, or search text, and inspect current-vs-proposed Organization attribute diffs, effective vs actual execution dates, approval progress, destination setup notices, and private attachments. Users with `personnel.movements.manage` can create, edit, submit for approval, retry failed executions, and cancel movements, upload or remove draft attachments, and prepare cross-company transfers when authorized on both source and destination companies.

**Personnel Overview** (`/personnel/overview`) requires `personnel.overview.read`. It summarizes active, expiring and expired contracts, pending contract and movement approvals, scheduled/completed movements, and execution failures. The expiration window and inclusive effective-date range can be filtered. When multiple companies are selected, the overview combines only those selected companies and requires group-read access.

**Employment History** (`/personnel/history`) requires `personnel.history.read` and one selected company. It provides a read-only timeline of organization assignment/status changes, activated contracts and completed movements, with source, effective-date and text search filters. Event timestamps are retained as UTC on the API; the timeline is ordered by effective date and recorded time.

## Employee Relations

**Reference Data** (`/employee-relations/reference-data`) requires `employee-relations.references.read`. It manages company-scoped incident types, violation classifications, severity levels, disciplinary action types and case closure reasons. Users with `employee-relations.references.manage` can create, edit, activate and deactivate values. Rows use row-version concurrency and a single explicit company scope.

**Code of Conduct** (`/employee-relations/code-of-conduct`) requires `employee-relations.policies.read`. It manages draft/published/inactive policy versions, violation categories and policy offenses. Publishing preserves the version as historical configuration; recommended sanctions remain informational and do not determine disciplinary outcomes.

**Incident Reports** (`/employee-relations/incidents`) requires `employee-relations.incidents.read`. It provides incident list/filter/detail views, drafts, submission, assessment/dismissal controls and confidential evidence attachments for authorized users.

**Disciplinary Cases** (`/employee-relations/cases`) requires confidential case-read authorization. It provides respondent cases, linked incidents, investigator assignments, timeline history and authorized closure controls.

**Notice to Explain** (`/employee-relations/notices`) and **My Notices** (`/employee-relations/my-notices`) manage draft issuance, verified service, response deadlines and employee explanations. Issued and submitted records are retained for due process.

**Investigations** and **Notice of Decision** pages provide case evaluation, finding/evidence tracking and decision-draft workflows.

**Disciplinary Actions** tracks approved action types, effective dates and execution outcomes without directly modifying salary, attendance or termination records.

Phase 10 adds approval submission and tracking for Notices to Explain and Notices of Decision, plus disciplinary-action execution/recovery controls. Unsupported sanctions remain visible for authorized manual processing rather than automatic payroll, attendance or termination changes.

**Overview** and **Case History** provide authorized summary cards and chronological case timelines. They do not expose confidential records to users without case/history permissions.

## Approvals

Choose a company for changes and open **Administration → Approval Workflows**
to view or preview its workflows. The page requires `approvals.workflows.read`.
Administrators with `approvals.workflows.manage` can create drafts, set approval
levels and coverage, save revisions, activate or deactivate workflows, and
archive them. Use **Preview route** to check which workflow and approvers apply
to an employee on a business date. **Workspace → My Approval Inbox** shows
assigned pending tasks, request progress and audit history, and your recorded
decisions across selected companies. The inbox requires `approvals.inbox.read`.
To make a decision, choose the task's company for changes and ensure you have
`approvals.tasks.decide`. Application submission belongs to future consuming
modules.

## Application shell and company context

The application shell places the company scope control in the sidebar header,
account actions beside the theme control, and route-based breadcrumbs at the
start of the main header. The sidebar footer is reserved for HRIS branding.
The selected company IDs and separate write-company choice are kept in browser
storage and validated against `/api/companies/available` before they remain
active.

Read requests send the selected company IDs through `X-Company-Ids`; the API
validates authorization and the endpoint permission in every selected company
before applying a combined data scope. Writes use one explicit write company
through `X-Company-Id`. Company management supports authenticated PNG/JPEG logo
upload, replacement, display and removal; uploads are limited to 2 MB and
stored outside the public web root.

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

Open [http://localhost:5174](http://localhost:5174). Sign in with an active account. The initial username is `administrator` and the password is chosen during backend setup. After any required verification, sign-in opens `/dashboard` unless a mandatory password change redirects to `/account`. With one authorized company it is selected automatically; with several, choose one in the header **Company** selector.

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

## Company selection and management

The header **Company** selector loads `GET /api/companies/available`, lists only companies the account may access and automatically selects the company when exactly one is available. With several available companies, users can select one or more for combined reads and choose a separate write company. Protected pages show a selection notice instead of business data until at least one company is selected.

Changing the company selection aborts pending company-scoped requests, clears the TanStack Query cache, resets selections and remounts the protected shell and page so permissions, navigation and data are reloaded. Late responses from a previous selection are discarded. Reads send `X-Company-Ids` for the selected companies; writes and downloads send one explicit `X-Company-Id`. The server checks active membership, company status and company-scoped grants on every request, and combined reads require the endpoint permission in every selected company.

`/organization/companies` requires `companies.read`. Users with `companies.manage` and `identity.group.write` can create, update, activate/deactivate and delete unreferenced companies; deactivating a company denies business access while retaining its history. Membership editing uses `identity.group.write` and `identity.users.read` on the selected company. Company role assignments are made from **Users** on the selected company; roles and permission codes are company-scoped. The System Administrator role receives explicit `identity.group.read`/`identity.group.write` oversight by default for full access across companies; other roles receive oversight only when explicitly assigned. Employee profiles expose company employment actions for transfers, concurrent employment and additional concurrent positions; those actions require authority in the relevant companies and keep history and documents with their owning company.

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

For an end-to-end check, sign in and confirm the sidebar and breadcrumbs match the seeded navigation. Refresh a permitted URL, search a list, then sign out; reopening the protected page should return to login. Open `/navigation/menus` with `navigation.menus.read` to inspect Structure, Preview and Audit history. Use an account without the page permission to verify that the route is denied and its menu item is hidden, and a read-only account to verify that management controls are hidden.

## Deployment

1. Install dependencies with `npm ci` in a clean build environment. Run lint and tests. Set the public API origin **before** the production build. Replace the example domain with the actual API host.

   ```cmd
   set "VITE_API_BASE_URL=https://api.example.com"
   npm run build
   set "VITE_API_BASE_URL="
   ```

2. Publish only `dist/` to an HTTPS static host at the origin root. Vite embeds the API origin during compilation. Changing the server environment after deployment requires a new build to change that URL.
3. Configure the host to serve existing assets directly and return `index.html` for browser routes such as `/organization/employees`. Exclude missing static files and API paths from this fallback. If the API shares the origin, route `/api/*` to ASP.NET Core first.
4. Set the backend's `Cors__Origin` to the exact public portal origin. Use same-site HTTPS origins for the portal and API so the browser can send the HttpOnly refresh cookie. Allow credentialed CORS requests and the `Authorization`, `Content-Type` and `X-HRIS-CSRF` headers. Restrict the site's Content Security Policy to trusted sources and permit requests to the API in `connect-src`.
5. Revalidate `index.html` on each visit. Cache fingerprinted assets with long immutable lifetimes. Deploy assets and HTML together and retain the previous build for rollback. Test login, deep links, authorization and logout after deployment.

Keep employee exports, private documents and credentials outside `public/` and the build workspace. Git ignore rules do not prevent Vite from copying files in `public/` into a release.

## Architecture

| Directory | Responsibility |
| --- | --- |
| `src/app` | Module registry, providers, React Router guards and Redux Toolkit session state |
| `src/features` | Business modules plus shared authentication and dashboard features |
| `src/components` | Shared layout with database-driven sidebar and breadcrumbs, responsive directory components (`DirectorySurface`, `DirectoryRows`, `DirectoryState`, `DirectoryActions`) and UI controls using Base UI and Tailwind CSS |
| `src/services` | HTTP transport and session rejection handling |
| `src/types`, `src/lib` | Shared TypeScript contracts and utilities |
| `src/test` | Vitest and React Testing Library setup |

The 22 business modules live under `src/features`. Folder names use lowercase and hyphens, so PersonnelManagement maps to `personnel-management`, PersonnelActions maps to `personnel-actions` and EmployeeRelations maps to `employee-relations`. Each module exports one typed definition from `module.ts`. The shared `auth` and `dashboard` features support all modules.

Directory and list pages across Identity, Organization, Navigation, Scheduling, Timekeeping, Personnel Management and Account use the shared responsive directory pattern in `src/components/directory/` (`DirectorySurface`, `DirectoryRows`, `DirectoryState` and `DirectoryActions`). See [DESIGN_SYSTEM.md](DESIGN_SYSTEM.md) for the component contract, row/action conventions and responsive layout rules.

- [Module registry](src/app/config/modules.ts) collects the definitions. A route declares its URL, permission, labels, icon and lazy page import. Empty route arrays keep the 14 future modules out of the router and dashboard quick links. The backend Navigation module supplies the sidebar.
- [AppRouter](src/app/router/AppRouter.tsx) composes protected routes and permission guards. [AppLayout](src/components/layout/AppLayout.tsx) renders the shared shell and database-driven sidebar and breadcrumbs; the dashboard uses module metadata for quick links. Login leads to the dashboard. A required password change takes priority and hides the database navigation until the password is changed.
- [AppProviders](src/app/providers/AppProviders.tsx) provides the Redux store for local session state and TanStack Query for server data. Scope query keys by module and resource, and by company when data is company-owned. Sign-out and company switches clear cached data. [Company context](src/services/company-context.ts) tracks selected company IDs, the write-company choice, request abort signal and generation used to discard stale responses.
- [API client](src/services/api-client.ts) centralizes the base URL, JSON requests, bearer token, company headers, cancellation and error handling. Every request includes credentials and `X-HRIS-CSRF: 1`. The server enforces every permission and company boundary. `/api/users/me` currently returns the union of selected-company permission codes, while combined API operations require permission in every selected company. The portal may therefore display a menu item or control that receives a 403; treat UI permission checks as visibility hints.
- [Session handling](src/features/auth/api/session.ts) uses `POST /api/users/refresh` on startup and near access-token expiry. The browser manages the HttpOnly cookie. Concurrent requests in a tab share a refresh, and Web Locks serialize cookie changes across tabs in supported browsers. Other browsers serialize within each tab. A protected request can retry once after a 401. Failed renewal or a rejected retry ends the local session. Login, verification and refresh can each return an MFA challenge instead of a session.

### Database-driven navigation

- [SidebarNavigation](src/features/navigation/components/SidebarNavigation.tsx) loads sections, groups and items from `GET /api/navigation/tree` through [use-navigation.ts](src/features/navigation/hooks/use-navigation.ts). The request is enabled only after the account loads and no mandatory password change is pending. The API returns only active, visible items allowed by the user's effective permissions; groups with no visible children are omitted.
- The sidebar highlights the active route (including prefix matches), expands groups containing the active route, supports nested items, and renders external links with `noopener noreferrer` when requested. It collapses to an icon rail on desktop, persists that preference in `localStorage` under `hris.sidebar.collapsed`, opens as a drawer on small screens, and shows loading, empty and error states with Retry.
- [Breadcrumbs](src/components/layout/Breadcrumbs.tsx) derives the section and item trail from the same navigation tree, starting with `Home`. `/account` and `/sso/link/complete` fall back to `Home / Account`.

### Menu Items Management

`/navigation/menus` requires `navigation.menus.read` and renders `NavigationMenusPage`. The page has three tabs: **Structure**, **Preview** (with `navigation.preview.read`) and **Audit history** (with `navigation.audit.read`).

- **Structure** lists sections and nested items inside the shared directory surface with search, counts and inactive/hidden badges. Item rows use an eye details toggle plus an overflow menu; section headers use an overflow menu. With `navigation.sections.manage` and `navigation.menus.manage`, users can create, edit and delete sections and items through dialogs. Without either management permission the page displays a read-only notice and hides edit controls.
- Section and item dialogs validate inputs. The item dialog includes a searchable PascalCase Lucide icon picker, menu type selection (group, internal link or external link), a registered-route selector for internal links, external HTTPS URL input, active/visible/searchable/new-tab flags and a searchable permission selector with All/Any match mode. Seeded system items protect their code, type, route, visibility and active state, and hide deletion.
- Drag-and-drop reorders sections and items and lets items be nested under groups in the same section. Drops send the complete ordered positions to `POST /api/navigation/items/reorder` or all section IDs to `POST /api/navigation/sections/reorder`, update grouped subtrees together and reject self-containment or cyclic drops client-side. The API revalidates hierarchy, system-menu rules and row concurrency.
- **Preview** shows the live signed-in navigation tree. With `navigation.preview.read`, selecting one or more active roles calls `POST /api/navigation/preview` and shows the combined permission codes and the menu tree those roles would receive.
- **Audit history** loads the append-only navigation log with entity type, action and search filters plus pagination. Section and item create, update, delete and reorder mutations invalidate the shared Navigation query keys so the structure, sidebar and previews refresh.

### Available pages

The table lists the primary read request and page permission for each working route. Identity pages expose write actions only when the account also has the matching management permissions; the API always rechecks every permission. The sidebar and breadcrumbs are driven by Navigation, not this table.

Paginated lists (Users, Service accounts and Identity audit) request `page` and `pageSize` (25) and expect `{ items, total }`. Raw Attendance Logs is paginated server-side with `page` and `pageSize` (50 by default, options 20/50/100, API maximum 100) and `{ items, total, page, pageSize }`. Array-based lists (Roles, Permissions, all Organization pages) are filtered on the client. Directory pages place their title, live summary, compact search/filter toolbar and optional pagination footer in `DirectorySurface`; rows use aligned/labelled `DirectoryRows` columns, quiet `DirectoryState` badges and an eye view button plus `More actions for <row>` overflow menu from `DirectoryActions` (legacy `DirectoryList` is unused). Employment types and statuses expose `employment.manage` write controls, allowed status transitions, and shared `useEmploymentReferences` helpers for employee forms. The employee directory displays employment type and status names returned by the API, and employee search matches employee number, name or Biometrics ID.

| Module | Route | Primary backend GET | Permission |
| --- | --- | --- | --- |
| Identity | /users | /api/users | identity.users.read |
| Identity | /identity/roles | /api/roles | identity.roles.read |
| Identity | /identity/permissions | /api/permissions | identity.permissions.read |
| Identity | /identity/service-accounts | /api/service-accounts | identity.services.manage |
| Identity | /identity/audit | /api/identity/audit | identity.audit.read |
| Organization | /organization/employees | /api/organization/employees | employees.read |
| Organization | /organization/companies | /api/companies and /api/company-memberships | companies.read |
| Organization | /organization/departments | /api/organization/departments | departments.read |
| Organization | /organization/positions | /api/organization/positions | positions.read |
| Organization | /organization/employment-classifications | /api/organization/employment-types and /employment-statuses | employment.read |
| Navigation | /navigation/menus | /api/navigation/sections, /items and /options | navigation.menus.read |
| Timekeeping | /timekeeping/attendance | /api/timekeeping/attendance and /options | timekeeping.attendance.read |
| Personnel Management | /personnel/contract-types | /api/personnel/contract-types | personnel.contract-types.read |
| Personnel Management | /personnel/movement-types | /api/personnel/movement-types | personnel.movement-types.read |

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
5. Add the route in the module definition for routing, permission guarding and dashboard quick links. To show the page in the database-driven sidebar, add its path to the backend Navigation route allowlist, configure a menu item under `/navigation/menus`, and grant its permission. Test authorized and forbidden access, request mapping, validation and navigation visibility.

Use React Hook Form and Zod for forms. Keep server data in TanStack Query. Store only local application state in Redux. Access tokens and pending MFA challenges exist only in memory. Startup removes the legacy `hris.session` entry from session storage. Permission checks in the browser control visibility. The API must authorize every operation.

## Leave

Administrators configure Leave Types, the Working Calendar, leave periods, opening grants and adjustments. Leave Balances requires `leave.balances.manage` in the selected company. It includes recent ledger history for each account. My Balances requires `leave.balances.read` and shows balances for the signed-in user's linked employment in the selected company. Balance writes use the explicit write company.

My Leave shows the signed-in user's application drafts. Users with `leave.applications.manage` can save calculated days and add private supporting files after saving a draft. Applying for another employment requires `leave.applications.apply-for-others`. Drafts support full days, mornings and afternoons on eligible working dates.

Submit a saved draft from its details. My Leave shows routing and approval progress. Approvers act on their assigned tasks in My Approval Inbox. A balance-bearing application reserves days while it is awaiting a decision.

My Leave supports pending cancellation and copying rejected or cancelled applications into new drafts. Leave Administration requires `leave.administration.read`. Sensitive reasons and files require `leave.administration.sensitive`, and approved cancellation requires `leave.administration.cancel` in the write company.

The Leave screens read one selected company at a time. Changing the selection clears open application and balance details. The [Leave management guide](https://github.com/jhsz0412/api_hris/blob/dev/docs/LEAVE_MANAGEMENT.md) lists the backend permissions, lifecycle and database setup commands.

Leave V2 builds on the existing Leave Types, Leave Balances, My Leave and Leave Administration workspaces. Scheduling's Working Calendar remains the company holiday and workweek editor.

Leave Types groups filing rules, entitlement and credit method, carryover and expiration, and employment eligibility in the existing editor.

Leave Balances includes a preview and execution dialog for credit operations. The balance tables show posted expiration, the next credit expiry and available CTO.

My Leave supports policy-enabled hourly filing with local time inputs for each selected work date. Calculate shows covered working minutes and the available balance for the request.

Leave Administration shows the selected company's Leave Overview and a department-filtered approved leave calendar. My Leave includes applicable policies and, for users with balance access, upcoming expiration, CTO and credit history.

## Scheduling

Shift Definitions shows company shifts, paid and unpaid breaks, expected minutes and dated previews. Creating or editing shifts requires `scheduling.shifts.manage` in the write company.

Schedule Patterns supports weekly and rotating cycles. Each cycle day selects a shift or rest, and previews use an explicit cycle anchor date.

Schedule Administration previews company employments and publishes work dates. My Schedule shows the signed-in employment's published work, rest, and missing coverage.

Working Calendar is managed by Scheduling. Existing Leave calendar links open the same page, and holiday dates override published work unless an authorized work exception applies.

Assignment previews, publication, Change Schedule and My Schedule show shift types, overnight work, intervals, breaks and flexible hours where available. Schedule Administration exposes publication history by employment and work date. Publication and direct HR overrides prompt authorized users to review and acknowledge affected Leave or Overtime records before the change can proceed.

Shift editing detects next-day end times and supports explicit overnight offsets for flexible arrival, departure and core hours. Template lines can reference existing company work locations and preview inherited shift times and total expected minutes.

Phase 7 verification passed lint, the production build and all 204 tests across 38 files. The full test suite ran with `npm test -- --maxWorkers=2`.

Change Schedule supports future shift or rest replacements through My Approval Inbox. HR can apply authorized direct overrides and resolve conflicts from the application history.

My Leave shows the actual dates, offsets and covered working times for full shifts and either half. Drafts that use the legacy workweek show day quantities. Published schedule gaps block calculation.

## Troubleshooting

| Symptom | Action |
| --- | --- |
| Port 5174 is occupied | Stop the other local server or update Vite and the allowed backend origin together. Vite uses strict port selection. |
| Cannot reach the server | Check the API health endpoint, browser network errors, TLS and the build-time API URL. |
| Login succeeds but a link is missing | Check `/api/users/me`, the selected company set and required password changes. Combined operations need the permission in every selected company. Sign in again after role changes. |
| Login works but reload requires another sign-in | Check that the browser accepted the refresh cookie, both origins use the same site and the API permits credentialed requests. |
| HTTP 401 or 403 | A rejected session requires sign-in. For forbidden access, check the matching permission in the table above. |
| Refreshing a directory gives 404 | Configure the host's browser-route fallback to `index.html`. |

## Repository hygiene

Commit the lockfile, source, tests, [sanitized environment example](.env.example) and shared tool configuration. The [ignore rules](.gitignore) cover installed dependencies, local settings, reports, credentials and generated files. Check `git status --short --untracked-files=all` and `git diff --cached` before committing. Use synthetic fixtures in tests. If a secret reaches Git or a browser bundle, revoke or rotate it immediately.

## Onboarding Management

Select one company and open **Onboarding Templates** to inspect or edit reusable checklists. Edits require the onboarding template management grant.

**Employee Onboarding** lets authorized staff initialize completed Recruitment hires or direct hires and review their assigned checklist.

The employee onboarding checklist includes task actions, history, source readiness, and assigned or overdue filters.

Under **Employee Self-Service**, **My Onboarding** shows your progress and assigned actions. Document tasks link to the existing Employee Files self-service section when permitted.

**Onboarding Overview** links company metrics to filtered employee records. Authorized HR staff can complete, reopen, or cancel onboarding from the details.

Onboarding uses the shared responsive theme and shows progress, approved waivers, and source links in context. Full frontend verification covers build, lint, and 159 tests.

**Offboarding Templates** configures company clearance checklists and ordered tasks.

**Separation Requests** supports authorized review and links existing contracts, disciplinary actions and document versions.

**Employee Offboarding** includes final clearance review, the due effective-separation queue, resumable execution status, unresolved obligations, final-pay handoff tracking, and authorized closure. Employment separation uses Organization; the UI does not calculate pay or treat unresolved clearance as a reason to delay the effective separation.

**Offboarding Overview** (`/offboarding/overview`) summarizes company-scoped request, separation, clearance and follow-up status with 12-month trends and links metrics to filtered workspaces. Case details link to Employee 201 and Employee Files only when authorized, provide a print-only clearance summary, and link to Recruitment manpower requests without creating a replacement request.

**Evaluation Templates** (`/performance/templates`) shows the selected company's evaluation types, rating scales, templates, and published revisions. Template managers can arrange weighted criteria and categories, save drafts, publish validated revisions, and deactivate templates. Rating scale and evaluation type configuration are part of the same workspace.

**Evaluation Periods** (`/performance/periods`) is where HR configures dates and eligibility, assigns employees, and tracks progress. **Employee Evaluations** (`/performance/evaluations`) shows the assigned reviewer, published criteria, deadlines, and audit history. HR can reassign the reviewer or cancel the assignment with a reason.

The **Goals and KPIs** tab in Employee Evaluations and the employee's **My Performance** workspace (`/performance/mine`) support proposals, agreement, achievement, and permission-gated Employee Files references. The backend supplies attainment and the goal's weight.

**My Performance** also supports saving and submitting self-assessment narratives, criterion ratings, and authorized evidence. The workspace shows the self-assessment deadline, current submission state, return reason, and immutable submitted versions. Assigned reviewers and authorized HR can review submitted responses and return them from Employee Evaluations.

**My review queue** in Employee Evaluations filters to the signed-in reviewer's assignments. The Supervisor review tab shows employee ratings and supervisor criteria side by side, previews the backend's weighted score, and supports draft submission, correction, and submission history.

The **Final review** tab shows score adjustments, final review versions, centralized approval status, and the release and completion actions. Employees can view released results and acknowledge receipt or record disagreement in My Performance.

**Improvement Plans** (`/performance/plans`) lets authorized HR and supervisors create and manage plans with objectives, support, review dates, progress, and closure. Activated plans are visible to their employee in My Performance with a receipt acknowledgment.

**Performance Overview** (`/performance/overview`) summarizes company evaluations, released rating cohorts, and overdue improvement plans. Authorized users can drill into existing workspaces, view performance history in Employee 201, start a prefilled Personnel movement draft, and print finalized results and plans.

Phase 8 frontend regression verification passed the production build, lint, and all 165 tests.

## Benefits Management

**Employee Benefits** includes company-administered entitlements alongside enrollments and statutory verification. Authorized staff can configure grant periods, daily proration and carryover, review balance and ledger history, and record signed adjustments with a reason.

**Benefit Requests** supports drafts, evidence selection from Employee Files, and a review queue. The workspace shows approval, utilization, and settlement status. Staff with settlement access can record a confirmed reference.

**My Benefits** shows the selected employment's eligible plans, past and current coverage, dependent coverage, statutory verification, entitlement balances, and benefit requests. Employees can submit or withdraw their own requests and use their Employee Files workspace for supporting evidence.

**Employee Benefits** includes a coverage review queue with renewal and separation filters, enrollment candidates, authorized source references, and a reasoned review action. Renewal starts a prefilled enrollment for HR review.

**Benefits Overview** shows company counts, configured premium commitments, confirmed settlements, and utilization filtered by department and period. Authorized staff can prepare and export pending Finance handoffs there. The Benefits tab in Employee 201 opens source-owned coverage, entitlement, membership and request history and links to Employee Files.

**Benefit Plans** configures optional concurrent coverage by category and allowed dependent relationships, and displays non-monetary, membership-tracking and percentage-of-premium contribution options. **Employee Benefits** masks statutory government IDs and hides sensitive membership metadata unless the user holds `benefits.sensitive.read`; authorized users reveal a number explicitly through the audited reveal endpoint, and sensitive enrollment dependent details and history reasons remain hidden for other readers.

**Employee Benefits** enrollment dialogs include per-dependent coverage start date, end date and coverage limit inputs for new enrollments and dependent add/edit flows. Inputs filter allowed relationships and validate enrollment date boundaries, plan dependent limits and coverage limits before submission. Dependent coverage dates and limits appear in enrollment details, dependent rows, history details and My Benefits coverage details. Dependent details and dependent maintenance require sensitive Benefits access; existing status actions continue to send a stable operation ID for idempotent replay.

## Overtime Management

The **Overtime Policies** workspace shows company-specific published revisions and lets authorized policy managers publish a new effective-dated revision. Configure eligibility, filing windows, limits, breaks, rounding, approval and verification evidence, paid overtime eligibility, and authorized CTO rules in the policy editor. Select a single writable company to publish revisions.

**Overtime Requests** provides scoped filing, company-local date and time entry, work-date and schedule previews, server-calculated minutes, Employee Files references, and request history. Staff can filter the queue by work date and status, track Centralized Approvals, and use authorized return, cancellation, and partial-approval review actions.

**Overtime Verification** compares the approved interval with actual work, lists authorized raw attendance and document evidence, and surfaces excess or unapproved work for independent review. Authorized reviewers can reopen a verification while retaining its history.

The verification workspace also shows authorized compensation disposition and history. Staff can prepare a Payroll handoff or a configured CTO credit, export pending handoffs as versioned JSON, and record confirmed handoffs, settlement, reversals, or CTO reconciliation according to their permissions.

**My Overtime** uses the signed-in employment to show shift and policy context, file and track requests, select authorized Employee Files evidence, and view recent verification and compensation history.

The Overtime **Overview** groups scoped minutes by department, employment, month, and work classification. Employee 201 shows authorized Overtime history, and Offboarding surfaces pending Overtime actions for staff review.
