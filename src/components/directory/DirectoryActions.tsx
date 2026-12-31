import type { ReactNode } from "react"
import { Menu } from "@base-ui/react/menu"
import { Ellipsis, Eye } from "lucide-react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"

export type DirectoryAction = {
  label: string
  ariaLabel?: string
  icon?: ReactNode
  onClick: () => void
  disabled?: boolean
  destructive?: boolean
  title?: string
}

export function DirectoryActions({ label, onView, viewLabel, actions = [] }: {
  label: string
  onView?: () => void
  viewLabel?: string
  actions?: DirectoryAction[]
}) {
  return <div className="flex shrink-0 items-center gap-1">
    {onView && <Button type="button" variant="ghost" size="icon"
      className="text-muted-foreground hover:text-primary"
      aria-label={viewLabel ?? `View details for ${label}`} title="View details" onClick={onView}>
      <Eye size={16} aria-hidden="true"/>
    </Button>}
    {actions.length > 0 && <Menu.Root modal={false}>
      <Menu.Trigger type="button" aria-label={`More actions for ${label}`} title={`More actions for ${label}`}
        className="inline-flex size-9 items-center justify-center rounded-lg text-muted-foreground outline-none hover:bg-muted hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
        <Ellipsis size={18} aria-hidden="true"/>
      </Menu.Trigger>
      <Menu.Portal>
        <Menu.Positioner sideOffset={6} align="end" className="z-50">
          <Menu.Popup className="min-w-44 max-w-[calc(100vw-2rem)] rounded-lg border border-border bg-popover p-1.5 text-popover-foreground shadow-lg outline-none"
            finalFocus={() => document.querySelector('[role="dialog"][aria-modal="true"]') ? false : true}>
            {actions.map((action, index) => <Menu.Item key={`${action.label}-${index}`}
              aria-label={action.ariaLabel} title={action.title} disabled={action.disabled} onClick={action.onClick}
              className={cn("flex min-h-9 cursor-default items-center gap-2 rounded-md px-3 text-sm text-foreground outline-none data-[highlighted]:bg-muted data-[disabled]:opacity-50 [&_svg]:size-4 [&_svg]:shrink-0",
                action.destructive && "text-destructive data-[highlighted]:bg-destructive/10",
              )}>
              {action.icon && <span aria-hidden="true">{action.icon}</span>}{action.label}
            </Menu.Item>)}
          </Menu.Popup>
        </Menu.Positioner>
      </Menu.Portal>
    </Menu.Root>}
  </div>
}
