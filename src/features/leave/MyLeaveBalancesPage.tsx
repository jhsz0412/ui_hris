import { ErrorState } from "@/components/ui/error-state"
import { LoadingState } from "@/components/ui/loading-state"
import { useQuery } from "@tanstack/react-query"
import { Wallet } from "lucide-react"
import { useState, type ReactNode } from "react"
import { DirectoryRows, DirectorySurface } from "@/components/directory/DirectorySurface"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import Dialog from "@/components/ui/dialog"
import { EmptyState } from "@/components/ui/empty-state"
import { PageHeader } from "@/components/ui/page-header"
import { balanceApi, type Balance } from "./leave-balance-api"
import { useLeaveCompany } from "./use-leave-company"

export function BalanceTable({ rows, action, showEmployee = !!action }: {
  rows: Balance[]; action?: (row: Balance) => ReactNode; showEmployee?: boolean
}) {
  if (!rows.length) return <EmptyState icon={<Wallet />} title="No leave balances" />
  return <DirectoryRows label="Leave balances" rows={rows.map(row => ({ ...row, id: `${row.employeeId}/${row.leavePeriodId}` }))}
    columns={[
      { key: "type", label: "Leave type", primary: true, cell: row => row.leaveTypeName },
      ...(showEmployee ? [{ key: "employee", label: "Employee", cell: (row: Balance) => row.employeeName }] : []),
      { key: "period", label: "Period", cell: row => <><div>{row.leavePeriodName}</div><small>{row.periodStartDate} to {row.periodEndDate}</small></> },
      { key: "granted", label: "Granted", cell: row => row.grantedDays },
      { key: "adjusted", label: "Adjusted", cell: row => row.adjustedDays },
      { key: "reserved", label: "Reserved", cell: row => row.reservedDays },
      { key: "consumed", label: "Consumed", cell: row => row.consumedDays },
      { key: "available", label: "Available", cell: row => <strong>{row.availableDays}</strong> },
      { key: "expired", label: "Expired", cell: row => row.expiredDays ?? 0 },
      { key: "expiry", label: "Next expiration", cell: row => row.nextExpiry ? `${row.nextExpiringDays} days · ${row.nextExpiry}` : "—" },
      { key: "cto", label: "Available CTO", cell: row => row.ctoAvailableDays ?? 0 },
      ...(action ? [{ key: "actions", label: "Actions", actions: true, cell: action }] : []),
    ]} />
}

function MyCreditHistory({ company, balance, close }: { company: string; balance: Balance; close: () => void }) {
  const history = useQuery({
    queryKey: ["leave-balances", company, "me", "history", balance.leaveTypeId, balance.leavePeriodId], retry: false,
    queryFn: ({ signal }) => balanceApi.myHistory(company, signal, balance),
  })
  return <Dialog title={`${balance.leaveTypeName} credit history`} size="lg" onClose={close}>
    {history.error ? <ErrorState className="p-4" message={history.error.message} onRetry={() => void history.refetch()} />
      : history.isPending ? <LoadingState className="p-0">Loading credit history…</LoadingState>
      : !history.data.length ? <p>No credit transactions in this period.</p>
      : <DirectoryRows rows={history.data} label="My credit history" columns={[
        { key: "date", label: "Posted", primary: true, cell: row => row.createdAtUtc.slice(0, 10) },
        { key: "type", label: "Transaction", cell: row => row.entryType.replace(/([a-z])([A-Z])/g, "$1 $2") },
        { key: "credit", label: "Credit change", cell: row => row.grantedDelta + row.adjustedDelta },
        { key: "reserved", label: "Reserved change", cell: row => row.reservedDelta },
        { key: "used", label: "Used change", cell: row => row.consumedDelta },
        { key: "expiry", label: "Expires", cell: row => row.expiresOn ?? "—" },
        { key: "reason", label: "Reason", cell: row => row.reason ?? "" },
      ]} />}
  </Dialog>
}

export function SelfLeaveBalances({ company, generation }: { company: string; generation: number }) {
  const [history, setHistory] = useState<Balance>()
  const balances = useQuery({ queryKey: ["leave-balances", company, generation, "me"],
    queryFn: ({ signal }) => balanceApi.mine(company, signal), retry: false })
  return <>
    <DirectorySurface title="Leave balances">
      {balances.isPending ? <LoadingState rows={3}>Loading balances…</LoadingState>
        : balances.error ? <ErrorState className="p-4" message={balances.error.message} onRetry={() => void balances.refetch()} />
        : <BalanceTable rows={balances.data} showEmployee={false} action={row =>
          <Button variant="outline" size="sm" onClick={() => setHistory(row)}>Credit history</Button>} />}
    </DirectorySurface>
    {history && <MyCreditHistory company={company} balance={history} close={() => setHistory(undefined)} />}
  </>
}

export default function MyLeaveBalancesPage() {
  const { company, generation } = useLeaveCompany()
  return <div className="space-y-6">
    <PageHeader title="My Balances" description="Leave entitlements and available days for your company employment." />
    {!company ? <Alert>Select a company to view your leave balances.</Alert>
      : <SelfLeaveBalances key={`${company}/${generation}`} company={company} generation={generation} />}
  </div>
}
