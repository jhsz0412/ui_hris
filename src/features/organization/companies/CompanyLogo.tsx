import { useEffect, useMemo } from "react"
import { Building2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { apiBlobRequest } from "@/services/api-client"
import { cn } from "@/lib/utils"

export default function CompanyLogo({ logoUrl, name, className }: { logoUrl: string | null; name: string; className?: string }) {
  const companyId = logoUrl?.match(/^\/api\/companies\/([0-9a-f-]+)\/logo$/i)?.[1]
  const logo = useQuery({ queryKey: ["company-logo", logoUrl], queryFn: ({ signal }) => apiBlobRequest(logoUrl!, signal, companyId),
    enabled: !!logoUrl, retry: false, staleTime: 5 * 60_000 })
  const objectUrl = useMemo(() => logo.data ? URL.createObjectURL(logo.data) : null, [logo.data])
  useEffect(() => () => { if (objectUrl) URL.revokeObjectURL(objectUrl) }, [objectUrl])
  return objectUrl
    ? <img src={objectUrl} alt={`${name} logo`} className={cn("object-contain", className)} />
    : <span aria-label={`${name} logo fallback`} role="img" className={cn("flex items-center justify-center rounded-lg bg-primary/10 text-primary", className)}><Building2 aria-hidden="true" /></span>
}
