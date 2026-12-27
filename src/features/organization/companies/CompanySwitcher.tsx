import { useEffect } from "react"
import { useNavigate } from "react-router-dom"
import { Select } from "@/components/ui/select"
import { companyContext, useCompanyId } from "@/services/company-context"
import { useCompanies } from "./company-api"

export default function CompanySwitcher() {
  const companyId = useCompanyId()
  const companies = useCompanies()
  const navigate = useNavigate()
  useEffect(() => {
    if (!companies.data) return
    if (companyId && !companies.data.some(c => c.id === companyId)) companyContext.select(null)
    else if (!companyId && companies.data.length === 1) companyContext.select(companies.data[0].id)
  }, [companyId, companies.data])
  return <label className="flex min-w-0 items-center gap-2 text-sm">
    <span className="sr-only">Company</span>
    <Select aria-label="Company" value={companyId ?? ""} disabled={companies.isPending || companies.isError}
      onChange={event => { navigate("/dashboard", { replace: true }); companyContext.select(event.target.value || null) }}>
      <option value="">{companies.isPending ? "Loading companies…" : "Select company"}</option>
      {companies.data?.map(company => <option key={company.id} value={company.id}>{company.displayName} ({company.code})</option>)}
    </Select>
    {companies.isError && <button type="button" onClick={() => void companies.refetch()} className="text-destructive">Retry companies</button>}
  </label>
}
