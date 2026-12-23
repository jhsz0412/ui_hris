import DirectoryList from "@/components/directory/DirectoryList"
import { usePermissions } from "@/features/identity/permissions/hooks/use-permissions"

export default function PermissionsPage() {
  const permissions = usePermissions()
  return <DirectoryList title="Permissions" query={permissions} label={item => item.code}/>
}
