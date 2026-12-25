import { cn } from "@/lib/utils"

const selectClass =
  "flex h-8 w-full min-w-0 items-center rounded-lg border border-input bg-background px-2.5 text-sm text-foreground shadow-sm transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20"

export function Select({ className, ref, ...props }: React.ComponentProps<"select">) {
  return <select ref={ref} className={cn(selectClass, className)} {...props} />
}
