import { Toast } from "@base-ui/react/toast"
import { CircleCheck, Info, X } from "lucide-react"
import { toastManager } from "@/components/ui/toast-manager"

function Toasts() {
  const { toasts } = Toast.useToastManager()
  return toasts.map(item => <Toast.Root key={item.id} toast={item}
    className="pointer-events-auto flex items-start gap-3 rounded-lg border border-border bg-popover p-3 text-sm text-popover-foreground shadow-lg data-[ending-style]:opacity-0 data-[limited]:hidden transition-opacity">
    {item.type === "info"
      ? <Info className="mt-0.5 size-4 shrink-0 text-info" aria-hidden="true"/>
      : <CircleCheck className="mt-0.5 size-4 shrink-0 text-success" aria-hidden="true"/>}
    <Toast.Title className="m-0 min-w-0 flex-1 text-sm font-medium tracking-normal"/>
    <Toast.Close aria-label="Dismiss notification" className="rounded-md text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
      <X className="size-4" aria-hidden="true"/>
    </Toast.Close>
  </Toast.Root>)
}

export function Toaster() {
  return <Toast.Provider toastManager={toastManager} timeout={5000}>
    <Toast.Portal>
      <Toast.Viewport className="pointer-events-none fixed bottom-4 right-4 z-[60] flex w-80 max-w-[calc(100vw-2rem)] flex-col gap-2">
        <Toasts/>
      </Toast.Viewport>
    </Toast.Portal>
  </Toast.Provider>
}
