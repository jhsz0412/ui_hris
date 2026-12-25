import { cn } from "@/lib/utils"

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("mb-1 block text-sm font-medium text-foreground", className)} {...props} />
}

export function FormField({
  className,
  label,
  htmlFor,
  description,
  error,
  required,
  children,
}: {
  label?: string
  htmlFor?: string
  description?: string
  error?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <Label htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
        </Label>
      )}
      {children}
      {description && <p className="text-xs text-muted-foreground">{description}</p>}
      {error && (
        <p
          role="alert"
          className="mt-1 rounded-md border border-destructive-border bg-destructive-subtle px-2 py-1 text-xs text-destructive-subtle-foreground"
        >
          {error}
        </p>
      )}
    </div>
  )
}
