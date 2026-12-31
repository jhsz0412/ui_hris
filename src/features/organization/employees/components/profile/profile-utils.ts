import type {
  EmployeeAddress,
  EmployeeContactInformation,
  EmployeeEducation,
  EmployeeEligibility,
  EmployeeEmergencyContact,
  EmployeeFamilyMember,
  EmployeeGovernmentIdentification,
  EmployeeLicense,
  EmployeePersonalInformation,
  EmployeeReference,
  EmployeeSkill,
  EmployeeTraining,
  EmployeeWorkExperience,
} from "@/features/organization/employees/schemas/employee-profile-schema"

export type ProfileTab =
  | "overview"
  | "personal"
  | "employment"
  | "family"
  | "qualifications"
  | "documents"
  | "requirements"
  | "contracts"
  | "movements"
  | "relations"
  | "performance"
  | "benefits"
  | "overtime"
  | "attendance"

export type ProfileEditor =
  | { kind: "personal"; record?: EmployeePersonalInformation }
  | { kind: "contact"; record?: EmployeeContactInformation }
  | { kind: "address"; record?: EmployeeAddress }
  | { kind: "emergency"; record?: EmployeeEmergencyContact }
  | { kind: "family"; record?: EmployeeFamilyMember }
  | { kind: "government"; record?: EmployeeGovernmentIdentification }
  | { kind: "education"; record?: EmployeeEducation }
  | { kind: "work"; record?: EmployeeWorkExperience }
  | { kind: "eligibility"; record?: EmployeeEligibility }
  | { kind: "license"; record?: EmployeeLicense }
  | { kind: "training"; record?: EmployeeTraining }
  | { kind: "skill"; record?: EmployeeSkill }
  | { kind: "reference"; record?: EmployeeReference }

export type ProfileDeleteKind =
  | "address"
  | "emergency"
  | "family"
  | "government"
  | "education"
  | "work"
  | "eligibility"
  | "license"
  | "training"
  | "skill"
  | "reference"

export type ProfileDeleteTarget = {
  kind: ProfileDeleteKind
  id: string
  rowVersion: string
  label: string
}

export const deleteHeadings: Record<ProfileDeleteKind, string> = {
  address: "Remove address",
  emergency: "Remove emergency contact",
  family: "Remove family member",
  government: "Remove government identification",
  education: "Remove education record",
  work: "Remove work experience",
  eligibility: "Remove eligibility",
  license: "Remove license",
  training: "Remove training record",
  skill: "Remove skill",
  reference: "Remove reference",
}

export function editorTitle(editor: ProfileEditor): string {
  switch (editor.kind) {
    case "personal": return editor.record ? "Edit personal information" : "Add personal information"
    case "contact": return editor.record ? "Edit contact information" : "Add contact information"
    case "address": return editor.record ? "Edit address" : "Add address"
    case "emergency": return editor.record ? "Edit emergency contact" : "Add emergency contact"
    case "family": return editor.record ? "Edit family member" : "Add family member"
    case "government": return editor.record ? "Edit government identification" : "Add government identification"
    case "education": return editor.record ? "Edit education record" : "Add education record"
    case "work": return editor.record ? "Edit work experience" : "Add work experience"
    case "eligibility": return editor.record ? "Edit eligibility" : "Add eligibility"
    case "license": return editor.record ? "Edit license" : "Add license"
    case "training": return editor.record ? "Edit training record" : "Add training record"
    case "skill": return editor.record ? "Edit skill" : "Add skill"
    case "reference": return editor.record ? "Edit reference" : "Add reference"
  }
}

export function valueOrDash(value?: string | null): string {
  return value || "—"
}

export function dateRange(start: string, end?: string | null): string {
  return `${start} – ${end || "Present"}`
}

export function formatHours(hours: number): string {
  return `${hours} ${hours === 1 ? "hour" : "hours"}`
}

export function formatLongDate(value?: string | null): string {
  if (!value) return "—"
  const parsed = new Date(`${value.slice(0, 10)}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime())) return value
  return parsed.toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  })
}

export function formatTimestamp(value?: string | null): string {
  if (!value) return "—"
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? "—" : date.toLocaleString()
}

export function licenseNotice(licenses: EmployeeLicense[]): string {
  const expired = licenses.filter(item => item.isExpired).length
  const expiringSoon = licenses.filter(item => item.isExpiringSoon).length
  const parts: string[] = []
  if (expired > 0) parts.push(`${expired} ${expired === 1 ? "license has" : "licenses have"} expired`)
  if (expiringSoon > 0) {
    parts.push(`${expiringSoon} ${expiringSoon === 1 ? "license is" : "licenses are"} expiring within 30 days`)
  }
  return `License expiration notice: ${parts.join("; ")}.`
}
