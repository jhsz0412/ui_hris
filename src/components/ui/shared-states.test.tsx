import { act, cleanup, fireEvent, render, screen } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import { afterEach, describe, expect, it, vi } from "vitest"
import { DirectoryRows } from "@/components/directory/DirectorySurface"
import { ErrorState } from "./error-state"
import { LoadingState } from "./loading-state"
import { Pager } from "./pager"
import { SegmentedControl } from "./segmented-control"
import { StatCard, StatGrid } from "./stat-card"
import { toast } from "./toast-manager"
import { Toaster } from "./toaster"

afterEach(cleanup)

describe("shared states and controls", () => {
  it("announces loading and offers retry on errors", () => {
    const retry = vi.fn()
    render(<><LoadingState>Loading records…</LoadingState><ErrorState message="Request failed" onRetry={retry}/></>)
    expect(screen.getByRole("status").textContent).toBe("Loading records…")
    expect(screen.getByRole("alert").textContent).toBe("Request failed")
    fireEvent.click(screen.getByRole("button", { name: "Retry" }))
    expect(retry).toHaveBeenCalledOnce()
  })

  it("marks the selected segment and disables unavailable pages", () => {
    const change = vi.fn()
    render(<><SegmentedControl label="View" value="a" onChange={change} options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]}/>
      <Pager canPrevious={false} canNext onPrevious={() => {}} onNext={() => {}}/></>)
    expect(screen.getByRole("button", { name: "A" }).getAttribute("aria-pressed")).toBe("true")
    fireEvent.click(screen.getByRole("button", { name: "B" }))
    expect(change).toHaveBeenCalledWith("b")
    expect((screen.getByRole("button", { name: "Previous" }) as HTMLButtonElement).disabled).toBe(true)
  })

  it("links a metric only when a destination is given", () => {
    render(<MemoryRouter><StatGrid><StatCard label="Active" value={3} href="/active"/><StatCard label="Closed" value={1}/></StatGrid></MemoryRouter>)
    expect(screen.getByRole("link", { name: "Active" }).getAttribute("href")).toBe("/active")
    expect(screen.queryByRole("link", { name: "Closed" })).toBeNull()
  })

  it("shows toast notifications", async () => {
    render(<Toaster/>)
    act(() => { toast.success("Record saved") })
    expect((await screen.findAllByText("Record saved")).length).toBeGreaterThan(0)
  })

  it("sorts directory rows ascending, descending, then restores the original order", () => {
    render(<DirectoryRows label="Records" rows={[{ id: "1", name: "Beta" }, { id: "2", name: "Alpha" }, { id: "3", name: "Gamma" }]}
      columns={[{ key: "name", label: "Name", primary: true, cell: row => row.name, sortValue: row => row.name }]}/>)
    const names = () => screen.getAllByRole("listitem").map(item => item.textContent)
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name" }))
    expect(names()).toEqual(["Alpha", "Beta", "Gamma"])
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name, sorted ascending" }))
    expect(names()).toEqual(["Gamma", "Beta", "Alpha"])
    fireEvent.click(screen.getByRole("button", { name: "Sort by Name, sorted descending" }))
    expect(names()).toEqual(["Beta", "Alpha", "Gamma"])
  })
})
