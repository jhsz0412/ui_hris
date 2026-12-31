import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export function ErrorState({ message, onRetry, className }: {
  message: React.ReactNode
  onRetry?: () => void
  className?: string
}) {
  return <div className={cn("space-y-3", className)}>
    <Alert variant="destructive">{message}</Alert>
    {onRetry && <Button variant="outline" onClick={onRetry}>Retry</Button>}
  </div>
}
