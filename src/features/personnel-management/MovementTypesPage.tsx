import { ArrowRightLeft } from "lucide-react"
import { ReferenceTypesPage } from "./ReferenceTypesPage"

export default function MovementTypesPage() {
  return <ReferenceTypesPage
    kind="movement-types"
    title="Movement Types"
    description="Configure company employee movement types for"
    itemLabel="movement type"
    pluralLabel="movement types"
    managePermission="personnel.movement-types.manage"
    icon={<ArrowRightLeft />}
  />
}
