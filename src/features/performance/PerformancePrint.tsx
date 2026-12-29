import { useRef, type ReactNode } from "react"
import { createPortal } from "react-dom"
import { Printer } from "lucide-react"
import { Button } from "@/components/ui/button"

export function PerformancePrint({ title, label, children }: { title: string; label: string; children: ReactNode }) {
  const target = useRef<HTMLElement>(null)
  function print() {
    const section = target.current
    if (!section) return
    section.setAttribute("data-performance-print", "")
    document.body.classList.add("performance-printing")
    window.addEventListener("afterprint", () => {
      document.body.classList.remove("performance-printing")
      section.removeAttribute("data-performance-print")
    }, { once: true })
    window.print()
  }
  return <>
    <Button variant="outline" onClick={print}><Printer />{label}</Button>
    {createPortal(<section ref={target} className="hidden space-y-3 text-black" aria-label={title}>
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>, document.body)}
  </>
}
