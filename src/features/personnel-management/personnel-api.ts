import { apiRequest } from "@/services/api-client"

export type PersonnelReferenceKind = "contract-types" | "movement-types"

export type PersonnelReferenceType = {
  id: string
  code: string
  name: string
  description: string | null
  isActive: boolean
  rowVersion: string
}

export type PersonnelReferenceTypePayload = {
  code: string
  name: string
  description: string | null
  isActive: boolean
  rowVersion?: string
}

const root = (kind: PersonnelReferenceKind) => "/api/personnel/" + kind

const readScope = (companyId?: string) =>
  companyId ? { companyId, companyIds: [companyId] } : {}

export const personnelApi = {
  list: (kind: PersonnelReferenceKind, signal?: AbortSignal, companyId?: string) =>
    apiRequest<PersonnelReferenceType[]>(root(kind), { signal, ...readScope(companyId) }),
  save: (kind: PersonnelReferenceKind, payload: PersonnelReferenceTypePayload, id?: string, companyId?: string) =>
    apiRequest<PersonnelReferenceType>(id ? root(kind) + "/" + id : root(kind),
      { method: id ? "PUT" : "POST", body: payload, companyId }),
  setStatus: (kind: PersonnelReferenceKind, id: string, isActive: boolean, rowVersion: string, companyId?: string) =>
    apiRequest<PersonnelReferenceType>(root(kind) + "/" + id + "/status",
      { method: "PUT", body: { isActive, rowVersion }, companyId }),
}
