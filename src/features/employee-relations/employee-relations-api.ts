import { apiRequest } from "@/services/api-client"

export type EmployeeRelationsReferenceKind =
  | "incident-types"
  | "violation-classifications"
  | "severity-levels"
  | "disciplinary-action-types"
  | "case-closure-reasons"

export type EmployeeRelationsReference = {
  id: string
  code: string
  name: string
  description: string | null
  isActive: boolean
  rowVersion: string
}

export type EmployeeRelationsReferencePayload = {
  code: string
  name: string
  description: string | null
  isActive: boolean
  rowVersion?: string
}

const root = (kind: EmployeeRelationsReferenceKind) => `/api/employee-relations/${kind}`

export const employeeRelationsApi = {
  list: (kind: EmployeeRelationsReferenceKind, companyId: string, signal?: AbortSignal) =>
    apiRequest<EmployeeRelationsReference[]>(root(kind), { signal, companyId, companyIds: [companyId] }),
  save: (kind: EmployeeRelationsReferenceKind, payload: EmployeeRelationsReferencePayload, companyId: string, id?: string) =>
    apiRequest<EmployeeRelationsReference>(id ? `${root(kind)}/${id}` : root(kind),
      { method: id ? "PUT" : "POST", body: payload, companyId }),
  setStatus: (kind: EmployeeRelationsReferenceKind, id: string, isActive: boolean, rowVersion: string, companyId: string) =>
    apiRequest<EmployeeRelationsReference>(`${root(kind)}/${id}/status`,
      { method: "PUT", body: { isActive, rowVersion }, companyId }),
}
