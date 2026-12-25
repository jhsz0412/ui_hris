import DirectoryList from "@/components/directory/DirectoryList"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"

export default function PositionsPage() {
  const positions = usePositions()
  return <DirectoryList title="Positions" query={positions} label={item => item.name} />
}
