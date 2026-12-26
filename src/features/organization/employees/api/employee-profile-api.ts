import { apiRequest } from "@/services/api-client"
import {
  employeeProfileSchema,
  type AddressPayload,
  type ContactInformationPayload,
  type EducationPayload,
  type EligibilityPayload,
  type EmergencyContactPayload,
  type EmployeeProfile,
  type FamilyMemberPayload,
  type GovernmentIdentificationPayload,
  type LicensePayload,
  type PersonalInformationPayload,
  type ReferencePayload,
  type SkillPayload,
  type TrainingPayload,
  type WorkExperiencePayload,
} from "@/features/organization/employees/schemas/employee-profile-schema"

function parseProfile(response: unknown): EmployeeProfile {
  const result = employeeProfileSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid employee profile data.")
  return result.data
}

function employeePath(employeeId: string, suffix: string): string {
  return `/api/organization/employees/${employeeId}/${suffix}`
}

export async function getEmployeeProfile(employeeId: string, signal?: AbortSignal): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "profile"), { signal }))
}

export async function saveEmployeePersonalInformation(
  employeeId: string,
  values: PersonalInformationPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "personal-information"), {
    method: "PUT",
    body: values,
  }))
}

export async function saveEmployeeContactInformation(
  employeeId: string,
  values: ContactInformationPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "contact-information"), {
    method: "PUT",
    body: values,
  }))
}

export async function createEmployeeAddress(
  employeeId: string,
  values: AddressPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "addresses"), {
    method: "POST",
    body: values,
  }))
}

export async function updateEmployeeAddress(
  employeeId: string,
  addressId: string,
  values: AddressPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `addresses/${addressId}`), {
    method: "PUT",
    body: values,
  }))
}

export async function deleteEmployeeAddress(
  employeeId: string,
  addressId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `addresses/${addressId}`), {
    method: "DELETE",
    body: { rowVersion },
  }))
}

export async function createEmployeeEmergencyContact(
  employeeId: string,
  values: EmergencyContactPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "emergency-contacts"), {
    method: "POST",
    body: values,
  }))
}

export async function updateEmployeeEmergencyContact(
  employeeId: string,
  contactId: string,
  values: EmergencyContactPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `emergency-contacts/${contactId}`), {
    method: "PUT",
    body: values,
  }))
}

export async function deleteEmployeeEmergencyContact(
  employeeId: string,
  contactId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `emergency-contacts/${contactId}`), {
    method: "DELETE",
    body: { rowVersion },
  }))
}

export async function createEmployeeFamilyMember(
  employeeId: string,
  values: FamilyMemberPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "family-members"), {
    method: "POST",
    body: values,
  }))
}

export async function updateEmployeeFamilyMember(
  employeeId: string,
  memberId: string,
  values: FamilyMemberPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `family-members/${memberId}`), {
    method: "PUT",
    body: values,
  }))
}

export async function deleteEmployeeFamilyMember(
  employeeId: string,
  memberId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, `family-members/${memberId}`), {
    method: "DELETE",
    body: { rowVersion },
  }))
}

export async function createEmployeeGovernmentIdentification(
  employeeId: string,
  values: GovernmentIdentificationPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, "government-identifications"), {
    method: "POST",
    body: values,
  }))
}

export async function updateEmployeeGovernmentIdentification(
  employeeId: string,
  identificationId: string,
  values: GovernmentIdentificationPayload,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(
    employeePath(employeeId, `government-identifications/${identificationId}`),
    { method: "PUT", body: values },
  ))
}

export async function deleteEmployeeGovernmentIdentification(
  employeeId: string,
  identificationId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(
    employeePath(employeeId, `government-identifications/${identificationId}`),
    { method: "DELETE", body: { rowVersion } },
  ))
}

async function mutateProfessionalProfile(
  employeeId: string,
  suffix: string,
  method: "POST" | "PUT" | "DELETE",
  body: unknown,
): Promise<EmployeeProfile> {
  return parseProfile(await apiRequest<unknown>(employeePath(employeeId, suffix), { method, body }))
}

export function createEmployeeEducation(employeeId: string, values: EducationPayload): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "education", "POST", values)
}

export function updateEmployeeEducation(
  employeeId: string,
  educationId: string,
  values: EducationPayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `education/${educationId}`, "PUT", values)
}

export function deleteEmployeeEducation(
  employeeId: string,
  educationId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `education/${educationId}`, "DELETE", { rowVersion })
}

export function createEmployeeWorkExperience(
  employeeId: string,
  values: WorkExperiencePayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "work-experiences", "POST", values)
}

export function updateEmployeeWorkExperience(
  employeeId: string,
  experienceId: string,
  values: WorkExperiencePayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `work-experiences/${experienceId}`, "PUT", values)
}

export function deleteEmployeeWorkExperience(
  employeeId: string,
  experienceId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `work-experiences/${experienceId}`, "DELETE", { rowVersion })
}

export function createEmployeeEligibility(
  employeeId: string,
  values: EligibilityPayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "eligibilities", "POST", values)
}

export function updateEmployeeEligibility(
  employeeId: string,
  eligibilityId: string,
  values: EligibilityPayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `eligibilities/${eligibilityId}`, "PUT", values)
}

export function deleteEmployeeEligibility(
  employeeId: string,
  eligibilityId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `eligibilities/${eligibilityId}`, "DELETE", { rowVersion })
}

export function createEmployeeLicense(employeeId: string, values: LicensePayload): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "licenses", "POST", values)
}

export function updateEmployeeLicense(
  employeeId: string,
  licenseId: string,
  values: LicensePayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `licenses/${licenseId}`, "PUT", values)
}

export function deleteEmployeeLicense(
  employeeId: string,
  licenseId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `licenses/${licenseId}`, "DELETE", { rowVersion })
}

export function createEmployeeTraining(employeeId: string, values: TrainingPayload): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "trainings", "POST", values)
}

export function updateEmployeeTraining(
  employeeId: string,
  trainingId: string,
  values: TrainingPayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `trainings/${trainingId}`, "PUT", values)
}

export function deleteEmployeeTraining(
  employeeId: string,
  trainingId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `trainings/${trainingId}`, "DELETE", { rowVersion })
}

export function createEmployeeSkill(employeeId: string, values: SkillPayload): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "skills", "POST", values)
}

export function updateEmployeeSkill(
  employeeId: string,
  skillId: string,
  values: SkillPayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `skills/${skillId}`, "PUT", values)
}

export function deleteEmployeeSkill(
  employeeId: string,
  skillId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `skills/${skillId}`, "DELETE", { rowVersion })
}

export function createEmployeeReference(employeeId: string, values: ReferencePayload): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, "references", "POST", values)
}

export function updateEmployeeReference(
  employeeId: string,
  referenceId: string,
  values: ReferencePayload,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `references/${referenceId}`, "PUT", values)
}

export function deleteEmployeeReference(
  employeeId: string,
  referenceId: string,
  rowVersion: string,
): Promise<EmployeeProfile> {
  return mutateProfessionalProfile(employeeId, `references/${referenceId}`, "DELETE", { rowVersion })
}
