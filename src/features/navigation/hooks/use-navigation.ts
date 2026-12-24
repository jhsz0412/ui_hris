import { useQuery } from "@tanstack/react-query"
import {
  getMenuItems,
  getMenuSections,
  getNavigationAudit,
  getNavigationOptions,
  getNavigationTree,
  previewNavigation,
} from "@/features/navigation/api/navigation-api"
import type { NavigationAuditFilters } from "@/features/navigation/schemas/navigation-schema"

export const navigationKeys = {
  all: ["navigation"] as const,
  tree: ["navigation", "tree"] as const,
  sections: ["navigation", "sections"] as const,
  items: ["navigation", "items"] as const,
  options: ["navigation", "options"] as const,
  audit: (filters: NavigationAuditFilters) => ["navigation", "audit", filters] as const,
  preview: (roleIds: string[]) => ["navigation", "preview", roleIds] as const,
}

export function useNavigationTree(enabled = true) {
  return useQuery({
    queryKey: navigationKeys.tree,
    queryFn: ({ signal }) => getNavigationTree(signal),
    enabled,
    retry: false,
    staleTime: 15000,
  })
}

export function useNavigationSections(enabled = true) {
  return useQuery({
    queryKey: navigationKeys.sections,
    queryFn: ({ signal }) => getMenuSections(signal),
    enabled,
    retry: false,
  })
}

export function useNavigationItems(enabled = true) {
  return useQuery({
    queryKey: navigationKeys.items,
    queryFn: ({ signal }) => getMenuItems(signal),
    enabled,
    retry: false,
  })
}

export function useNavigationOptions(enabled = true) {
  return useQuery({
    queryKey: navigationKeys.options,
    queryFn: ({ signal }) => getNavigationOptions(signal),
    enabled,
    retry: false,
  })
}

export function useNavigationAudit(filters: NavigationAuditFilters, enabled = true) {
  return useQuery({
    queryKey: navigationKeys.audit(filters),
    queryFn: ({ signal }) => getNavigationAudit(filters, signal),
    enabled,
    retry: false,
  })
}

export function useNavigationPreview(roleIds: string[], enabled = true) {
  return useQuery({
    queryKey: navigationKeys.preview(roleIds),
    queryFn: () => previewNavigation(roleIds),
    enabled: enabled && roleIds.length > 0,
    retry: false,
  })
}
