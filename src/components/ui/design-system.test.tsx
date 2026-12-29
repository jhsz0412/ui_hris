import { useState } from "react"
import { expect, it, vi } from "vitest"
import { fireEvent, render, screen, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { DirectoryActions } from "@/components/directory/DirectoryActions"
import { DirectoryRows, DirectoryState, DirectorySurface } from "@/components/directory/DirectorySurface"
import Dialog from "@/components/ui/dialog"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Pagination } from "@/components/ui/pagination"
import { BreadcrumbsNav } from "@/components/ui/page-header"
import { SearchInput } from "@/components/ui/search-input"
import { SearchableMultiSelect } from "@/components/ui/searchable-select"
import { pickSearchOption } from "@/test/searchable-select"

function DialogHarness() {
  const [open, setOpen] = useState(false)
  return <>
    <button type="button" onClick={() => setOpen(true)}>Open dialog</button>
    {open && <Dialog title="Test dialog" description="Helpful context" onClose={() => setOpen(false)}>
      <input aria-label="First field"/>
      <button type="button">Last action</button>
    </Dialog>}
  </>
}

it("opens dialogs in a portal, locks scroll, traps initial focus, and closes on Escape", () => {
  render(<DialogHarness/>)
  const trigger = screen.getByRole("button", { name: "Open dialog" })
  trigger.focus()
  fireEvent.click(trigger)

  const dialog = screen.getByRole("dialog", { name: "Test dialog" })
  expect(dialog.getAttribute("aria-modal")).toBe("true")
  expect(dialog.getAttribute("aria-describedby")).toBeTruthy()
  expect(document.body.style.overflow).toBe("hidden")

  const firstField = screen.getByLabelText("First field")
  expect(document.activeElement).toBe(firstField)

  fireEvent.keyDown(document, { key: "Escape" })
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(document.body.style.overflow).toBe("")
  expect(document.activeElement).toBe(trigger)
})

it("closes dialogs on backdrop mousedown but not on inner clicks", () => {
  render(<DialogHarness/>)
  fireEvent.click(screen.getByRole("button", { name: "Open dialog" }))

  const dialog = screen.getByRole("dialog", { name: "Test dialog" })
  fireEvent.mouseDown(dialog)
  expect(screen.getByRole("dialog", { name: "Test dialog" })).toBeTruthy()

  const backdrop = dialog.parentElement!
  fireEvent.mouseDown(backdrop)
  expect(screen.queryByRole("dialog")).toBeNull()
  expect(document.body.style.overflow).toBe("")
})

it("restores page scrolling after overlapping dialogs close out of order", () => {
  const { rerender } = render(<>
    <Dialog key="first" title="First dialog" onClose={vi.fn()}>First content</Dialog>
    <Dialog key="second" title="Second dialog" onClose={vi.fn()}>Second content</Dialog>
  </>)
  expect(document.body.style.overflow).toBe("hidden")

  rerender(<><Dialog key="second" title="Second dialog" onClose={vi.fn()}>Second content</Dialog></>)
  expect(document.body.style.overflow).toBe("hidden")

  rerender(<></>)
  expect(document.body.style.overflow).toBe("")
})

it("renders a shared search input with an accessible label and icon", () => {
  const onChange = vi.fn()
  render(<SearchInput label="Search items" placeholder="Search items..." value="abc" onChange={onChange}/>)

  const input = screen.getByRole("searchbox", { name: "Search items" })
  expect(input.getAttribute("type")).toBe("search")
  expect(input.getAttribute("placeholder")).toBe("Search items...")
  expect(input.getAttribute("value")).toBe("abc")
  expect(input.parentElement?.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true")

  fireEvent.change(input, { target: { value: "xyz" } })
  expect(onChange).toHaveBeenCalledWith("xyz")
})

it("keeps earlier multi-select choices when the user searches for another record", async () => {
  const options = [{ value: "1", label: "Sam Lee · E01" }, { value: "2", label: "Sam Lee · E02" }]
  const onChange = vi.fn()
  function Picker() {
    const [value, setValue] = useState<string[]>([])
    return <SearchableMultiSelect aria-label="Employees" options={options} value={value} onValueChange={next => {
      setValue(next)
      onChange(next)
    }} />
  }
  render(<Picker />)
  const input = screen.getByRole("combobox", { name: "Employees" })
  await pickSearchOption(input, "Sam Lee · E01")
  fireEvent.input(input, { inputType: "insertText", target: { value: "E02" } })
  await pickSearchOption(input, "Sam Lee · E02")
  expect(onChange).toHaveBeenLastCalledWith(["1", "2"])
  fireEvent.click(screen.getByRole("button", { name: "Remove Sam Lee · E01" }))
  expect(onChange).toHaveBeenLastCalledWith(["2"])
})

it("renders breadcrumbs as a valid ordered list with the current page marked", () => {
  render(<MemoryRouter>
    <BreadcrumbsNav items={[{ label: "Workspace", to: "/dashboard" }, { label: "Users" }]}/>
  </MemoryRouter>)

  const nav = screen.getByRole("navigation", { name: "Breadcrumb" })
  const list = nav.querySelector("ol")
  expect(list).toBeTruthy()
  const items = within(list as HTMLElement).getAllByRole("listitem")
  expect(items).toHaveLength(2)
  expect(within(items[0]).getByRole("link", { name: "Workspace" }).getAttribute("href")).toBe("/dashboard")
  expect(within(items[1]).getByText("Users").getAttribute("aria-current")).toBe("page")
})

it("paginates with safe boundaries and live page status", () => {
  const onChange = vi.fn()
  const { rerender } = render(<Pagination page={1} pageSize={25} total={26} onChange={onChange}/>)

  const previous = screen.getByRole("button", { name: "Previous" })
  const next = screen.getByRole("button", { name: "Next" })
  expect(previous.hasAttribute("disabled")).toBe(true)
  expect(next.hasAttribute("disabled")).toBe(false)
  expect(screen.getByText("Showing 1–25 of 26").getAttribute("aria-live")).toBe("polite")
  expect(screen.getByRole("button", { name: "Page 1" }).getAttribute("aria-current")).toBe("page")

  fireEvent.click(next)
  expect(onChange).toHaveBeenCalledWith(2)

  rerender(<Pagination page={2} pageSize={25} total={26} onChange={onChange}/>)
  expect(screen.getByRole("button", { name: "Previous" }).hasAttribute("disabled")).toBe(false)
  expect(screen.getByRole("button", { name: "Next" }).hasAttribute("disabled")).toBe(true)
  expect(screen.getByText("Showing 26 of 26")).toBeTruthy()
})

it("jumps directly to a page and rejects destinations outside the result set", () => {
  const onChange = vi.fn()
  const { rerender } = render(<Pagination page={15} pageSize={25} total={750} onChange={onChange} />)

  fireEvent.click(screen.getByRole("button", { name: "Page 30" }))
  expect(onChange).toHaveBeenLastCalledWith(30)
  expect(screen.queryByRole("button", { name: "Page 5" })).toBeNull()

  const destination = screen.getByRole("spinbutton", { name: "Go to page" })
  fireEvent.change(destination, { target: { value: "31" } })
  expect(screen.getByRole("button", { name: "Go to selected page" }).hasAttribute("disabled")).toBe(true)
  fireEvent.keyDown(destination, { key: "Enter" })
  expect(onChange).toHaveBeenCalledTimes(1)

  fireEvent.change(destination, { target: { value: "5" } })
  fireEvent.keyDown(destination, { key: "Enter" })
  expect(onChange).toHaveBeenLastCalledWith(5)

  rerender(<Pagination page={15} pageSize={25} total={51} onChange={onChange} />)
  expect(screen.getByText("No results on this page")).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: "Previous" }))
  expect(onChange).toHaveBeenLastCalledWith(3)
})

it("connects labels, descriptions, and errors through shared form primitives", () => {
  render(<FormField label="Email" htmlFor="email" description="We never share it." error="Email is required." required>
    <Input id="email"/>
  </FormField>)

  expect(screen.getByLabelText(/Email/).id).toBe("email")
  expect(screen.getByText("We never share it.")).toBeTruthy()
  expect(screen.getByRole("alert").textContent).toBe("Email is required.")
})

it("renders the shared directory surface, rows, state badges, and action menu", async () => {
  const onView = vi.fn()
  const onEdit = vi.fn()
  render(<DirectorySurface title="Record directory" summary="2 records"
    toolbar={<button type="button">Filter</button>} footer={<p>Footer note</p>}>
    <DirectoryRows rows={[
      { id: "a", name: "Alpha", active: true },
      { id: "b", name: "Beta", active: false },
    ]} label="Records" columns={[
      { key: "name", label: "Name", primary: true, cell: row => row.name },
      { key: "state", label: "State", width: "6rem", cell: row => <DirectoryState active={row.active}/> },
      { key: "actions", label: "Actions", width: "5rem", actions: true, cell: row => <DirectoryActions
        label={row.name} onView={() => onView(row.name)}
        actions={row.id === "a" ? [
          { label: "Edit", ariaLabel: `Edit ${row.name}`, onClick: () => onEdit(row.name) },
        ] : []}/> },
    ]}/>
  </DirectorySurface>)

  expect(screen.getByRole("region", { name: "Record directory" })).toBeTruthy()
  expect(screen.getByRole("heading", { name: "Record directory" })).toBeTruthy()
  expect(screen.getByText("2 records").getAttribute("aria-live")).toBe("polite")
  expect(screen.getByRole("button", { name: "Filter" })).toBeTruthy()
  expect(screen.getByText("Footer note")).toBeTruthy()

  const rows = within(screen.getByRole("list", { name: "Records" })).getAllByRole("listitem")
  expect(rows).toHaveLength(2)
  expect(within(rows[0]).getByText("Alpha")).toBeTruthy()
  expect(within(rows[0]).getByText("Active")).toBeTruthy()
  expect(within(rows[1]).getByText("Beta")).toBeTruthy()
  expect(within(rows[1]).getByText("Inactive")).toBeTruthy()
  expect(within(rows[1]).queryByRole("button", { name: "More actions for Beta" })).toBeNull()

  fireEvent.click(within(rows[0]).getByRole("button", { name: "View details for Alpha" }))
  expect(onView).toHaveBeenCalledWith("Alpha")
  fireEvent.click(within(rows[0]).getByRole("button", { name: "More actions for Alpha" }))
  fireEvent.click(await screen.findByRole("menuitem", { name: "Edit Alpha" }))
  expect(onEdit).toHaveBeenCalledWith("Alpha")
})
