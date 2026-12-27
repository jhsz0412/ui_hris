# HRIS Design System

This document defines the UI/UX foundation for the HRIS staff portal frontend
(`ui_hris`). Every new feature and every change to an existing page must follow
these standards so Identity, Organization, Navigation, Dashboard, and future
modules share one consistent experience.

## 1. Design Tokens

Design tokens live in `src/index.css` using Tailwind v4 `@theme` and CSS custom
properties. Components consume semantic tokens instead of raw palette classes.

### Colors

| Token | Usage |
| --- | --- |
| `--color-primary` (`#08675f`) | Primary actions, active navigation, focus ring |
| `--color-primary-foreground` (`#ffffff`) | Text/icons on primary |
| `--color-primary-hover` (`#075350`) | Primary hover state |
| `--color-background` (`#ffffff`) | Base background |
| `--color-canvas` (`#f8fafc`) | Page canvas behind cards and shell |
| `--color-foreground` (`#0f172a`) | Primary text |
| `--color-card` / `--color-card-foreground` | Card, sidebar, dialog surfaces |
| `--color-popover` / `--color-popover-foreground` | Floating surfaces |
| `--color-muted` (`#f1f5f9`) | Subtle backgrounds, inset areas, disabled surfaces |
| `--color-muted-foreground` (`#64748b`) | Secondary text, helper text, icons |
| `--color-surface` / `--color-surface-hover` / `--color-surface-active` | Neutral interactive surfaces |
| `--color-secondary` / `--color-secondary-foreground` | Secondary button/action surface |
| `--color-accent` / `--color-accent-foreground` | Brand-tinted highlights, active nav, selected items |
| `--color-border` (`#e2e8f0`) | Borders and dividers |
| `--color-input` (`#cbd5e1`) | Input/select/checkbox borders |
| `--color-ring` (`#08675f`) | Focus rings |
| `--color-overlay` | Modal and mobile-drawer backdrop |
| `--color-destructive` / `--color-destructive-foreground` / `--color-destructive-hover` | Errors, destructive actions |
| `--color-success` | Success feedback |
| `--color-warning` | Warning feedback |
| `--color-info` | Informational feedback |

Use semantic utilities: `bg-card`, `bg-accent`, `text-muted-foreground`,
`border-border`, `text-destructive`, `ring-ring`, and so on.

### Light and Dark Mode

Light mode is the default. The theme is applied by toggling the `dark` class on
`<html>`, persisted under `localStorage["hris.theme"]`, and initialized before
React renders by the inline script in `index.html` to prevent flicker. Because
dark mode is class-based, the `dark:` variant follows the selected theme instead
of the operating system preference.

Dark values override the same semantic tokens under `.dark` in `src/index.css`
(including `background`, `card`, `canvas`, `popover`, `muted`, `secondary`,
`accent`, `surface-*`, `border`, `input`, `ring`, `primary`, `overlay`, state
colors, and the soft state surfaces below). Components must not add per-page
dark overrides; use tokens so every page, layout, dialog, and portal responds
automatically.

State feedback uses paired semantic tokens:

| State | Solid | Subtle surface | Border | Subtle text |
| --- | --- | --- | --- | --- |
| Destructive | `destructive` | `destructive-subtle` | `destructive-border` | `destructive-subtle-foreground` |
| Success | `success` | `success-subtle` | `success-border` | `success-subtle-foreground` |
| Warning | `warning` | `warning-subtle` | `warning-border` | `warning-subtle-foreground` |
| Info | `info` | `info-subtle` | `info-border` | `info-subtle-foreground` |

Use the solid tokens for badges/strong actions (`bg-success text-success-foreground`)
and the subtle tokens for alerts, inline field errors, and attention pills
(`bg-warning-subtle text-warning-subtle-foreground`).

`ThemeProvider` (`src/app/providers/ThemeProvider.tsx`) wraps the app in
`AppProviders` and exposes `theme`, `setTheme`, and `toggleTheme` through
`useTheme()` from `src/app/providers/theme.ts`. `ThemeToggle`
(`src/components/ui/theme-toggle.tsx`) is a reusable ghost icon button using
Lucide `Sun`/`Moon`; it is placed in the responsive application header in
`AppLayout`.

In `src/index.css`, the base layer also styles:

- `body` with `bg-canvas text-foreground antialiased`
- headings with semantic sizes/weights
- `role="alert"` and `role="status"` as rounded feedback surfaces
- inputs, buttons, links, and selects with the focus outline color
- `prefers-reduced-motion` to reduce animations/transitions

### Typography

| Token | Size | Line-height | Usage |
| --- | --- | --- | --- |
| `--text-xs` | 0.75rem | 1rem | Captions, helper text, dense metadata |
| `--text-sm` | 0.875rem | 1.25rem | Labels, secondary text, list details |
| `--text-base` | 1rem | 1.5rem | Body text |
| `--text-lg` | 1.125rem | 1.75rem | Dialog titles, compact section headings |
| `--text-xl` | 1.25rem | 1.75rem | Card titles, section headings |
| `--text-2xl` | 1.5rem | 2rem | Auth page titles |
| `--text-3xl` | 1.875rem | 2.25rem | Page titles (`PageHeader`) |

Font families: `--font-sans` (`Inter`, system fallback) and `--font-mono`.

### Spacing, radius, shadows, transitions

- Spacing uses Tailwind's default scale plus explicit tokens such as
  `--spacing-1.5`, `--spacing-2.5`, `--spacing-3.5`, `--spacing-7`.
- Page sections: use `space-y-6`; dense inner groups: `space-y-4` or
  `space-y-3`.
- Radius tokens: `--radius-sm`, `--radius-md`, `--radius-lg`,
  `--radius-xl`, `--radius-full`.
- Shadow tokens: `--shadow-sm`, `--shadow-md`, `--shadow-lg`, `--shadow-xl`.
- Motion: keep transitions short and use semantic color changes; honor
  reduced-motion through the base layer.

## 2. Shared UI Components

Shared primitives live in `src/components/ui/` and are imported with
`@/components/ui/<name>`.

### Button (`button.tsx`)

- Built on `@base-ui/react/button`.
- Props: `variant`, `size`, plus native/base props.
- Variants: `default`, `outline`, `secondary`, `ghost`, `destructive`, `link`.
- Sizes: `default`, `xs`, `sm`, `lg`, `icon`, `icon-xs`, `icon-sm`, `icon-lg`.
- Defaults to `type="button"`. Pass `type="submit"` explicitly for form submits.
- Disable during mutations with `disabled={mutation.isPending}`.

### Input (`input.tsx`)

Base UI input with shared border, focus, invalid, and disabled styles. Use for
text, email, password, number, and search fields.

### Select (`select.tsx`)

Ref-compatible native `<select>` with shared height, border, focus, and disabled
styles. Prefer it over raw `<select>` markup.

### Checkbox (`checkbox.tsx`)

Ref-compatible native checkbox with `accent-primary`, consistent size, disabled
state, and cursor behavior. Always associate it with a `<Label>` or an
`aria-label`.

### SearchInput (`search-input.tsx`)

Shared search control used by directory, audit, menu, and filter screens.

Props: `value`, `onChange(value)`, `label`, optional `id`, `placeholder`,
`className`, `inputClassName`.

- Renders `type="search"`, an accessible `aria-label`, and a decorative search
  icon with `aria-hidden="true"`.
- Default height is `h-10 pl-10`; compact toolbars can pass `inputClassName="h-8"`.

### FormField and Label (`form-field.tsx`)

- `Label`: block label with spacing and standard label typography. Accepts
  `className` for normal-font checkbox labels (`className="mb-0 flex ... font-normal"`).
- `FormField`: wraps a label, control, optional description, and optional error.
  Props: `label?`, `htmlFor?`, `description?`, `error?`, `required?`,
  `className?`, `children`.
- Field errors render with `role="alert"` and compact destructive styling.
- Always connect labels through `htmlFor` + matching input `id` (or `aria-label`
  for controls without visible labels).

### Alert (`alert.tsx`)

Props: `variant` (`default`, `destructive`, `success`, `warning`, `info`),
`title?`, `description?`, `role?` (`alert` default, or `status` for polite
feedback), `className?`, `children`.

Use `Alert` for inline errors, success notices, and informational status
messages. Avoid duplicating an error in both a field error and a form-level
alert when one clear message is enough (auth forms intentionally combine
validation errors into one alert).

### Badge (`badge.tsx`)

Variants: `default`, `secondary`, `destructive`, `outline`, `success`,
`warning`, `info`, `muted`. Use for statuses such as Active/Inactive, System,
Hidden, counts, and searchable state.

### Card (`card.tsx`)

Compositional components: `Card`, `CardHeader`, `CardTitle`, `CardDescription`,
`CardContent`, `CardFooter`.

- `Card` provides the surface, border, radius, and shadow but no padding.
- `CardHeader` uses `p-6`; `CardTitle` uses `text-xl font-semibold`;
  `CardContent` uses `p-6 pt-0`; `CardFooter` uses `p-6 pt-0`.
- For compact standalone panels, compose intentionally (for example
  `<Card><CardHeader>...</CardHeader><CardContent>...</CardContent></Card>`).
- Avoid nesting a padded `Card` inside another bordered card.

### Dialog (`dialog.tsx`)

Props: `title?`, `description?`, `onClose`, `children`, `size?`
(`sm`, `md`, `lg`, `xl`).

Behavior:

- Portals to `document.body`.
- Uses `role="dialog"`, `aria-modal="true"`, `aria-labelledby` for the title,
  and `aria-describedby` for the description when present.
- Moves focus to the first field (or the dialog panel), traps Tab/Shift+Tab
  focus inside the dialog, and restores focus to the previously focused element
  on close.
- Closes on `Escape` and on backdrop `mousedown`; inner clicks do not close.
- Locks body scrolling while open and restores the previous overflow value.

The legacy `src/features/navigation/components/Modal.tsx` delegates to `Dialog`;
new code should import `Dialog` directly.

### EmptyState (`empty-state.tsx`)

Props: `title`, optional `description`, optional `action`, optional `icon`.

Use for every empty collection: distinguish "No records yet." from search
empty states such as "No matching results." and include a recovery action when
the user can act (for example, "Create role").

### Pagination (`pagination.tsx`)

Props: `page`, `pageSize`, `total`, `onChange`.

- Computes page count safely (`pageSize` clamped to at least 1).
- Uses `nav aria-label="Pagination"`, explicit button types, disabled boundary
  states, decorative icons hidden from assistive tech, and `aria-live="polite"`
  on the "Page X · Y total" status.
- Only render it when the data source is genuinely server-paginated.

### PageHeader (`page-header.tsx`)

Props: `title`, optional `description`, optional `actions`.

Renders the page heading and right-aligned action group, both wrapping cleanly
on small screens. Use once per page.

### BreadcrumbsNav (`page-header.tsx`)

Props: `items: { label: string; to?: string }[]`.

Renders valid `nav > ol > li` list semantics and marks the last item with
`aria-current="page"`. The app shell uses `components/layout/Breadcrumbs.tsx`
against the navigation tree; both follow the same accessible breadcrumb pattern.

### Section and SectionGrid (`section.tsx`)

- `Section`: top-bordered section with optional `title`, `description`, and
  `space-y-4` content.
- `SectionGrid`: responsive `grid gap-4 sm:grid-cols-2` form layout helper.

### Skeleton (`skeleton.tsx`)

Props: `variant` (`text`, `avatar`, `title`, `button`, `circle`) and `className`.
Use only where a structural placeholder is preferable to a status line; keep
existing `role="status"` loading messages for data queries and tests.

## 3. Layout Shell and Navigation

### AppLayout (`components/layout/AppLayout.tsx`)

- Provides a "Skip to main content" link targeting `#main-content`.
- Desktop: collapsible sidebar (`w-64` expanded, `w-[68px]` collapsed) with
  hover expansion while collapsed; state persisted in
  `localStorage["hris.sidebar.collapsed"]`.
- Mobile: top header with hamburger `aria-controls`/`aria-expanded`, backdrop,
  slide-in drawer, close button, Escape close, body scroll lock, and focus
  management (focus moves into the drawer on open and returns to the menu button
  when appropriate).
- Main content is `<main id="main-content" tabIndex={-1}>` with responsive
  padding and `Suspense` fallback.
- Account/session links and sign-out live in the sidebar footer.

### SidebarNavigation (`features/navigation/components/SidebarNavigation.tsx`)

- Database-driven navigation tree grouped by section.
- Group items render as buttons with `aria-expanded`; groups containing the
  active route auto-expand, and clicking always toggles the group explicitly
  (including collapsing an auto-expanded group).
- Links use `NavLink` for `aria-current="page"` and `Link`/`<a>` rules apply.
- External items set `target="_blank"` only when `openInNewTab` and always add
  `rel="noopener noreferrer"`.
- Empty tree shows "No navigation items available."; loading/error states use
  shared status/Alert patterns.

### Navigation workspace (`features/navigation/pages/NavigationMenusPage.tsx`)

- Tabs use `role="tablist"`, `role="tab"`, `aria-selected`, `aria-controls`,
  `role="tabpanel"`, and `aria-labelledby`. ArrowLeft/ArrowRight/Home/End move
  between tabs.
- Sections and items are card surfaces with semantic tokens, explicit icon
  button labels, active/hidden/inactive badges, and a shared search input.
- Dialogs use shared `FormField`, `Select`, `Checkbox`, `Label`, `Alert`, and
  `Dialog` primitives; system menu protection remains enforced by disabled
  fields and preserved save behavior.

## 4. Page Layout Standards

Wrap each page in `<div className="space-y-6">` and start with `PageHeader`.

```tsx
<div className="space-y-6">
  <PageHeader
    title="Page title"
    description="Optional context for the page."
    actions={canManage && <Button onClick={openCreate}>New record</Button>}
  />

  {query.isPending ? <p role="status">Loading records…</p> :
    query.isError ? <div className="space-y-3">
      <Alert variant="destructive">{query.error.message}</Alert>
      <Button type="button" variant="outline" onClick={() => query.refetch()}>Retry</Button>
    </div> :
    <>
      <SearchInput label="Search records" placeholder="Search this page"
        value={search} onChange={setSearch}/>

      <ul className="divide-y divide-border rounded-xl border border-border bg-card px-4 shadow-sm">
        {/* rows with clear primary text, muted metadata, Badge, and actions */}
      </ul>

      {!rows.length && <EmptyState
        title={term ? "No matching results." : "No records yet."}
        description={term ? "Try adjusting your search terms." : "Create a record to get started."}
        action={canManage && <Button onClick={openCreate}>Create record</Button>}
      />}

      {pagination && <Pagination page={page} pageSize={pageSize}
        total={total} onChange={setPage}/>}
    </>
  }
</div>
```

Guidelines:

- The shell already supplies the page padding; pages should not add their own
  outer margins or duplicate `min-h-screen`/background wrappers.
- Use `PageHeader` instead of hand-built page titles/actions.
- Use `SearchInput` for list/filter search. For server pagination, reset the
  page to 1 when the search term changes.
- List/card surfaces use `rounded-xl border border-border bg-card ... shadow-sm`
  with `divide-y divide-border` between rows.
- Long values wrap or truncate inside `min-w-0`; never allow horizontal page
  overflow on small screens.
- Metadata uses `text-xs`/`text-sm` with `text-muted-foreground`.
- Destructive confirmations use `Dialog` with `variant="destructive"` action and
  clear consequence text.

## 5. State Patterns

### Loading

- Use `<p role="status">Loading …</p>` for query loading states.
- Keep button labels in-progress ("Saving…", "Signing in…") and disable the
  button while `isPending`.
- Use `Skeleton` for structured placeholders where appropriate.

### Error

- Use `Alert variant="destructive"` for query/mutation errors and form errors.
- Include a "Retry" button that re-fetches failed queries.
- Surface backend/validation messages directly; do not swallow errors.
- Never stack duplicate alerts for the same failure unless each represents a
  distinct field or action.

### Empty

- Use `EmptyState` for empty collections and search misses.
- Keep existing user-facing strings stable where tests or workflows depend on
  them (for example "No records yet.", "No matching results.",
  "No menu sections configured yet.").

## 6. Forms

- Use `react-hook-form` with `zodResolver`; schemas live in
  `src/features/<feature>/schemas/`.
- Use `FormField` for every visible label/control pair; use `Label` directly for
  standalone checkbox/radio labels or custom controls.
- Use shared `Input`, `Select`, `Checkbox`, and `PasswordField` controls.
- Helper text: `text-xs text-muted-foreground` or `FormField description`.
- Field error: pass to `FormField error`; form-level mutation error: `Alert`.
- Group related fields in a `Card` (`CardHeader`/`CardContent`) or a bordered
  `section` (`rounded-lg border border-border bg-card p-4`).
- Two-column forms: `grid gap-4 sm:grid-cols-2`.
- Dialog actions sit right-aligned with `border-t border-border pt-4`; Cancel is
  `variant="outline"` and submit uses `type="submit"` with pending label/disable.
- Auth pages (`LoginPage`, `RecoveryPage`, `AccountPage`, `Mfa`) use the same
  primitives, `PasswordField` (with shared `Label` and show/hide button), and
  combined validation/mutation alerts to avoid duplicate alert noise.

## 7. Icons and Visual Details

- Use `lucide-react` icons exclusively.
- Inline metadata icons: 14–16px; prominent icons: 18–20px.
- Mark decorative icons `aria-hidden="true"`; icon-only buttons require
  `aria-label` and a `title` where helpful.
- Navigation tree icons resolve through `DynamicIcon` and the icon registry;
  `IconPicker` searches the registry and exposes accessible labels and pressed
  state.
- Do not use raw hex colors in components; use tokens or semantic variants.

## 8. Accessibility

- Every page has one `h1` (`PageHeader` supplies it); headings descend logically.
- Label every form control; connect via `htmlFor`/`id`.
- `Button` defaults to `type="button"`; form submits set `type="submit"`.
- Dialogs implement modal semantics, focus trap, Escape close, backdrop close,
  scroll lock, and focus restore.
- Tabs implement the full tablist/tab/tabpanel ARIA relationship and keyboard
  navigation.
- Status/error messages use `role="status"`/`role="alert"` via shared patterns.
- The shell includes a skip link, semantic landmarks (`nav`, `main`, `aside`,
  `header`), and accessible drawer controls.
- Preserve visible `focus-visible` rings on all interactive elements.
- Respect reduced-motion preferences through the base CSS.
- External links that open a new tab use `target="_blank"` with
  `rel="noopener noreferrer"`.
- Compact icon buttons in dense toolbars use `aria-label`/`title`; ensure primary
  actions remain comfortably tappable on touch screens.

## 9. Responsive Behavior

- Mobile-first utilities; key breakpoints: `sm` for form grids and dialog
  padding, `md` for desktop sidebar and persistent header, `lg`/`xl` for wider
  grids.
- Sidebar is an overlay drawer below `md` and a collapsible rail above `md`.
- Forms collapse to a single column on narrow screens; action groups wrap with
  `flex-wrap` and `gap-2`.
- Lists use `min-w-0`, wrapping, or truncation rather than fixed widths.
- Dialogs are width-constrained (`max-w-*`) with `max-h-[90vh]` and internal
  scrolling.

## 10. Where Each Area Lives

```
src/index.css                         Design tokens and base styles
src/components/ui/                    Shared primitives
src/components/layout/                AppLayout and tree-based Breadcrumbs
src/components/directory/             DirectoryList used by Permissions,
                                      Employees, Departments, Positions
src/features/auth/                    Login, recovery, SSO, MFA, account
src/features/dashboard/               Dashboard quick links
src/features/identity/                Users, Roles, Permissions,
                                      Service accounts, Audit
src/features/organization/            Employees, Departments, Positions
src/features/navigation/              Menus management, sidebar, audit,
                                      preview, icon picker, dialogs
```

Current module notes:

- Identity and Organization pages now use the shared primitives and directory
  list pattern; Identity pages retain their existing API contracts and
  permission checks.
- Navigation pages, dialogs, sidebar, preview tree, audit panel, and icon picker
  use shared components and semantic tokens.
- Auth, Account, MFA, and Dashboard pages use the same foundation.
- The legacy `Modal` wrapper remains only for compatibility and delegates to
  `Dialog`.

## 11. Forbidden Practices

- No raw `text-slate-*`, `bg-white`, `border-slate-*`, `bg-slate-*`, or
  palette-based teal/rose/sky/amber status colors in new/updated components;
  use semantic tokens (`bg-card`, `border-border`, the state token pairs above).
- No ad-hoc modal implementation — use `Dialog`.
- No ad-hoc selects/checkboxes/labels — use shared controls and `FormField`.
- No bare "No records" or loading text without the shared state patterns.
- No duplicate page headers, page padding wrappers, or competing modal
  implementations.
- No client-side `Pagination` on data sources that are not paginated.
- No business-logic changes in UI standardization work; preserve API shapes,
  permissions, and existing user-facing behavior.

## 12. Testing and Verification

Commands (run from `C:\Development\HrisSys\ui_hris` on Windows CMD):

```cmd
npm run lint
npx tsc -b
npm test
npm run build
```

Coverage expectations for design-system work:

- `src/components/ui/design-system.test.tsx` tests Dialog portal/focus/scroll
  lock/Escape/backdrop behavior, SearchInput accessibility and onChange,
  BreadcrumbsNav list semantics, Pagination boundaries and live status, and
  FormField label/description/error wiring.
- `src/app/providers/theme.test.tsx` tests Light default, stored-theme restore,
  toggle persistence to `localStorage`, `html.dark` application, invalid values,
  and resilience when storage is unavailable.
- `src/features/navigation/navigation.test.tsx` covers the database-driven
  sidebar including auto-expanding active groups and explicitly collapsing and
  re-opening them, plus menus management, preview, audit filtering, and
  protected system items.
- `src/app/router/AppRouter.test.tsx` covers page-level integration, auth flows,
  directory pages, pagination, and permissions.
- When adding a shared primitive or changing interaction behavior, add a focused
  test here or in the closest feature test; do not delete or weaken existing
  assertions to make a change pass.

## 13. Adding a New Module or Page

1. Confirm the module's API functions, schemas, and permission codes exist.
2. Create `src/features/<feature>/api/` functions using the existing client
   conventions; keep server-state calls in TanStack Query hooks.
3. Create `src/features/<feature>/schemas/` with Zod schemas for forms when the
   page accepts input.
4. Build the page under `src/features/<feature>/pages/` using:
   - `<div className="space-y-6">`
   - `PageHeader`
   - `Alert` for errors, `role="status"` for loading
   - `SearchInput` for search
   - card/list surfaces with semantic tokens
   - `EmptyState` for empty and no-match states
   - `Pagination` only for server-paginated data
   - `FormField`/`Label` + shared controls for forms
   - `Dialog` for modals
5. Add route/module registration following the existing `module.ts` /
   `src/app/config/modules.ts` pattern and permission route guard.
6. Add feature tests for loading, error/retry, empty, permissions, and key
   interactions.
7. Verify with lint, TypeScript, tests, build, and manual responsive/accessibility
   review.

## 14. Known Caveats

- Combined company reads validate every ID and endpoint permission on the
  backend. Mutations require one selected write company. Logo images use
  authenticated API retrieval and private storage; direct image URLs should not
  be rendered without using the authenticated blob client.

- `/api/users/me` currently returns the union of permissions across selected
  companies, while the backend requires permission in every selected company
  for combined operations. Permission checks in the portal are visibility hints;
  a visible action can still receive a 403 until the permission summary is
  changed to reflect the backend intersection rule.

- There is no shared `Table` primitive yet; list-based pages use the card/list
  surface pattern above. New table-heavy screens should introduce a shared
  tokenized table component and document it here rather than hand-rolling one.
- `Skeleton` exists but most data queries currently use compact `role="status"`
  loading messages to preserve existing UX and test expectations.
- Compact icon-only buttons can be smaller than the ideal 44px touch target in
  dense desktop toolbars; mobile-critical actions use larger or full-width
  buttons.
- This repository is the frontend (`ui_hris`) only. Backend changes, API
  contracts, and database behavior are out of scope for design-system changes.
