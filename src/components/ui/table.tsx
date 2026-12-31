import { cn } from "@/lib/utils"

/** Semantic data table with its own horizontal scroll, for genuinely tabular data. */
export function Table({ className, label, ...props }: React.ComponentProps<"table"> & { label?: string }) {
  return <div className="w-full overflow-x-auto">
    <table aria-label={label} className={cn(
      "w-full border-collapse text-left text-sm",
      "[&_th]:border-b [&_th]:border-border [&_th]:px-4 [&_th]:py-2.5 [&_th]:align-bottom",
      "[&_thead_th]:bg-muted/40 [&_thead_th]:text-xs [&_thead_th]:font-semibold [&_thead_th]:uppercase [&_thead_th]:tracking-wide [&_thead_th]:text-muted-foreground",
      "[&_td]:border-b [&_td]:border-border [&_td]:px-4 [&_td]:py-3 [&_td]:align-top [&_tbody_tr:last-child>*]:border-b-0",
      className,
    )} {...props} />
  </div>
}
