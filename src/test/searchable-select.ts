import { act, fireEvent, waitFor, within } from "@testing-library/react"

export async function openSearchableSelect(input: HTMLElement) {
  act(() => input.focus())
  if (input.getAttribute("aria-expanded") !== "true") fireEvent.keyDown(input, { key: "ArrowDown" })
  const list = await waitFor(() => {
    const id = input.getAttribute("aria-controls")
    const element = id && document.getElementById(id)
    if (!element) throw new Error("Searchable select did not open")
    return element
  })
  return within(list)
}

export async function pickSearchOption(input: HTMLElement, name: string | RegExp) {
  const results = await openSearchableSelect(input)
  fireEvent.click(await results.findByRole("option", { name }))
}

export function clearSearchOption(input: HTMLElement) {
  fireEvent.click(within(input.parentElement!).getByRole("button", { name: "Clear selection" }))
}
