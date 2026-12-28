import { apiRequest } from "@/services/api-client"

export type ConductPolicy = {
  id: string
  code: string
  name: string
  description: string | null
  status: string
  currentVersion: number
  effectiveFrom: string
  effectiveTo: string | null
  createdAtUtc: string
  updatedAtUtc: string | null
  rowVersion: string
  versions: {
    id: string
    version: number
    title: string
    policyText: string
    effectiveFrom: string
    effectiveTo: string | null
    status: string
    publishedAtUtc: string | null
    createdAtUtc: string
    rowVersion: string
  }[]
}

export type ViolationCategory = {
  id: string
  severityLevelId: string | null
  code: string
  name: string
  description: string | null
  isActive: boolean
  rowVersion: string
}

export type PolicyOffense = {
  id: string
  violationCategoryId: string
  policyId: string | null
  policyVersionId: string | null
  severityLevelId: string | null
  recommendedSanctionTypeId: string | null
  code: string
  name: string
  description: string | null
  effectiveFrom: string
  effectiveTo: string | null
  isActive: boolean
  rowVersion: string
}

const root = "/api/employee-relations/code-of-conduct"

export const codeOfConductApi = {
  policies: (companyId: string, signal?: AbortSignal) =>
    apiRequest<ConductPolicy[]>(`${root}/policies`, { signal, companyId, companyIds: [companyId] }),
  savePolicy: (input: {
    code: string
    name: string
    description: string | null
    effectiveFrom: string
    effectiveTo: string | null
    title: string
    policyText: string
    rowVersion?: string
  }, companyId: string, id?: string) =>
    apiRequest<ConductPolicy>(`${root}/policies${id ? `/${id}` : ""}`,
      { method: id ? "PUT" : "POST", body: input, companyId }),
  policyStatus: (id: string, status: "Published" | "Inactive", rowVersion: string, companyId: string) =>
    apiRequest<ConductPolicy>(`${root}/policies/${id}/status`,
      { method: "POST", body: { status, rowVersion }, companyId }),
  categories: (companyId: string, signal?: AbortSignal) =>
    apiRequest<ViolationCategory[]>(`${root}/categories`, { signal, companyId, companyIds: [companyId] }),
  saveCategory: (input: {
    code: string
    name: string
    description: string | null
    severityLevelId: string | null
    isActive: boolean
    rowVersion?: string
  }, companyId: string, id?: string) =>
    apiRequest<ViolationCategory>(`${root}/categories${id ? `/${id}` : ""}`,
      { method: id ? "PUT" : "POST", body: input, companyId }),
  offenses: (companyId: string, signal?: AbortSignal, categoryId?: string) =>
    apiRequest<PolicyOffense[]>(`${root}/offenses${categoryId ? `?categoryId=${categoryId}` : ""}`,
      { signal, companyId, companyIds: [companyId] }),
  saveOffense: (input: {
    code: string
    name: string
    description: string | null
    violationCategoryId: string
    policyId: string | null
    policyVersionId: string | null
    severityLevelId: string | null
    recommendedSanctionTypeId: string | null
    effectiveFrom: string
    effectiveTo: string | null
    isActive: boolean
    rowVersion?: string
  }, companyId: string, id?: string) =>
    apiRequest<PolicyOffense>(`${root}/offenses${id ? `/${id}` : ""}`,
      { method: id ? "PUT" : "POST", body: input, companyId }),
}
