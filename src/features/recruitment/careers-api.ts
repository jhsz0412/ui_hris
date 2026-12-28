import { apiRequest } from "@/services/api-client"
import type { CandidateApplication } from "./candidate-api"
import type { Compensation } from "./manpower-api"
import type { InternalJobOfferItem } from "./job-offers-api"

export const arrangementName = (value: string) => value === "OnSite" ? "Onsite" : value

export type CareerJob = { postingId: string; company: string; title: string; summary: string; workArrangement: string; closesOn: string }
export type CareerOpening = { job: CareerJob; labels: { department: string | null; employmentType: string | null; location: string | null }
  responsibilities: string; qualifications: string; skills: string | null; experience: string | null; education: string | null
  compensation: Compensation | null; opensOn: string; privacyVersion: string; privacyNotice: string; applicationsEnabled: boolean }
export type CareerJobList = { company: string; jobs: CareerJob[] }
export type Confirmation = { reference: string; accessCode: string; accessExpiresAtUtc: string }
export type CareerStatus = { reference: string; status: string; receivedAtUtc: string }
export type PublicApplication = { verificationCode: string; earlierAccessCode?: string; submissionKey: string; firstName: string; lastName: string
  phone?: string; privacyVersion: string; consent: boolean }

function query(search: string, arrangement: string, offset: number) {
  const params = new URLSearchParams({ offset: String(offset) })
  if (search.trim()) params.set("search", search.trim())
  if (arrangement) params.set("arrangement", arrangement)
  return `?${params}`
}

export function publicCareers(company: string) {
  const root = `/api/careers/${encodeURIComponent(company)}`
  const read = { anonymous: true, credentials: "omit" } as const
  const post = { ...read, method: "POST" } as const
  return {
    jobs: (search: string, arrangement: string, offset: number, signal: AbortSignal) =>
      apiRequest<CareerJobList>(`${root}/jobs${query(search, arrangement, offset)}`, { ...read, signal }),
    get: (posting: string, signal: AbortSignal) => apiRequest<CareerOpening>(`${root}/jobs/${posting}`, { ...read, signal }),
    verify: (posting: string, email: string) => apiRequest<void>(`${root}/jobs/${posting}/verify`, { ...post, body: { email } }),
    contact: (posting: string, code: string, signal: AbortSignal) =>
      apiRequest<{ email: string }>(`${root}/jobs/${posting}/verified-contact`, { ...post, body: { code }, signal }),
    apply: (posting: string, body: PublicApplication) => apiRequest<Confirmation>(`${root}/jobs/${posting}/apply`, { ...post, body }),
    track: (accessCode: string) => apiRequest<CareerStatus>(`${root}/tracking`, { ...post, body: { accessCode } }),
    revoke: (accessCode: string) => apiRequest<void>(`${root}/tracking/revoke`, { ...post, body: { accessCode } }),
    upload: (accessCode: string, file: File) => {
      const body = new FormData()
      body.set("accessCode", accessCode)
      body.set("file", file)
      return apiRequest<void>(`${root}/resume`, { ...post, body })
    },
  }
}

export function internalCareers(companyId: string) {
  const root = "/api/recruitment/opportunities"
  const read = (signal: AbortSignal) => ({ signal, companyId, companyIds: [companyId] })
  return {
    jobs: (search: string, arrangement: string, offset: number, signal: AbortSignal) =>
      apiRequest<CareerJobList>(`${root}${query(search, arrangement, offset)}`, read(signal)),
    get: (posting: string, signal: AbortSignal) => apiRequest<CareerOpening>(`${root}/${posting}`, read(signal)),
    options: (signal: AbortSignal) => apiRequest<{ employeeName: string; documents: { id: string; name: string; versionId: string }[] }>(`${root}/options`, read(signal)),
    applications: (signal: AbortSignal) => apiRequest<CandidateApplication[]>(`${root}/applications`, read(signal)),
    offers: (signal: AbortSignal) => apiRequest<InternalJobOfferItem[]>(`${root}/offers`, read(signal)),
    respondToOffer: (offerId: string, accept: boolean, declineReasonId: string | null) =>
      apiRequest<{ reference: string; status: string; respondedAtUtc: string }>(`/api/recruitment/offers/${offerId}/response`, {
        method: "POST", companyId, body: { accessCode: null, accept, declineReasonId },
      }),
    apply: (posting: string, body: { submissionKey: string; privacyVersion: string; consent: boolean; employeeDocumentIds: string[] }) =>
      apiRequest<CandidateApplication>(`${root}/${posting}/apply`, { method: "POST", companyId, body }),
  }
}
