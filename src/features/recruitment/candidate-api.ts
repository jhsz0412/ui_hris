import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"
import type { Option } from "./manpower-api"

export const availabilityValues = ["Unknown", "Available", "OpenToContact", "Unavailable"] as const
export type Availability = typeof availabilityValues[number]
export const availabilityName = (value: Availability) => value === "OpenToContact" ? "Open to contact" : value
export type Education = { institution: string; qualification: string; field: string | null; completionYear: number | null }
export type Employment = { employer: string; role: string; startedOn: string | null; endedOn: string | null }
export type Certification = { name: string; issuer: string | null; issuedOn: string | null; expiresOn: string | null }
export type Background = { education: Education[]; employment: Employment[]; certifications: Certification[]; skills: string[] }
export type CandidateProfile = { firstName: string | null; lastName: string | null; email: string | null; phone: string | null;
  address: string | null; sourceId: string | null; background: Background }
export type CandidateSummary = { id: string; number: string; name: string; internal: boolean; sourceId: string | null; talentCategoryId: string | null;
  availability: Availability; disposition: "Active" | "Archived" | "Merged" | "Disposed"; mergedIntoId: string | null; tags: string[]; rowVersion: string }
export type CandidateOptions = { sources: Option[]; talentCategories: Option[]; employees: (Option & { employeeNumber: string; eligible: boolean })[] }
export type CandidateFile = { id: string; originalCandidateId: string; name: string; purpose: string; contentType: string; size: number; uploadedAtUtc: string }
export type CandidateNote = { id: string; text: string; confidential: boolean; occurredAtUtc: string }
export type CandidateEvent = { id: string; eventType: string; reason: string | null; noticeVersion: string | null; occurredAtUtc: string }
export type CandidateApplication = { id: string; number: string; vacancyId: string; vacancyTitle: string; stage: string; active: boolean; submittedAtUtc: string }
export type Candidate = { summary: CandidateSummary; profile: CandidateProfile; employeeId: string | null; recruitmentConsent: boolean;
  talentPoolConsent: boolean; retainUntil: string | null; legalHold: boolean; files: CandidateFile[]; notes: CandidateNote[]; history: CandidateEvent[];
  applications: CandidateApplication[] }
export type Duplicate = { candidate: CandidateSummary; emailMatch: boolean; phoneMatch: boolean; employmentMatch: boolean }
export type CandidateInput = { creationKey: string; employeeId: string | null; profile: CandidateProfile; rowVersion?: string }
export type CandidateFilters = { search: string; sourceId: string; categoryId: string; availability: string; talentPool: boolean; archived: boolean; offset: number }

export function candidateApi(companyId: string) {
  const root = "/api/recruitment/candidates"
  const read = (signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
  const command = <T,>(id: string, path: string, body: unknown, method: "PUT" | "POST" = "POST") =>
    apiRequest<T>(`${root}/${id}/${path}`, { companyId, method, body })
  return {
    list: (filters: CandidateFilters, signal: AbortSignal) => {
      const query = new URLSearchParams(Object.entries(filters).filter(([, value]) => value !== "").map(([name, value]) => [name, String(value)]))
      return apiRequest<CandidateSummary[]>(`${root}?${query}`, read(signal))
    },
    options: (signal: AbortSignal) => apiRequest<CandidateOptions>(`${root}/options`, read(signal)),
    get: (id: string, signal: AbortSignal) => apiRequest<Candidate>(`${root}/${id}`, read(signal)),
    save: (body: CandidateInput, id?: string) => apiRequest<Candidate>(id ? `${root}/${id}` : root, { companyId, method: id ? "PUT" : "POST", body }),
    duplicates: (id: string, signal: AbortSignal) => apiRequest<Duplicate[]>(`${root}/${id}/duplicates`, read(signal)),
    talent: (candidate: Candidate, categoryId: string | null, availability: number, tags: string[]) => command<Candidate>(candidate.summary.id, "talent",
      { categoryId, availability, tags, rowVersion: candidate.summary.rowVersion }, "PUT"),
    consent: (candidate: Candidate, noticeVersion: string, recruitmentConsent: boolean, talentPoolConsent: boolean, reason: string) =>
      command<Candidate>(candidate.summary.id, "consent", { noticeVersion, recruitmentConsent, talentPoolConsent, reason, rowVersion: candidate.summary.rowVersion }),
    retention: (candidate: Candidate, retainUntil: string | null, legalHold: boolean, reason: string) =>
      command<Candidate>(candidate.summary.id, "retention", { retainUntil, legalHold, reason, rowVersion: candidate.summary.rowVersion }, "PUT"),
    archive: (candidate: Candidate, reason: string) => command<Candidate>(candidate.summary.id, "archive",
      { archived: candidate.summary.disposition !== "Archived", reason, rowVersion: candidate.summary.rowVersion }, "PUT"),
    merge: (candidate: Candidate, target: CandidateSummary, reason: string) => command<Candidate>(candidate.summary.id, "merge",
      { targetId: target.id, reason, sourceVersion: candidate.summary.rowVersion, targetVersion: target.rowVersion }),
    note: (candidate: Candidate, text: string, confidential: boolean) => command<CandidateNote>(candidate.summary.id, "notes", { text, confidential }),
    apply: (candidate: Candidate, vacancyId: string, submissionKey: string) => command<CandidateApplication>(candidate.summary.id, "applications", { vacancyId, submissionKey }),
    upload: (candidate: Candidate, file: File, purpose: string) => {
      const data = new FormData()
      data.set("file", file)
      data.set("purpose", purpose)
      data.set("rowVersion", candidate.summary.rowVersion)
      return apiUpload<CandidateFile>(`${root}/${candidate.summary.id}/files`, data, { companyId })
    },
    download: (candidateId: string, fileId: string) => apiBlobRequest(`${root}/${candidateId}/files/${fileId}`, undefined, companyId),
  }
}
