import { cn } from "@/lib/utils"
import { type VariantProps, cva } from "class-variance-authority"

const skeleton = cva("animate-pulse rounded-md bg-muted", {
  variants: {
    variant: {
      text: "h-4 w-20",
      avatar: "size-8 rounded-full",
      title: "h-4 w-1/3",
      button: "h-8 w-1/3",
      circle: "size-4 rounded-full",
    },
  },
  defaultVariants: {
    variant: "text",
  },
})

export function Skeleton({ className, variant }: { className?: string; variant?: VariantProps<typeof skeleton>["variant"] }) {
  return <div aria-hidden="true" data-slot="skeleton" className={cn(skeleton({ variant }), className)} />
}
