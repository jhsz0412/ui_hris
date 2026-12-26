import { apiRequest } from "@/services/api-client"
import {
  employeeProfileSchema,
  type AddressPayload,
  type ContactInformationPayload,
  type EmergencyContactPayload,
  type EmployeeProfile,
  type FamilyMemberPayload,
  type GovernmentIdentificationPayload,
  type PersonalInformationPayload,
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
