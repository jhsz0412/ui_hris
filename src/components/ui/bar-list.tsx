/** Single-series horizontal bar chart. Every value is printed, so color and length are never the only cue. */
export function BarList({ label, items, max }: {
  label: string
  items: { label: string; value: number }[]
  max?: number
}) {
  const scale = max ?? Math.max(1, ...items.map(item => item.value))
  return <ul aria-label={label} className="space-y-2">
    {items.map(item => <li key={item.label} className="space-y-1 text-sm">
      <div className="flex justify-between gap-3">
        <span className="min-w-0 break-words">{item.label}</span>
        <span className="font-medium tabular-nums">{item.value.toLocaleString()}</span>
      </div>
      <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-muted">
        <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, Math.max(0, item.value * 100 / Math.max(scale, 1)))}%` }}/>
      </div>
    </li>)}
  </ul>
}
