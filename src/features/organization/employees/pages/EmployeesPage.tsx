import DirectoryList from "@/components/directory/DirectoryList"
import { useEmployees } from "@/features/organization/employees/hooks/use-employees"

export default function EmployeesPage() {
  const employees = useEmployees()
  return <DirectoryList title="Employees" query={employees} label={item => item.firstName + " " + item.lastName}
    detail={item => [item.employeeNumber, item.employmentTypeName, item.employmentStatusName]
      .filter(Boolean).join(" · ")}
  />
}
