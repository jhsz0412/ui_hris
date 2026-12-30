import { useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { Alert } from "@/components/ui/alert"
import { Button } from "@/components/ui/button"
import { Checkbox } from "@/components/ui/checkbox"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import {
  ADMINISTRATION_METHODS,
  type BenefitCategory,
  type BenefitType,
} from "./benefits-api"

function Identity({ code, name, existing, setCode, setName }: {
  code: string
  name: string
  existing: boolean
  setCode: (value: string) => void
  setName: (value: string) => void
}) {
  return <div className="grid gap-3 sm:grid-cols-2">
    <label className="grid gap-1">Name<Input required maxLength={100} value={name} onChange={e => setName(e.target.value)} /></label>
    <label className="grid gap-1">Code<Input required disabled={existing} maxLength={40} pattern="[A-Za-z0-9\-]+"
      value={code} onChange={e => setCode(e.target.value)} /></label>
  </div>
}

export function CategoryEditor({ category, save }: {
  category?: BenefitCategory
  save: (input: Omit<BenefitCategory, "id" | "rowVersion">) => Promise<void>
}) {
  const [code, setCode] = useState(category?.code ?? "")
  const [name, setName] = useState(category?.name ?? "")
  const [description, setDescription] = useState(category?.description ?? "")
  const [sortOrder, setSortOrder] = useState(category?.sortOrder ?? 100)
  const [isActive, setIsActive] = useState(category?.isActive ?? true)
  const mutation = useMutation({
    mutationFn: () => save({ code, name, description: description || null, sortOrder, isActive }),
  })

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <Identity code={code} name={name} existing={!!category} setCode={setCode} setName={setName} />
      <label className="grid gap-1">Description<Input maxLength={500} value={description}
        onChange={e => setDescription(e.target.value)} /></label>
      <label className="grid gap-1">Sort order<Input required type="number" min="0" max="9999" step="1" value={sortOrder}
        onChange={e => setSortOrder(Number(e.target.value))} /></label>
      <label className="flex items-center gap-2"><Checkbox checked={isActive}
        onChange={e => setIsActive(e.target.checked)} />Active</label>
      <Button type="submit" disabled={mutation.isPending}>Save category</Button>
    </fieldset>
  </form>
}

export function TypeEditor({ type, save }: {
  type?: BenefitType
  save: (input: Omit<BenefitType, "id" | "rowVersion">) => Promise<void>
}) {
  const [code, setCode] = useState(type?.code ?? "")
  const [name, setName] = useState(type?.name ?? "")
  const [administrationMethod, setAdministrationMethod] = useState(type?.administrationMethod ?? 1)
  const [description, setDescription] = useState(type?.description ?? "")
  const [isActive, setIsActive] = useState(type?.isActive ?? true)
  const mutation = useMutation({
    mutationFn: () => save({ code, name, administrationMethod, description: description || null, isActive }),
  })

  return <form className="space-y-4" onSubmit={event => { event.preventDefault(); mutation.mutate() }}>
    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}
    <fieldset className="space-y-4" disabled={mutation.isPending}>
      <Identity code={code} name={name} existing={!!type} setCode={setCode} setName={setName} />
      <label className="grid gap-1">Administration method
        <Select value={administrationMethod} onChange={e => setAdministrationMethod(Number(e.target.value))}>
          {Object.entries(ADMINISTRATION_METHODS).map(([value, label]) =>
            <option key={value} value={value}>{label}</option>)}
        </Select>
      </label>
      <label className="grid gap-1">Description<Input maxLength={500} value={description}
        onChange={e => setDescription(e.target.value)} /></label>
      <label className="flex items-center gap-2"><Checkbox checked={isActive}
        onChange={e => setIsActive(e.target.checked)} />Active</label>
      <Button type="submit" disabled={mutation.isPending}>Save benefit type</Button>
    </fieldset>
  </form>
}
