import DirectoryList from "@/components/directory/DirectoryList"
import { usePermissions } from "@/features/identity/permissions/hooks/use-permissions"

export default function PermissionsPage() {
  const permissions = usePermissions()
  return <DirectoryList title="Permissions" {...permissions} label={item => item.code}
    detail={item => item.module ? `${item.module}${item.name ? ` · ${item.name}` : ""}` : item.name}
    badge={item => item.isActive ? { variant: "success", label: "Active" } : { variant: "destructive", label: "Inactive" }}
  />
}
