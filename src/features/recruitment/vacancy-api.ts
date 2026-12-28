import { apiRequest } from "@/services/api-client"
import type { Compensation, Option } from "./manpower-api"

export const vacancyStatus = { Draft: 1, Open: 2, OnHold: 3, Filled: 4, Closed: 5, Cancelled: 6 } as const
export const postingStatus = { Draft: 1, Published: 2, Unpublished: 3, Closed: 4 } as const
export const workArrangements = { 1: "Onsite", 2: "Hybrid", 3: "Remote" } as const
export type VacancyStatus = keyof typeof vacancyStatus
export type PostingStatus = keyof typeof postingStatus

export type Demand = {
  id: string; number: string; departmentId: string; positionId: string; employmentTypeId: string
  approved: number; available: number; targetHiringDate: string
}
export type VacancyOptions = {
  organization: {
    departments: Option[]; positions: { departmentId: string; positionId: string; name: string }[]
    employmentTypes: Option[]; employees: Option[]; workLocations: Option[]; today: string
  }
  requisitions: Demand[]; pipelines: Option[]; canPublishCompensation: boolean
}
export type VacancyContent = {
  title: string; description: string; responsibilities: string; qualifications: string; skills: string | null
  experience: string | null; education: string | null; arrangement: keyof typeof workArrangements; workLocationId: string | null
  recruiterId: string | null; hiringManagerId: string | null; opensOn: string; closesOn: string; pipelineId: string
  headcount: number; showCompensation: boolean
}
export type VacancySummary = {
  id: string; number: string; manpowerRequestId: string; requisitionNumber: string; title: string
  status: VacancyStatus; headcount: number; reserved: number; hired: number; remaining: number; recruiterId: string | null; closesOn: string
}
export type History = { id: string; action: string; status: string; occurredAtUtc: string }
export type Vacancy = {
  summary: VacancySummary; departmentId: string; positionId: string; employmentTypeId: string; content: VacancyContent
  compensation: Compensation | null; history: History[]; rowVersion: string
}
export type VacancyInput = { manpowerRequestId: string; creationKey: string; content: VacancyContent; rowVersion?: string }
export type Posting = {
  id: string; number: string; vacancyId: string; vacancyNumber: string; title: string; audience: "Internal" | "External"
  channel: string; status: PostingStatus; vacancyStatus: VacancyStatus; opensOn: string; closesOn: string; rowVersion: string
}
export type PostingPreview = {
  posting: Posting; content: VacancyContent; department: string | null; employmentType: string | null; workLocation: string | null
  compensation: Compensation | null; currentlyVisible: boolean; history: History[]
}

export function vacancyApi(companyId: string) {
  const vacancies = "/api/recruitment/vacancies"
  const postings = "/api/recruitment/postings"
  const read = (signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
  return {
    options: (signal: AbortSignal) => apiRequest<VacancyOptions>(`${vacancies}/options`, read(signal)),
    vacancies: (offset: number, signal: AbortSignal, forPosting = false) =>
      apiRequest<VacancySummary[]>(`${vacancies}?offset=${offset}&forPosting=${forPosting}`, read(signal)),
    get: (id: string, signal: AbortSignal) => apiRequest<Vacancy>(`${vacancies}/${id}`, read(signal)),
    save: (body: VacancyInput, id?: string) => apiRequest<Vacancy>(id ? `${vacancies}/${id}` : vacancies,
      { method: id ? "PUT" : "POST", companyId, body }),
    vacancyStatus: (item: Vacancy, status: VacancyStatus) => apiRequest<Vacancy>(`${vacancies}/${item.summary.id}/status`,
      { method: "POST", companyId, body: { status: vacancyStatus[status], rowVersion: item.rowVersion } }),
    postings: (offset: number, signal: AbortSignal) => apiRequest<Posting[]>(`${postings}?offset=${offset}`, read(signal)),
    preview: (id: string, signal: AbortSignal) => apiRequest<PostingPreview>(`${postings}/${id}`, read(signal)),
    createPosting: (body: { vacancyId: string; audience: number; channel: string; creationKey: string }) =>
      apiRequest<Posting>(postings, { method: "POST", companyId, body }),
    postingStatus: (item: Posting, status: PostingStatus) => apiRequest<Posting>(`${postings}/${item.id}/status`,
      { method: "POST", companyId, body: { status: postingStatus[status], rowVersion: item.rowVersion } }),
  }
}
