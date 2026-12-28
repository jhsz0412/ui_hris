import { apiBlobRequest, apiRequest, apiUpload } from "@/services/api-client"

export type AssessmentOption = { id: string; name: string }
export type AssessmentApplicationOption = { id: string; number: string; candidateName: string; vacancyTitle: string }
export type AssessmentOptions = { types: AssessmentOption[]; employees: AssessmentOption[]; applications: AssessmentApplicationOption[] }
export type AssessmentAttachment = { id: string; name: string; contentType: string; size: number; uploadedAtUtc: string }
export type Assessment = {
  id: string; applicationId: string; applicationNumber: string; candidateId: string; candidateName: string; vacancyTitle: string
  typeId: string; typeName: string; assignedToEmployeeId: string | null; assignedToName: string | null; instructions: string | null
  scheduledOn: string | null; dueOn: string | null; maximumScore: number | null; passingScore: number | null; score: number | null
  status: string; evaluatorEmployeeId: string | null; evaluatorName: string | null; remarks: string | null
  createdAtUtc: string; completedAtUtc: string | null; attachments: AssessmentAttachment[]; rowVersion: string
}
export type Verification = {
  id: string; applicationId: string; applicationNumber: string; candidateId: string; candidateName: string; vacancyTitle: string
  typeId: string; typeName: string; responsibleVerifierId: string; responsibleVerifierName: string; status: string
  consentObtained: boolean; consentObtainedAtUtc: string | null; consentEvidence: string | null
  startedAtUtc: string | null; completedAtUtc: string | null; findings: string | null
  attachments: AssessmentAttachment[]; rowVersion: string
}
export type AssessmentInput = {
  applicationId: string; typeId: string; assignedToEmployeeId: string | null; instructions: string | null
  scheduledOn: string | null; dueOn: string | null; maximumScore: number | null; passingScore: number | null; rowVersion: string | null
}

export function assessmentsApi(companyId: string) {
  const root = "/api/recruitment"
  const read = (signal: AbortSignal) => ({ companyId, companyIds: [companyId], signal })
  const query = (offset: number, status: string) => {
    const params = new URLSearchParams({ offset: String(offset) })
    if (status) params.set("status", status)
    return `?${params}`
  }
  return {
    assessmentOptions: (signal: AbortSignal) => apiRequest<AssessmentOptions>(`${root}/assessments/options`, read(signal)),
    assessmentList: (offset: number, status: string, signal: AbortSignal) =>
      apiRequest<Assessment[]>(`${root}/assessments${query(offset, status)}`, read(signal)),
    createAssessment: (body: AssessmentInput) => apiRequest<Assessment>(`${root}/assessments`, { method: "POST", companyId, body }),
    updateAssessment: (id: string, body: AssessmentInput) =>
      apiRequest<Assessment>(`${root}/assessments/${id}`, { method: "PUT", companyId, body }),
    result: (id: string, body: { evaluatorEmployeeId: string; score: number | null; remarks: string | null; rowVersion: string }) =>
      apiRequest<Assessment>(`${root}/assessments/${id}/result`, { method: "PUT", companyId, body }),
    cancelAssessment: (id: string, rowVersion: string) =>
      apiRequest<Assessment>(`${root}/assessments/${id}/cancel`, { method: "PUT", companyId, body: { rowVersion } }),
    assessmentUpload: (id: string, file: File) => {
      const body = new FormData()
      body.set("file", file)
      return apiUpload<AssessmentAttachment>(`${root}/assessments/${id}/attachments`, body, { companyId })
    },
    assessmentDownload: (id: string, fileId: string) =>
      apiBlobRequest(`${root}/assessments/${id}/attachments/${fileId}`, undefined, companyId),
    verificationOptions: (signal: AbortSignal) => apiRequest<AssessmentOptions>(`${root}/verifications/options`, read(signal)),
    verificationList: (offset: number, status: string, signal: AbortSignal) =>
      apiRequest<Verification[]>(`${root}/verifications${query(offset, status)}`, read(signal)),
    createVerification: (body: { applicationId: string; typeId: string; responsibleVerifierId: string; consentObtained: boolean; consentEvidence: string | null }) =>
      apiRequest<Verification>(`${root}/verifications`, { method: "POST", companyId, body }),
    updateVerification: (id: string, body: { responsibleVerifierId: string; status: string; consentObtained: boolean;
      consentEvidence: string | null; findings: string | null; rowVersion: string }) =>
      apiRequest<Verification>(`${root}/verifications/${id}`, { method: "PUT", companyId, body }),
    verificationUpload: (id: string, file: File) => {
      const body = new FormData()
      body.set("file", file)
      return apiUpload<AssessmentAttachment>(`${root}/verifications/${id}/attachments`, body, { companyId })
    },
    verificationDownload: (id: string, fileId: string) =>
      apiBlobRequest(`${root}/verifications/${id}/attachments/${fileId}`, undefined, companyId),
  }
}
