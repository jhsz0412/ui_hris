import { useSyncExternalStore } from "react"

type Listener = () => void
const storageKey = "hris.company.selected"
const writeStorageKey = "hris.company.write"
function readIds(): string[] {
  try {
    const raw = window.localStorage.getItem(storageKey)
    if (!raw) return []
    try {
      const value = JSON.parse(raw) as unknown
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : []
    } catch { return [raw] }
  } catch { return [] }
}
function readWriteId(): string | null {
  try { return window.localStorage.getItem(writeStorageKey) } catch { return null }
}

let selectedIds = readIds()
let writeId = readWriteId()
let generation = 0
let controller = new AbortController()
const listeners = new Set<Listener>()
const resetHandlers = new Set<Listener>()

function publish(ids: string[], writeCompanyId: string | null, force = false) {
  const normalized = [...new Set(ids)]
  if (!force && normalized.join("|") === selectedIds.join("|") && writeCompanyId === writeId) return
  controller.abort()
  controller = new AbortController()
  selectedIds = normalized
  writeId = writeCompanyId && normalized.includes(writeCompanyId) ? writeCompanyId : normalized.length === 1 ? normalized[0] : null
  try {
    if (selectedIds.length) window.localStorage.setItem(storageKey, JSON.stringify(selectedIds))
    else window.localStorage.removeItem(storageKey)
    if (writeId) window.localStorage.setItem(writeStorageKey, writeId)
    else window.localStorage.removeItem(writeStorageKey)
  } catch { /* Storage may be disabled; selection still works for this session. */ }
  generation++
  resetHandlers.forEach(handler => handler())
  listeners.forEach(listener => listener())
}

export const companyContext = {
  get id() { return selectedIds[0] ?? null },
  get ids() { return selectedIds },
  get writeId() { return writeId },
  get generation() { return generation },
  get signal() { return controller.signal },
  subscribe(listener: Listener) { listeners.add(listener); return () => { listeners.delete(listener) } },
  onCompanyChange(handler: Listener) { resetHandlers.add(handler); return () => { resetHandlers.delete(handler) } },
  select(id: string | null, force = false) { publish(id ? [id] : [], id, force) },
  selectMany(ids: string[], force = false) { publish(ids, writeId, force) },
  selectWriteCompany(id: string | null) { publish(selectedIds, id) },
}
export const useCompanyId = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.id)
export const useCompanyIds = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.ids)
export const useWriteCompanyId = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.writeId)
export const useCompanyGeneration = () => useSyncExternalStore(companyContext.subscribe, () => companyContext.generation)
export function assertCompanyGeneration(expected: number) {
  if (expected !== generation) throw new DOMException("Company changed. Request discarded.", "AbortError")
}
