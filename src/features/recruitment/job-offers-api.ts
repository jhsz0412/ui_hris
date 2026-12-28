import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type JobOfferCandidate = {
  applicationId: string
  candidateId: string
  candidateName: string
  vacancyId: string
  vacancyTitle: string
  targetHiringDate: string
}
export type JobOfferOption = { id: string; name: string }
export type JobOfferOptions = {
  candidates: JobOfferCandidate[]
  declineReasons: JobOfferOption[]
  canEditCompensation: boolean
  today: string
}
export type JobOffer = {
  id: string
  applicationId: string
  candidateId: string
  vacancyId: string
  number: string
  version: number
  candidateName: string
  vacancyTitle: string
  departmentId: string
  positionId: string
  employmentTypeId: string
  workLocationId: string | null
  proposedStartDate: string
  compensation: number | null
  currency: string | null
  benefitsSummary: string
  terms: string
  validThrough: string
  status: string
  issuedAtUtc: string | null
  respondedAtUtc: string | null
  approvalRequestId: string | null
  declineReasonId: string | null
  lastApprovalError: string | null
  rowVersion: string
}
export type OfferHistory = {
  action: string
  status: string
  proposedStartDate: string
  compensation: number
  currency: string
  validThrough: string
  note: string | null
  occurredAtUtc: string
}
export type JobOfferDetail = {
  offer: JobOffer
  history: OfferHistory[]
  approval: {
    request: { requestId: string; workflowVersion: number; status: number }
    levels: { number: number; name: string; status: string; approvedTasks: number; totalTasks: number }[] | null
  } | null
}
export type JobOfferInput = {
  applicationId: string
  proposedStartDate: string
  compensation: number
  currency: string
  benefitsSummary: string
  terms: string
  validThrough: string
  rowVersion: string | null
}
export type CandidateOfferView = {
  reference: string
  candidateName: string
  vacancyTitle: string
  number: string
  proposedStartDate: string
  compensation: number
  currency: string
  benefitsSummary: string
  terms: string
  validThrough: string
  status: string
  declineReasons: JobOfferOption[]
}
export type InternalJobOfferItem = { id: string; offer: CandidateOfferView }
export type EmployeeApplicationDocument = {
  documentId: string
  versionId: string
  documentTypeName: string
  name: string
  contentType: string
  fileSize: number
  verificationStatus: string
  expirationDate: string | null
}
export type JobOfferHiringOptions = {
  applicationId: string
  applicationStage: string
  employeeId: string | null
  isInternalCandidate: boolean
  isComplete: boolean
  employees: { id: string; name: string; employeeNumber: string; eligible: boolean }[]
}
export type JobOfferHiringResult = {
  applicationId: string
  candidateId: string
  employeeId: string
  applicationStage: string
  vacancyStatus: string
}

const root = "/api/recruitment/offers"
export const jobOffersApi = {
  options: (companyId: string, signal?: AbortSignal) =>
    apiRequest<JobOfferOptions>(`${root}/options`, { companyId, companyIds: [companyId], signal }),
  list: (companyId: string, signal?: AbortSignal) =>
    apiRequest<JobOffer[]>(`${root}?offset=0`, { companyId, companyIds: [companyId], signal }),
  get: (companyId: string, id: string, signal?: AbortSignal) =>
    apiRequest<JobOfferDetail>(`${root}/${id}`, { companyId, companyIds: [companyId], signal }),
  save: (companyId: string, body: JobOfferInput, current?: JobOffer) =>
    apiRequest<JobOfferDetail>(`${root}${current ? `/${current.id}` : ""}`, {
      method: current ? "PUT" : "POST", companyId, body: { ...body, rowVersion: current?.rowVersion ?? null },
    }),
  amend: (companyId: string, current: JobOffer, body: JobOfferInput) =>
    apiRequest<JobOfferDetail>(`${root}/${current.id}/amend`, {
      method: "POST", companyId, body: { ...body, rowVersion: current.rowVersion },
    }),
  submit: (companyId: string, item: JobOffer) =>
    apiRequest<JobOfferDetail>(`${root}/${item.id}/submit`, { method: "POST", companyId, body: { rowVersion: item.rowVersion } }),
  issue: (companyId: string, item: JobOffer) =>
    apiRequest<JobOfferDetail>(`${root}/${item.id}/issue`, { method: "POST", companyId, body: { rowVersion: item.rowVersion } }),
  resend: (companyId: string, item: JobOffer) =>
    apiRequest<JobOfferDetail>(`${root}/${item.id}/resend`, { method: "POST", companyId }),
  withdraw: (companyId: string, item: JobOffer) =>
    apiRequest<JobOfferDetail>(`${root}/${item.id}/withdraw`, { method: "POST", companyId, body: { rowVersion: item.rowVersion } }),
  employeeDocuments: (companyId: string, applicationId: string, signal?: AbortSignal) =>
    apiRequest<EmployeeApplicationDocument[]>(`/api/recruitment/applications/${applicationId}/employee-documents`, {
      companyId, companyIds: [companyId], signal,
    }),
  hiringOptions: (companyId: string, offerId: string, signal?: AbortSignal) =>
    apiRequest<JobOfferHiringOptions>(`${root}/${offerId}/hiring-options`, {
      companyId, companyIds: [companyId], signal,
    }),
  completeHiring: (companyId: string, offer: JobOffer, employeeId: string, identityVerificationReason: string) =>
    apiRequest<JobOfferHiringResult>(`${root}/${offer.id}/complete-hiring`, {
      method: "POST", companyId, body: {
        employeeId, identityVerified: true, identityVerificationReason, rowVersion: offer.rowVersion,
      },
    }),
  downloadEmployeeDocument: (companyId: string, applicationId: string, documentId: string, versionId: string) =>
    apiBlobRequest(`/api/recruitment/applications/${applicationId}/employee-documents/${documentId}/versions/${versionId}/content`,
      undefined, companyId),
  candidateOffer: (company: string, accessCode: string) =>
    apiRequest<CandidateOfferView>(`/api/careers/${encodeURIComponent(company)}/offer`, {
      anonymous: true, credentials: "omit", method: "POST", body: { accessCode },
    }),
  respond: (company: string, accessCode: string, accept: boolean, declineReasonId: string | null) =>
    apiRequest<{ reference: string; status: string; respondedAtUtc: string }>(
      `/api/careers/${encodeURIComponent(company)}/offer/respond`, {
        anonymous: true, credentials: "omit", method: "POST", body: { accessCode, accept, declineReasonId },
      }),
  uploadPreEmploymentDocument: (company: string, accessCode: string, file: File) => {
    const data = new FormData()
    data.set("file", file)
    data.set("accessCode", accessCode)
    return apiUpload<void>(`/api/careers/${encodeURIComponent(company)}/pre-employment/documents`, data, {
      anonymous: true, credentials: "omit",
    })
  },
}
