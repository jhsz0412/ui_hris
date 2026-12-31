import { cn } from "@/lib/utils"

export function Textarea({ className, ref, rows = 3, ...props }: React.ComponentProps<"textarea">) {
  return <textarea ref={ref} rows={rows} data-slot="textarea" className={cn(
    "block min-h-20 w-full min-w-0 rounded-lg border border-input bg-background px-3 py-2 text-sm font-normal text-foreground transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:bg-input/50 disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20 dark:bg-input/30",
    className,
  )} {...props} />
}
