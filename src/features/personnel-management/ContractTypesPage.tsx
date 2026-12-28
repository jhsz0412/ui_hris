import { FileText } from "lucide-react"
import { ReferenceTypesPage } from "./ReferenceTypesPage"

export default function ContractTypesPage() {
  return <ReferenceTypesPage
    kind="contract-types"
    title="Contract Types"
    description="Configure company contract types used by employment contracts for"
    itemLabel="contract type"
    pluralLabel="contract types"
    managePermission="personnel.contract-types.manage"
    icon={<FileText />}
  />
}
