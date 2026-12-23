import { useState, type ComponentProps } from "react"
import { Eye, EyeOff } from "lucide-react"
import { Input } from "@/components/ui/input"

export function PasswordField({ label, ...props }: ComponentProps<"input"> & { label: string }) {
  const [visible, setVisible] = useState(false)
  return <div>
    <label htmlFor={props.name}>{label}</label>
    <div className="relative">
      <Input {...props} id={props.name} className="h-11 pr-12" type={visible ? "text" : "password"} />
      <button type="button" className="absolute inset-y-0 right-0 px-3 text-slate-500"
        aria-label={visible ? "Hide " + label : "Show " + label} onClick={() => setVisible(!visible)}>
        {visible ? <EyeOff size={18}/> : <Eye size={18}/>}
      </button>
    </div>
  </div>
}
