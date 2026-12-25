import { cn } from "@/lib/utils"
import type { VariantProps } from "class-variance-authority"
import { cva } from "class-variance-authority"

const alertVariants = cva(
  "relative rounded-lg border p-4 text-sm [&>svg]:absolute [&>svg]:left-3.5 [&>svg]:top-4 [&>svg]:text-current [&>svg~*]:pl-8",
  {
    variants: {
      variant: {
        default: "border-border bg-background text-foreground",
        destructive: "border-destructive-border bg-destructive-subtle text-destructive-subtle-foreground",
        success: "border-success-border bg-success-subtle text-success-subtle-foreground",
        warning: "border-warning-border bg-warning-subtle text-warning-subtle-foreground",
        info: "border-info-border bg-info-subtle text-info-subtle-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
)

type AlertProps = VariantProps<typeof alertVariants> & {
  title?: string
  description?: string
  className?: string
  children?: React.ReactNode
  role?: "alert" | "status"
}

export function Alert({ variant, title, description, className, children, role = "alert" }: AlertProps) {
  return (
    <div data-slot="alert" className={cn(alertVariants({ variant }), className)} role={role}>
      {title && <h5 className="mb-1 font-semibold">{title}</h5>}
      {description && <p className="text-current/80">{description}</p>}
      {children}
    </div>
  )
}
