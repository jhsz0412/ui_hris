import { useState, type ComponentProps } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/form-field"
import { cn } from "@/lib/utils"

export function PasswordField({ label, className, ...props }: ComponentProps<"input"> & { label: string }) {
  const [visible, setVisible] = useState(false)
  const inputId = typeof props.id === "string" ? props.id : props.name
  return <div>
    <Label htmlFor={inputId}>{label}</Label>
    <div className="relative">
      <Input {...props} id={inputId} className={cn("h-11 pr-12", className)} type={visible ? "text" : "password"} />
      <button type="button" className="absolute inset-y-0 right-0 flex items-center px-3 text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
        aria-label={visible ? "Hide " + label : "Show " + label} aria-pressed={visible} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18} aria-hidden="true"/> : <Eye size={18} aria-hidden="true"/>}
      </button>
    </div>
  </div>
}
