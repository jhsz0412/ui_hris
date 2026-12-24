import { z } from "zod"

export const menuTypeSchema = z.union([z.literal(1), z.literal(2), z.literal(3)])
export type MenuType = z.infer<typeof menuTypeSchema>

export const permissionMatchModeSchema = z.union([z.literal(1), z.literal(2)])
export type PermissionMatchMode = z.infer<typeof permissionMatchModeSchema>

export type NavigationTreeItem = {
  id: string
  code: string
  label: string
  description: string | null
  icon: string
  route: string | null
  externalUrl: string | null
  menuType: MenuType
  permissionMatchMode: PermissionMatchMode
  sortOrder: number
  isSearchable: boolean
  openInNewTab: boolean
  children: NavigationTreeItem[]
}

export const navigationTreeItemSchema: z.ZodType<NavigationTreeItem> = z.lazy(() => z.object({
  id: z.string(),
  code: z.string(),
  label: z.string(),
  description: z.string().nullable(),
  icon: z.string(),
  route: z.string().nullable(),
  externalUrl: z.string().nullable(),
  menuType: menuTypeSchema,
  permissionMatchMode: permissionMatchModeSchema,
  sortOrder: z.number(),
  isSearchable: z.boolean(),
  openInNewTab: z.boolean(),
  children: z.array(navigationTreeItemSchema),
}))

export const navigationTreeSectionSchema = z.object({
  id: z.string(),
  code: z.string(),
  label: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number(),
  items: z.array(navigationTreeItemSchema),
})
export type NavigationTreeSection = z.infer<typeof navigationTreeSectionSchema>

export const menuSectionSchema = z.object({
  id: z.string(),
  code: z.string(),
  label: z.string(),
  description: z.string().nullable(),
  sortOrder: z.number(),
  isActive: z.boolean(),
  itemCount: z.number(),
  rowVersion: z.string().nullable().transform(value => value ?? ""),
})
export type MenuSection = z.infer<typeof menuSectionSchema>

export const menuItemSchema = z.object({
  id: z.string(),
  code: z.string(),
  label: z.string(),
  description: z.string().nullable(),
  menuSectionId: z.string(),
  parentMenuItemId: z.string().nullable(),
  icon: z.string(),
  route: z.string().nullable(),
  externalUrl: z.string().nullable(),
  menuType: menuTypeSchema,
  permissionMatchMode: permissionMatchModeSchema,
  permissions: z.array(z.string()),
  sortOrder: z.number(),
  isActive: z.boolean(),
  isVisible: z.boolean(),
  isSearchable: z.boolean(),
  isSystem: z.boolean(),
  openInNewTab: z.boolean(),
  rowVersion: z.string().nullable().transform(value => value ?? ""),
})
export type MenuItem = z.infer<typeof menuItemSchema>

export const navigationPermissionOptionSchema = z.object({
  id: z.string(),
  code: z.string(),
  name: z.string(),
  module: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
})
export type NavigationPermissionOption = z.infer<typeof navigationPermissionOptionSchema>

export const navigationRoleOptionSchema = z.object({
  id: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  isActive: z.boolean(),
  isSystemRole: z.boolean(),
  permissionCodes: z.array(z.string()),
})
export type NavigationRoleOption = z.infer<typeof navigationRoleOptionSchema>

export const navigationOptionsSchema = z.object({
  permissions: z.array(navigationPermissionOptionSchema),
  roles: z.array(navigationRoleOptionSchema),
  routes: z.array(z.string()),
})
export type NavigationOptions = z.infer<typeof navigationOptionsSchema>

export const navigationPreviewSchema = z.object({
  roleIds: z.array(z.string()),
  roles: z.array(z.string()),
  permissions: z.array(z.string()),
  sections: z.array(navigationTreeSectionSchema),
})
export type NavigationPreview = z.infer<typeof navigationPreviewSchema>

export const navigationAuditLogSchema = z.object({
  id: z.string(),
  entityType: z.string(),
  entityId: z.string(),
  action: z.string(),
  oldValues: z.string().nullable(),
  newValues: z.string().nullable(),
  performedByUserId: z.string().nullable(),
  performedAtUtc: z.string(),
  correlationId: z.string().nullable(),
})
export type NavigationAuditLog = z.infer<typeof navigationAuditLogSchema>

export const navigationAuditPageSchema = z.object({
  items: z.array(navigationAuditLogSchema),
  total: z.number(),
})
export type NavigationAuditPage = z.infer<typeof navigationAuditPageSchema>

export type MenuSectionInput = {
  code: string
  label: string
  description: string | null
  sortOrder: number
  isActive: boolean
  rowVersion?: string
}

export type MenuItemInput = {
  code: string
  label: string
  description: string | null
  menuSectionId: string
  parentMenuItemId: string | null
  icon: string
  route: string | null
  externalUrl: string | null
  menuType: MenuType
  permissionMatchMode: PermissionMatchMode
  permissions: string[]
  sortOrder: number
  isActive: boolean
  isVisible: boolean
  isSearchable: boolean
  openInNewTab: boolean
  rowVersion?: string
}

export type MenuItemPositionInput = {
  id: string
  menuSectionId: string
  parentMenuItemId: string | null
  sortOrder: number
}

export type NavigationAuditFilters = {
  page: number
  pageSize: number
  entityType?: string
  action?: string
  search?: string
}

export function parseNavigationData<T>(schema: z.ZodType<T>, response: unknown, label: string): T {
  const result = schema.safeParse(response)
  if (!result.success) throw new Error(`The server returned invalid ${label} data.`)
  return result.data
}
