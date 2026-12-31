import { Children, cloneElement, isValidElement, useId } from "react"
import { cn } from "@/lib/utils"

export function Label({ className, ...props }: React.ComponentProps<"label">) {
  return <label className={cn("mb-1 block text-sm font-medium text-foreground", className)} {...props} />
}

/**
 * Label, control, optional help and error. Without `htmlFor`, the first element
 * child is treated as the control and receives a generated `id` (or keeps its own).
 */
export function FormField({
  className,
  label,
  htmlFor,
  description,
  error,
  required,
  children,
}: {
  label?: React.ReactNode
  htmlFor?: string
  description?: string
  error?: string
  required?: boolean
  className?: string
  children: React.ReactNode
}) {
  const generatedId = useId()
  let controlId = htmlFor
  let content = children
  if (label && !htmlFor) {
    const items = Children.toArray(children)
    const index = items.findIndex(item => isValidElement(item))
    const control = items[index]
    if (isValidElement<{ id?: string }>(control)) {
      controlId = control.props.id ?? generatedId
      items[index] = cloneElement(control, { id: controlId })
      content = items
    }
  }

  return (
    <div className={cn("space-y-1", className)}>
      {label && (
        <Label htmlFor={controlId}>
          {label}
          {required && <span className="ml-0.5 text-destructive" aria-hidden="true">*</span>}
        </Label>
      )}
      {content}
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
