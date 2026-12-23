import DirectoryList from "@/components/directory/DirectoryList"
import { useUsers } from "@/features/identity/users/hooks/use-users"

export default function UsersPage() {
  const users = useUsers()
  return <DirectoryList title="Users" query={users} label={item => item.username}
    detail={item => item.isActive ? "Active" : "Inactive"}/>
}
