import { cn } from "@/lib/utils"

/** Right-aligned footer for dialog forms. Order: secondary (Cancel) first, primary last. */
export function DialogActions({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cn("flex flex-wrap justify-end gap-2 border-t border-border pt-4", className)}>{children}</div>
}
