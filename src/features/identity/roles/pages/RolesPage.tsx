import DirectoryList from "@/components/directory/DirectoryList"
import { useRoles } from "@/features/identity/roles/hooks/use-roles"

export default function RolesPage() {
  const roles = useRoles()
  return <DirectoryList title="Roles" query={roles} label={item => item.name}
    detail={item => item.permissionIds.length + (item.permissionIds.length === 1 ? " permission" : " permissions")}/>
}
