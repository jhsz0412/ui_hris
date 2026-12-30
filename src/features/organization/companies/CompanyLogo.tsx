import { useLayoutEffect, useRef, useState } from "react"
import { Building2 } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { apiBlobRequest } from "@/services/api-client"
import { cn } from "@/lib/utils"

export default function CompanyLogo({ logoUrl, name, className }: { logoUrl: string | null; name: string; className?: string }) {
  const companyId = logoUrl?.match(/^\/api\/companies\/([0-9a-f-]+)\/logo$/i)?.[1]
  const logo = useQuery<Blob | null>({ queryKey: ["company-logo", logoUrl], queryFn: ({ signal }) => apiBlobRequest(logoUrl!, signal, companyId),
    enabled: !!logoUrl, retry: false, staleTime: 5 * 60_000 })
  const imageRef = useRef<HTMLImageElement>(null)
  const [failedLogo, setFailedLogo] = useState<Blob>()
  const blob = logo.data === failedLogo ? null : logo.data
  useLayoutEffect(() => {
    const image = imageRef.current
    if (!blob || !image) return
    const objectUrl = URL.createObjectURL(blob)
    image.src = objectUrl
    return () => URL.revokeObjectURL(objectUrl)
  }, [blob])

  return blob
    ? <img ref={imageRef} alt={`${name} logo`} className={cn("object-contain", className)} onError={() => setFailedLogo(blob)} />
    : <span aria-label={`${name} logo fallback`} role="img" className={cn("flex aspect-square items-center justify-center rounded-[10px] bg-primary/10 text-primary", className)}><Building2 aria-hidden="true" /></span>
}
