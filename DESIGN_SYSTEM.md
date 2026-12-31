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
| `--color-primary` (`#0145a4`) | AgapayHR blue: primary actions, active navigation, focus ring |
| `--color-primary-foreground` (`#ffffff`) | Text/icons on primary |
| `--color-primary-hover` (`#013a8c`) | Primary hover state |
| `--color-brand-secondary` (`#fec305`) / `--color-brand-secondary-foreground` (`#0f172a`) | AgapayHR yellow: highlights and on-brand accents. Use sparingly |
| `--color-background` (`#ffffff`) | Base background |
| `--color-canvas` (`#f7f9fc`) | Page canvas behind cards and shell |
| `--color-foreground` (`#0f172a`) | Primary text |
| `--color-card` / `--color-card-foreground` | Card, sidebar, dialog surfaces |
| `--color-popover` / `--color-popover-foreground` | Floating surfaces |
| `--color-muted` (`#f1f5f9`) | Subtle backgrounds, inset areas, disabled surfaces |
| `--color-muted-foreground` (`#64748b`) | Secondary text, helper text, icons |
| `--color-surface` / `--color-surface-hover` / `--color-surface-active` | Neutral interactive surfaces |
| `--color-secondary` / `--color-secondary-foreground` | Secondary button/action surface |
| `--color-accent` (`#eaf2fd`) / `--color-accent-foreground` (`#0145a4`) | Brand-tinted highlights, active nav, selected items |
| `--color-border` (`#e5e5e5`) | Borders and dividers |
| `--color-input` (`#d4d4d4`) | Input/select/checkbox borders |
| `--color-ring` (`#0145a4`) | Focus rings |
| `--color-overlay` | Modal and mobile-drawer backdrop |
| `--color-destructive` (`#f0022a`) / `--color-destructive-foreground` / `--color-destructive-hover` | AgapayHR red: errors, destructive actions |
| `--color-success` | Success feedback |
| `--color-active` (`#15803d`) / `--color-active-foreground` (`#ffffff`) | Active status badges. Same solid green with white text in light and dark mode |
| `--color-warning` (`#fec305`) / `--color-warning-foreground` (`#1f2937`) | Warning feedback. Yellow always pairs with the dark foreground for contrast |
| `--color-info` (`#0145a4`) | Informational feedback |

### AgapayHR branding

- The product name is **AgapayHR**. Use it in page titles, the shell, and auth pages instead of "HRIS".
- `public/AgapayLogo.png` is the primary logo: the login brand panel, the mobile header, and the sidebar header (when the selected company has no uploaded logo) and sidebar footer. `public/AgapayIcon.ico` is the favicon in `index.html`.
- Brand palette: primary blue `#0145a4` anchors the interface, yellow `#fec305` is reserved for highlights and warnings, and red `#f0022a` is reserved for errors and destructive actions. Backgrounds stay neutral white and light gray.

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

### SearchableSelect (`searchable-select.tsx`)

Use a searchable combobox for long lists of records that users look up by name or
reference number. Use native `Select` for short lists of fixed options such as
statuses, ratings, and page sizes. Use `FormSearchableSelect` for React Hook Form
fields and `SearchableMultiSelect` when a field accepts several records.

- Show a descriptive label and a placeholder that names the searchable fields.
  When employee numbers are available, show them alongside names so users can
  distinguish employees with similar names.
- Filter as the user types. Keep the result list bounded and scrollable, and
  show an empty state when there are no matches.
- Support arrow-key navigation, Enter to select, and Escape to dismiss the list.
  Provide a labeled clear control for optional fields. Submit the selected
  record ID or the form's empty value. Search text is only for finding records.
- Filter locally when the full option list is already loaded. For large or
  paginated sources, use server-side search with loading and error states and
  keep the selected label available independently of the current results.
- Preserve the default filter scope when a selection is cleared. For fields
  with an existing record that is inactive or outside the current options,
  retain its label and ID until the user changes the selection.
- For a picker with specialized controls, such as the company switcher's
  checkboxes and write-company choice, add search within the picker and keep
  selected records when the results are filtered.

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
- Uses the standard `h-9` control height.

### FormField and Label (`form-field.tsx`)

- `Label`: block label with spacing and standard label typography. Accepts
  `className` for normal-font checkbox labels (`className="mb-0 flex ... font-normal"`).
- `FormField`: wraps a label, control, optional description, and optional error.
  Props: `label?`, `htmlFor?`, `description?`, `error?`, `required?`,
  `className?`, `children`.
- Field errors render with `role="alert"` and compact destructive styling.
- Wrap every text input, select, textarea and searchable picker in `FormField`.
  Without `htmlFor` it gives the first element child a generated `id`, so keep
  the control first and do not wrap it in another element. Pass `htmlFor` and a
  matching `id` when that is not possible.
- Do not wrap a control in a plain `<label>`. Checkbox and radio rows keep their
  wrapping label.
- Use `aria-label` for controls without visible labels.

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
`active`, `warning`, `info`, `muted`. Use `active` for Active status badges
(solid `#15803d` with white text). Use for statuses such as Active/Inactive,
System, Hidden, counts, and searchable state. Directory row state should use
`DirectoryState`, which renders a solid `active` badge for active rows and a
quiet `muted` badge for inactive rows.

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

Props: `page`, `pageSize`, `total`, `onChange`, and optional `label` to distinguish
multiple pagers on the same screen.

- Show the inclusive record range and total, for example “Showing 26–50 of 148”.
  Announce the range and current page through a polite live region.
- Keep Previous and Next available at every width when there is another page.
  Show a compact page-number window on wider screens, mark the current page,
  and offer direct page entry when there are more than seven pages.
- Use this component when the paginated API provides a total or the page has
  the complete collection, as in the Permissions directory. Filter and sort
  complete collections before slicing the page. For APIs that
  provide only a continuation or `hasMore` flag, use Previous and Next based on
  the available page information.

### Directory components (`src/components/directory/`)

The shared directory pattern is the standard for list/collection pages. Import
from `@/components/directory/DirectorySurface` and
`@/components/directory/DirectoryActions`.

- **`DirectorySurface`**: one bordered surface for a directory. Props:
  `title`, optional `summary`, optional `toolbar`, optional `footer`, and
  `children`. It renders a labelled `<section>` with a compact header
  (title, live summary, wrapping toolbar), body, and optional footer. Use the
  header summary for counts/active/inactive totals instead of building a grid
  of summary `Card`/`StatCard` tiles. Put server pagination (and optional
  rows-per-page control or tips) in `footer`.
- **`DirectoryRows<T>`**: renders a labelled list with responsive rows. Props:
  `rows`, `label`, and `columns`. Each column has
  `{ key, label, cell, width?, primary?, actions? }`.
  - On small screens, each row is a two-column labelled card grid; the primary
    cell spans both columns, secondary cells show their column label above the
    value, and the `actions` cell spans both columns and right-aligns controls.
  - At `xl`, rows become aligned columns with an `aria-hidden` column-header
    row; secondary labels become `sr-only` so screen readers still receive
    them. `width` values are CSS grid track sizes (for example `"6rem"` or
    `"minmax(0,1fr)"`); unset primary tracks default to `minmax(0,1fr)` and
    other tracks default to `8rem`.
  - Keep the first column for the name/description/identity of the record,
    with code/meta as muted secondary text. Put secondary fields in their own
    columns/cells instead of joining them into a single middot-delimited
    sentence.
- **Sorting**: give a column `sortValue` to make it sortable (header buttons at
  `xl`, a sort select below it). Use only when the whole collection is loaded;
  sorting one server page would mislead. Default order is preserved until chosen.
- **`DirectoryState`**: quiet state badge. Props: `active`,
  optional `activeLabel` (default `"Active"`), and `inactiveLabel` (default
  `"Inactive"`). Use it for row state and detail-dialog state instead of a
  custom badge.
- **`DirectoryActions`**: compact row/header actions. Props: `label`,
  optional `onView`, optional `viewLabel`, and optional `actions` array of
  `{ label, ariaLabel?, icon?, onClick, disabled?, destructive?, title? }`.
  - Renders an eye icon button for the view/details action when `onView` is
    supplied. Its accessible name defaults to `View details for <label>` and
    its title is `View details`; pass `viewLabel` when the action means
    something more specific (for example `Manage service account <name>` or
    `Show details for <name>` on a toggle).
  - Renders a Base UI overflow trigger labelled `More actions for <label>`
    only when `actions` is non-empty. Menu items should provide an explicit,
    row-specific `ariaLabel` when the visible label alone is not unique
    (for example `Edit <name>` or `Delete user <username>`); use `disabled`
    and `title` to explain unavailable actions such as protected system rows,
    and `destructive: true` for delete/remove actions.
  - Read-only rows omit the `actions` array (eye-only). Rows with no detail
    view and no management actions omit `DirectoryActions` entirely. Archived
    or otherwise read-only records keep the eye control but hide the menu.
  - Do not render direct per-row edit/delete/status button clusters; those
    belong in the overflow menu. Non-directory detail pages may still use
    their regular header/action buttons.
- `DirectoryList` (`DirectoryList.tsx`) is legacy and unused. Do not use it for
  new pages; migrate old list pages to the components above.
- Detail pages (for example `EmployeeProfilePage`) are not directories and
  should keep their detail-page layout rather than being wrapped in
  `DirectorySurface`.

### Shared states and controls

| Component | Use |
| --- | --- |
| `Textarea` (`textarea.tsx`) | Every multi-line field. Do not style raw `textarea` elements. |
| `LoadingState` (`loading-state.tsx`) | Query loading. Neutral, keeps `role="status"`; pass `rows` for skeleton lines. A bare `<p role="status">` renders as a green success message and is only for success feedback. |
| `ErrorState` (`error-state.tsx`) | Failed query with an optional Retry button. |
| `toast` (`toast-manager.ts`) | Short confirmation after a completed action. `Toaster` is mounted in `AppProviders`. Errors stay inline. |
| `StatGrid` / `StatCard` (`stat-card.tsx`) | Metrics on overview pages only, never above a directory. |
| `Table` (`table.tsx`) | Genuinely tabular data; scrolls horizontally inside its container. |
| `SegmentedControl` (`segmented-control.tsx`) | Switching views or filters within one page. |
| `Pager` (`pager.tsx`) | Previous/Next when the API gives no total; otherwise `Pagination`. |
| `DialogActions` (`dialog-actions.tsx`) | Dialog form footer: Cancel first, primary action last. |
| `BarList` (`bar-list.tsx`) | Single-series bar chart with printed values; no legend needed. Multi-series charts need a text label per series. |
| `handleTabKeys` (`tab-keys.ts`) | `onKeyDown` for any `role="tablist"`; pair with `tabIndex={selected ? 0 : -1}`. |

Control heights are uniform: buttons, inputs, selects and search inputs are `h-9`
by default (`lg` buttons are `h-10`). Do not override heights per page.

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
  `localStorage["hris.sidebar.collapsed"]`. The hamburger toggle sits at the
  left of the desktop page header (`Collapse sidebar` / `Expand sidebar`), not
  in the sidebar. The sidebar top has only the brand/company block, so it lines
  up with the page header.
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
- The Structure tab uses `DirectorySurface` (`Menu directory`) with a count
  summary, shared search toolbar, and optional drag-reorder footer hint.
  Sections are divided groups within the surface; each section header shows
  its label, item count and quiet inactive badge, with section edit/delete
  actions in a `DirectoryActions` overflow menu (no eye because sections have
  no detail view).
- Menu item rows lead with the item label and subtitle, keep drag handles and
  collapse controls, use quiet `Inactive`/`Hidden` badges, and pair an eye
  details toggle (`Show details for <name>` / `Hide details for <name>`) with
  an overflow menu for edit/delete. Protected system items disable deletion
  with an explanatory title. Search, nesting, drag-and-drop, and dialogs
  preserve their existing behavior.
- Dialogs use shared `FormField`, `Select`, `Checkbox`, `Label`, `Alert`, and
  `Dialog` primitives; system menu protection remains enforced by disabled
  fields and preserved save behavior.
- The Audit history tab uses `DirectorySurface` with a compact filter toolbar
  and footer pagination; its expandable change rows keep labelled metadata and
  quiet action badges.

## 4. Page Layout Standards

- Overview pages show metrics with `StatGrid` and `StatCard`; a card with `href`
  renders its label as a link and the whole card is clickable.
- Section headings inside a page or card set `text-base`; the unstyled `h2`/`h3`
  base sizes are too large there.

Wrap each page in `<div className="space-y-6">` and start with `PageHeader`.
Directory/list pages use the shared directory surface rather than hand-built
list markup or summary tile grids.

```tsx
<div className="space-y-6">
  <PageHeader
    title="Page title"
    description="Optional context for the page."
    actions={canManage && <Button onClick={openCreate}>New record</Button>}
  />

  {query.isPending ? <LoadingState rows={3}>Loading records…</LoadingState> :
    query.isError ? <ErrorState message={query.error.message} onRetry={() => void query.refetch()}/> :
    <DirectorySurface
      title="Record directory"
      summary={`${visible.length} of ${total} records`}
      toolbar={<>
        <SearchInput className="w-full sm:w-64" inputClassName="h-9"
          label="Search records" placeholder="Search this page"
          value={search} onChange={changeSearch}/>
        <Select aria-label="Filter records by status" className="h-9 w-full sm:w-36"
          value={statusFilter} onChange={event => setStatusFilter(event.target.value)}>
          <option value="all">All statuses</option>
          <option value="active">Active only</option>
          <option value="inactive">Inactive only</option>
        </Select>
      </>}
      footer={serverPaginated && total > 0 && <Pagination page={page}
        pageSize={pageSize} total={total} onChange={setPage}/>}>
      {visible.length ? <DirectoryRows rows={visible} label="Records" columns={[
        { key: "name", label: "Record", primary: true, cell: row => <>
          <p className="font-semibold">{row.name}</p>
          {row.code && <p className="mt-0.5 font-mono text-xs text-muted-foreground">{row.code}</p>}
          {row.description && <p className="mt-1 text-muted-foreground">{row.description}</p>}
        </> },
        { key: "owner", label: "Owner", width: "minmax(0,1fr)", cell: row => row.owner },
        { key: "state", label: "State", width: "6rem", cell: row => <DirectoryState active={row.isActive}/> },
        { key: "actions", label: "Actions", width: "5rem", actions: true, cell: row => <DirectoryActions
          label={row.name} onView={() => openDetails(row)}
          actions={canManage ? [
            { label: "Edit record", ariaLabel: `Edit ${row.name}`, icon: <Pencil/>, onClick: () => openEdit(row) },
            { label: "Delete record", ariaLabel: `Delete ${row.name}`, icon: <Trash2/>,
              destructive: true, onClick: () => requestDelete(row) },
          ] : []}/> },
      ]}/> : <div className="p-5 sm:p-6"><EmptyState
        title={hasFilters ? "No matching results." : "No records yet."}
        description={hasFilters ? "Try adjusting your search terms or filters." : "Create a record to get started."}
        action={hasFilters
          ? <Button variant="outline" onClick={clearFilters}>Clear filters</Button>
          : canManage && <Button onClick={openCreate}>Create record</Button>}
      /></div>}
    </DirectorySurface>}
</div>
```

Guidelines:

- The shell already supplies the page padding; pages should not add their own
  outer margins or duplicate `min-h-screen`/background wrappers.
- Use `PageHeader` instead of hand-built page titles/actions. Place the primary
  create action in `PageHeader`; keep search, filters, and secondary controls
  in the directory toolbar.
- Use `SearchInput` for list/filter search; compact directory toolbars pass
  `inputClassName="h-9"` and `Select` controls also use `h-9`. For server
  pagination, reset the page to 1 when the search term or filter changes.
- Directory pages use `DirectorySurface` with `DirectoryRows`; do not add
  summary StatCard grids or separate summary tiles above the directory. Put the
  summary/counts in the surface header.
- Row cell layout: primary name/description first; secondary fields in
  separate columns; quiet state badges via `DirectoryState`; edit/status/delete
  actions in `DirectoryActions` overflow menus. Do not join row fields into one
  middot-delimited sentence.
- Render empty and no-match states inside the directory surface body with
  `EmptyState` and a recovery action when available.
- Paginated directories place `Pagination` (and optional rows-per-page
  selector) in the `DirectorySurface` footer. For the Permissions catalog,
  paginate the fully loaded, filtered collection and reset to page one when a
  filter changes.
- Long values wrap or truncate inside `min-w-0`; never allow horizontal page
  overflow on small screens.
- Metadata uses `text-xs`/`text-sm` with `text-muted-foreground`.
- Destructive confirmations use `Dialog` with `variant="destructive"` action and
  clear consequence text.
- Detail pages (for example the employee profile) keep their detail layout and
  are not forced into `DirectorySurface`.

- View and filter toggles use `SegmentedControl`; never hand-built pressed buttons.
- Offset or `hasMore` paging uses `Pager`.

## 5. State Patterns

### Loading

- Use `LoadingState` for query loading states (`rows={3}` in directory bodies).
- Keep button labels in-progress ("Saving…", "Signing in…") and disable the
  button while `isPending`.
- Use `Skeleton` for structured placeholders where appropriate.

### Error

- Use `ErrorState` with `onRetry` for failed queries, and
  `Alert variant="destructive"` for mutation and form errors.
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
- Use shared `Input`, `Textarea`, `Select`, `Checkbox`, and `PasswordField` controls.
- Helper text: `text-xs text-muted-foreground` or `FormField description`.
- Field error: pass to `FormField error`; form-level mutation error: `Alert`.
- Group related fields in a `Card` (`CardHeader`/`CardContent`) or a bordered
  `section` (`rounded-lg border border-border bg-card p-4`).
- Two-column forms: `grid gap-4 sm:grid-cols-2`.
- Dialog actions use `DialogActions`; Cancel is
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
- Directory rows use two-column labelled cards on small screens (primary and
  actions spanning both columns) and aligned columns with a header row at `xl`.
  Directory toolbars wrap and switch to compact `h-9` controls.
- Lists use `min-w-0`, wrapping, or truncation rather than fixed widths.
- Dialogs are width-constrained (`max-w-*`) with `max-h-[90vh]` and internal
  scrolling.

## 10. Where Each Area Lives

```
src/index.css                         Design tokens and base styles
src/components/ui/                    Shared primitives
src/components/layout/                AppLayout and tree-based Breadcrumbs
src/components/directory/             Shared directory pattern:
                                      DirectorySurface, DirectoryRows,
                                      DirectoryState, DirectoryActions
                                      (legacy DirectoryList is unused)
src/features/auth/                    Login, recovery, SSO, MFA, account
                                      (including the sessions directory)
src/features/dashboard/               Dashboard quick links
src/features/identity/                Users, Roles, Permissions,
                                      Service accounts, Audit
src/features/organization/            Employees, Companies, Departments,
                                      Positions, Employment classifications
                                      (EmployeeProfilePage is a detail page)
src/features/navigation/              Menus management, sidebar, audit,
                                      preview, icon picker, dialogs
```

Current module notes:

- Identity, Organization, Account sessions, Navigation structure/audit, and
  Companies directory pages use the shared responsive directory pattern,
  including `DirectorySurface`, `DirectoryRows`, `DirectoryState`, and
  `DirectoryActions`; existing API contracts, filters, pagination, dialogs,
  permissions, and workflows are preserved.
- The employee profile (`EmployeeProfilePage`) is intentionally a detail page
  and retains its own layout rather than using the directory pattern.
- Navigation pages, dialogs, sidebar, preview tree, audit panel, and icon picker
  use shared components and semantic tokens.
- Auth, Account, MFA, and Dashboard pages use the same foundation.
- The legacy `Modal` wrapper remains only for compatibility and delegates to
  `Dialog`. The legacy `DirectoryList` component is unused; do not build new
  pages with it.

## 11. Forbidden Practices

- No raw `text-slate-*`, `bg-white`, `border-slate-*`, `bg-slate-*`, or
  palette-based teal/rose/sky/amber status colors in new/updated components;
  use semantic tokens (`bg-card`, `border-border`, the state token pairs above).
- No ad-hoc modal implementation — use `Dialog`.
- No ad-hoc selects/checkboxes/labels — use shared controls and `FormField`.
- No bare "No records" or loading text without the shared state patterns.
- No duplicate page headers, page padding wrappers, or competing modal
  implementations.
- No summary StatCard/summary-card grids on directory pages; put counts in the
  `DirectorySurface` header summary.
- No direct per-row edit/delete/activate/archive button clusters or combined
  middot-delimited row metadata lines; use `DirectoryRows` columns and
  `DirectoryActions` overflow menus.
- No new use of the legacy `DirectoryList`; use the shared directory
  components.
- Client-side pagination requires the full collection and an accurate filtered total.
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
  BreadcrumbsNav list semantics, Pagination boundaries and live status,
  FormField label/description/error wiring, and the shared directory surface,
  rows, state badges, and eye/overflow action behavior.
- `src/app/providers/theme.test.tsx` tests Light default, stored-theme restore,
  toggle persistence to `localStorage`, `html.dark` application, invalid values,
  and resilience when storage is unavailable.
- `src/features/navigation/navigation.test.tsx` covers the database-driven
  sidebar including auto-expanding active groups and explicitly collapsing and
  re-opening them, plus menus management, preview, audit filtering, and
  protected system items.
- `src/app/router/AppRouter.test.tsx` covers page-level integration, auth flows,
  directory pages, pagination, and permissions.
- `src/features/auth/pages/AccountPage.test.tsx` covers the account sessions
  directory; feature tests for directory pages assert row-scoped fields rather
  than combined metadata sentences and open row actions through
  `More actions for <row>` → `menuitem` (asserting no overflow trigger for
  read-only users).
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
   - `PageHeader` for the title and primary create action
   - `Alert` for errors, `role="status"` for loading
   - `DirectorySurface` + `DirectoryRows` + `DirectoryState` for directories,
     with `SearchInput`/filters in the compact toolbar and `DirectoryActions`
     (eye view icon + overflow menu) for row actions
   - `DirectorySurface` footer with `Pagination` for a directory with a known total
   - `EmptyState` inside the surface for empty and no-match states
   - `FormField`/`Label` + shared controls for forms
   - `Dialog` for modals
   - keep detail pages as normal detail layouts, not directories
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

- `DirectoryRows` is a responsive list grid, not a semantic data table
  primitive. Directory-style list pages use the directory surface pattern
  above; genuinely table-heavy screens should introduce a shared tokenized
  table component and document it here rather than hand-rolling one.
- The legacy `DirectoryList` component remains in the repository as unused
  legacy code; do not import it for new pages.
- Skeleton lines come from `LoadingState rows`; the announced text stays so
  screen readers and tests can rely on it.
- Compact icon-only buttons can be smaller than the ideal 44px touch target in
  dense desktop toolbars; mobile-critical actions use larger or full-width
  buttons.
- This repository is the frontend (`ui_hris`) only. Backend changes, API
  contracts, and database behavior are out of scope for design-system changes.
