import { lazy } from "react"
import { ListTree } from "lucide-react"
import type { FeatureModule } from "@/types/module"

export default {
  name: "Navigation",
  routes: [
    {
      path: "/navigation/menus",
      permission: "navigation.menus.read",
      label: "Menu Items",
      title: "Menu Items Management",
      detail: "Configure menu sections, items, permissions and ordering.",
      icon: ListTree,
      page: lazy(() => import("@/features/navigation/pages/NavigationMenusPage")),
    },
  ],
} satisfies FeatureModule
