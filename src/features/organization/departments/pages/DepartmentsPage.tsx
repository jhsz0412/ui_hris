import DirectoryList from "@/components/directory/DirectoryList"
import { useDepartments } from "@/features/organization/departments/hooks/use-departments"

export default function DepartmentsPage() {
  const departments = useDepartments()
  return <DirectoryList title="Departments" query={departments} label={item => item.name} />
}
