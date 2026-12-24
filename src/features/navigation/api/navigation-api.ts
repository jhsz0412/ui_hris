import { apiRequest } from "@/services/api-client"
import {
  menuItemSchema,
  menuSectionSchema,
  navigationAuditPageSchema,
  navigationOptionsSchema,
  navigationPreviewSchema,
  navigationTreeSectionSchema,
  parseNavigationData,
  type MenuItem,
  type MenuItemInput,
  type MenuItemPositionInput,
  type MenuSection,
  type MenuSectionInput,
  type NavigationAuditFilters,
  type NavigationAuditPage,
  type NavigationOptions,
  type NavigationPreview,
  type NavigationTreeSection,
} from "@/features/navigation/schemas/navigation-schema"

const sectionsSchema = menuSectionSchema.array()
const itemsSchema = menuItemSchema.array()
const treeSchema = navigationTreeSectionSchema.array()

export function getNavigationTree(signal?: AbortSignal): Promise<NavigationTreeSection[]> {
  return apiRequest<unknown>("/api/navigation/tree", { signal })
    .then(response => parseNavigationData(treeSchema, response, "navigation tree"))
}

export function getMenuSections(signal?: AbortSignal): Promise<MenuSection[]> {
  return apiRequest<unknown>("/api/navigation/sections", { signal })
    .then(response => parseNavigationData(sectionsSchema, response, "menu section"))
}

export function getMenuItems(signal?: AbortSignal): Promise<MenuItem[]> {
  return apiRequest<unknown>("/api/navigation/items", { signal })
    .then(response => parseNavigationData(itemsSchema, response, "menu item"))
}

export function getNavigationOptions(signal?: AbortSignal): Promise<NavigationOptions> {
  return apiRequest<unknown>("/api/navigation/options", { signal })
    .then(response => parseNavigationData(navigationOptionsSchema, response, "navigation options"))
}

export function getNavigationAudit(filters: NavigationAuditFilters, signal?: AbortSignal): Promise<NavigationAuditPage> {
  const query = new URLSearchParams({ page: String(filters.page), pageSize: String(filters.pageSize) })
  if (filters.entityType) query.set("entityType", filters.entityType)
  if (filters.action) query.set("action", filters.action)
  if (filters.search?.trim()) query.set("search", filters.search.trim())
  return apiRequest<unknown>(`/api/navigation/audit?${query.toString()}`, { signal })
    .then(response => parseNavigationData(navigationAuditPageSchema, response, "navigation audit"))
}

export async function createMenuSection(values: MenuSectionInput): Promise<MenuSection> {
  const response = await apiRequest<unknown>("/api/navigation/sections", { method: "POST", body: values })
  return parseNavigationData(menuSectionSchema, response, "menu section")
}

export async function updateMenuSection(id: string, values: MenuSectionInput): Promise<MenuSection> {
  const response = await apiRequest<unknown>(`/api/navigation/sections/${id}`, { method: "PUT", body: values })
  return parseNavigationData(menuSectionSchema, response, "menu section")
}

export function deleteMenuSection(id: string) {
  return apiRequest<void>(`/api/navigation/sections/${id}`, { method: "DELETE" })
}

export function reorderMenuSections(sectionIds: string[]) {
  return apiRequest<unknown>("/api/navigation/sections/reorder", {
    method: "POST",
    body: { sectionIds },
  }).then(response => parseNavigationData(sectionsSchema, response, "menu section"))
}

export async function createMenuItem(values: MenuItemInput): Promise<MenuItem> {
  const response = await apiRequest<unknown>("/api/navigation/items", { method: "POST", body: values })
  return parseNavigationData(menuItemSchema, response, "menu item")
}

export async function updateMenuItem(id: string, values: MenuItemInput): Promise<MenuItem> {
  const response = await apiRequest<unknown>(`/api/navigation/items/${id}`, { method: "PUT", body: values })
  return parseNavigationData(menuItemSchema, response, "menu item")
}

export function deleteMenuItem(id: string) {
  return apiRequest<void>(`/api/navigation/items/${id}`, { method: "DELETE" })
}

export function reorderMenuItems(items: MenuItemPositionInput[]) {
  return apiRequest<unknown>("/api/navigation/items/reorder", {
    method: "POST",
    body: { items },
  }).then(response => parseNavigationData(itemsSchema, response, "menu item"))
}

export function previewNavigation(roleIds: string[]): Promise<NavigationPreview> {
  return apiRequest<unknown>("/api/navigation/preview", { method: "POST", body: { roleIds } })
    .then(response => parseNavigationData(navigationPreviewSchema, response, "navigation preview"))
}
