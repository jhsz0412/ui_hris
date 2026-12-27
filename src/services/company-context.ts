import { useSyncExternalStore } from "react"

type Listener = () => void

let selected: string | null = null
let generation = 0
let controller = new AbortController()
const listeners = new Set<Listener>()
const resetHandlers = new Set<Listener>()

export const companyContext = {
  get id() { return selected },
  get generation() { return generation },
  get signal() { return controller.signal },
  subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
  onCompanyChange(handler: Listener) { resetHandlers.add(handler); return () => { resetHandlers.delete(handler) } },
  select(id: string | null, force = false) {
    if (!force && selected === id) return
    controller.abort()
    controller = new AbortController()
    selected = id
    generation++
    resetHandlers.forEach(handler => handler())
    listeners.forEach(listener => listener())
  },
}
export const useCompanyId = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.id)
export const useCompanyGeneration = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.generation)
export function assertCompanyGeneration(expected: number) {
  if (expected !== generation) throw new DOMException("Company changed. Request discarded.", "AbortError")
}
