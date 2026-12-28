import { afterEach, expect, it, vi } from "vitest"
import { withCompanyFetch } from "@/test/company-fetch"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { MemoryRouter } from "react-router-dom"
import AppProviders from "@/app/providers/AppProviders"
import AppRouter from "@/app/router/AppRouter"
import { signedIn, signedOut, store } from "@/app/store/store"
import {
  employeeFormSchema,
  toEmployeePayload,
  type Employee,
  type EmployeeFormInput,
  type EmployeePayload,
} from "@/features/organization/employees/schemas/employee-schema"
import type {
  EmployeeDocument,
  EmployeeDocumentType,
} from "@/features/organization/employees/schemas/employee-document-schema"
import {
  documentTypeFormSchema,
  toDocumentTypePayload,
  validateDocumentFile,
} from "@/features/organization/employees/schemas/employee-document-schema"
import {
  addressFormSchema,
  contactInformationFormSchema,
  educationFormSchema,
  eligibilityFormSchema,
  emergencyContactFormSchema,
  familyMemberFormSchema,
  governmentIdentificationFormSchema,
  licenseFormSchema,
  personalInformationFormSchema,
  referenceFormSchema,
  skillFormSchema,
  toAddressPayload,
  toContactInformationPayload,
  toEducationPayload,
  toEligibilityPayload,
  toEmergencyContactPayload,
  toFamilyMemberPayload,
  toGovernmentIdentificationPayload,
  toLicensePayload,
  toPersonalInformationPayload,
  toReferencePayload,
  toSkillPayload,
  toTrainingPayload,
  toWorkExperiencePayload,
  trainingFormSchema,
  workExperienceFormSchema,
  type AddressFormInput,
  type AddressPayload,
  type ContactInformationFormInput,
  type ContactInformationPayload,
  type EducationFormInput,
  type EducationPayload,
  type EligibilityFormInput,
  type EligibilityPayload,
  type EmergencyContactFormInput,
  type EmergencyContactPayload,
  type EmployeeProfile,
  type FamilyMemberFormInput,
  type FamilyMemberPayload,
  type GovernmentIdentificationFormInput,
  type GovernmentIdentificationPayload,
  type LicenseFormInput,
  type LicensePayload,
  type PersonalInformationFormInput,
  type PersonalInformationPayload,
  type ReferenceFormInput,
  type ReferencePayload,
  type SkillFormInput,
  type SkillPayload,
  type TrainingFormInput,
  type TrainingPayload,
  type WorkExperienceFormInput,
  type WorkExperiencePayload,
} from "@/features/organization/employees/schemas/employee-profile-schema"

const session = () => ({ accessToken: crypto.randomUUID(), expiresUtc: new Date(Date.now() + 60000).toISOString() })

const ACTOR_ID = "aaaaaaaa-0000-0000-0000-000000000001"
const ALEX_ID = "00000000-0000-0000-0000-000000000001"
const BEA_ID = "00000000-0000-0000-0000-000000000002"
const CARLOS_ID = "00000000-0000-0000-0000-000000000003"
const DANA_ID = "00000000-0000-0000-0000-000000000004"
const DEPT_HR = "10000000-0000-0000-0000-000000000001"
const DEPT_FIN = "10000000-0000-0000-0000-000000000002"
const POS_OFFICER = "20000000-0000-0000-0000-000000000001"
const POS_MANAGER = "20000000-0000-0000-0000-000000000002"
const POS_ACCOUNTANT = "20000000-0000-0000-0000-000000000003"
const TYPE_PERM = "30000000-0000-0000-0000-000000000001"
const TYPE_CONTRACT = "30000000-0000-0000-0000-000000000002"
const STATUS_ACTIVE = "40000000-0000-0000-0000-000000000001"
const STATUS_ONLEAVE = "40000000-0000-0000-0000-000000000002"
const STATUS_RESIGNED = "40000000-0000-0000-0000-000000000003"
const LOC_HQ = "50000000-0000-0000-0000-000000000001"
const LOC_BRANCH = "50000000-0000-0000-0000-000000000002"
const REASON_RESIGN = "60000000-0000-0000-0000-000000000001"

const ALEX_NAME = "Alex M. Santos Jr."
const BEA_NAME = "Bea Cruz"
const CARLOS_NAME = "Carlos Reyes"
const DANA_NAME = "Dana Lim"

const allManagePermissions = [
  "employees.read", "employees.manage", "employees.private", "employees.identifiers.read",
  "employees.history.read", "employees.documents.read", "employees.documents.manage",
  "employees.documents.verify", "employees.documents.requirements.manage",
  "departments.read", "positions.read", "employment.read",
]

const ADDRESS_ID = "70000000-0000-0000-0000-000000000001"
const EMERGENCY_ID = "70000000-0000-0000-0000-000000000002"
const FAMILY_ID = "70000000-0000-0000-0000-000000000003"
const GOVERNMENT_ID = "70000000-0000-0000-0000-000000000004"
const EDUCATION_ID = "70000000-0000-0000-0000-000000000005"
const WORK_ID = "70000000-0000-0000-0000-000000000006"
const ELIGIBILITY_ID = "70000000-0000-0000-0000-000000000007"
const LICENSE_ID = "70000000-0000-0000-0000-000000000008"
const LICENSE_EXPIRING_ID = "70000000-0000-0000-0000-000000000009"
const LICENSE_EXPIRED_ID = "70000000-0000-0000-0000-000000000010"
const TRAINING_ID = "70000000-0000-0000-0000-000000000011"
const SKILL_ID = "70000000-0000-0000-0000-000000000012"
const REFERENCE_ID = "70000000-0000-0000-0000-000000000013"
const DOCUMENT_TYPE_PDS = "80000000-0000-0000-0000-000000000001"
const DOCUMENT_PDS_ID = "90000000-0000-0000-0000-000000000001"
const DOCUMENT_VERSION_V2_ID = "90000000-0000-0000-0000-000000000002"
const DOCUMENT_VERSION_V1_ID = "90000000-0000-0000-0000-000000000003"

function dayFromToday(offset: number): string {
  const date = new Date()
  date.setUTCDate(date.getUTCDate() + offset)
  return date.toISOString().slice(0, 10)
}

const departments = [
  { id: DEPT_HR, code: "HR", name: "Human Resources", isActive: true, sortOrder: 1, employeeCount: 2, childDepartmentCount: 0, rowVersion: "d-hr" },
  { id: DEPT_FIN, code: "FIN", name: "Finance", isActive: true, sortOrder: 2, employeeCount: 2, childDepartmentCount: 0, rowVersion: "d-fin" },
]

const positions = [
  { id: POS_OFFICER, code: "HR-OFFICER", title: "HR Officer", isActive: true, rowVersion: "p-officer" },
  { id: POS_MANAGER, code: "MANAGER", title: "Manager", isActive: true, rowVersion: "p-manager" },
  { id: POS_ACCOUNTANT, code: "ACCOUNTANT", title: "Accountant", isActive: true, rowVersion: "p-accountant" },
]

const employmentTypes = [
  { id: TYPE_PERM, code: "PERMANENT", name: "Permanent", isActive: true, sortOrder: 1, rowVersion: "t-perm" },
  { id: TYPE_CONTRACT, code: "CONTRACTUAL", name: "Contractual", isActive: true, sortOrder: 2, rowVersion: "t-contract" },
]

const employmentStatuses = [
  {
    id: STATUS_ACTIVE, code: "ACTIVE", name: "Active", allowsAccess: true, isActive: true, sortOrder: 1,
    allowedTransitionIds: [STATUS_ONLEAVE, STATUS_RESIGNED], employeeCount: 1, rowVersion: "s-active",
  },
  {
    id: STATUS_ONLEAVE, code: "ON-LEAVE", name: "On Leave", allowsAccess: true, isActive: true, sortOrder: 2,
    allowedTransitionIds: [STATUS_ACTIVE, STATUS_RESIGNED], employeeCount: 1, rowVersion: "s-onleave",
  },
  {
    id: STATUS_RESIGNED, code: "RESIGNED", name: "Resigned", allowsAccess: false, isActive: true, sortOrder: 3,
    allowedTransitionIds: [], employeeCount: 1, rowVersion: "s-resigned",
  },
]

const workLocations = [
  { id: LOC_HQ, name: "Head Office", rowVersion: "loc-hq" },
  { id: LOC_BRANCH, name: "Branch Office", rowVersion: "loc-branch" },
]

const separationReasons = [
  { id: REASON_RESIGN, name: "Resignation", rowVersion: "reason-resign" },
]

function baseEmployee(
  overrides: Partial<Employee> & Pick<Employee, "id" | "employeeNumber" | "firstName" | "lastName">,
): Employee {
  return {
    middleName: null,
    nameSuffix: null,
    preferredName: null,
    dateOfBirth: null,
    sexCode: null,
    civilStatusCode: null,
    nationalityCode: null,
    workEmail: null,
    workPhone: null,
    workPhoneExtension: null,
    profilePhoto: null,
    biometricsId: null,
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    reportsToEmployeeId: null,
    workLocationId: null,
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    originalHireDate: "2020-01-01",
    currentEmploymentStartDate: "2020-01-01",
    regularizationDate: null,
    separationDate: null,
    separationReasonId: null,
    isArchived: false,
    rowVersion: "rv",
    createdAtUtc: "2026-01-01T00:00:00Z",
    updatedAtUtc: null,
    archivedAtUtc: null,
    createdByUserId: ACTOR_ID,
    updatedByUserId: null,
    archivedByUserId: null,
    ...overrides,
  }
}

function seedEmployees(): Employee[] {
  return [
    baseEmployee({
      id: ALEX_ID, employeeNumber: "EMP-001", firstName: "Alex", middleName: "M.",
      lastName: "Santos", nameSuffix: "Jr.", preferredName: "Al",
      dateOfBirth: "1990-05-15", sexCode: "M", civilStatusCode: "S", nationalityCode: "PHL",
      workEmail: "alex.santos@example.com", workPhone: "555-0100", workPhoneExtension: "12",
      profilePhoto: "https://photos.example.com/alex.png", workLocationId: LOC_HQ,
      originalHireDate: "2020-01-15", currentEmploymentStartDate: "2020-01-15",
      regularizationDate: "2020-07-15", rowVersion: "alex-rv",
    }),
    baseEmployee({
      id: BEA_ID, employeeNumber: "EMP-002", firstName: "Bea", lastName: "Cruz",
      positionId: POS_MANAGER, reportsToEmployeeId: ALEX_ID, workLocationId: LOC_HQ,
      employmentTypeId: TYPE_CONTRACT, employmentStatusId: STATUS_ONLEAVE,
      originalHireDate: "2021-02-01", currentEmploymentStartDate: "2021-02-01",
      rowVersion: "bea-rv",
    }),
    baseEmployee({
      id: CARLOS_ID, employeeNumber: "EMP-003", firstName: "Carlos", lastName: "Reyes",
      departmentId: DEPT_FIN, positionId: POS_ACCOUNTANT, workLocationId: LOC_BRANCH,
      employmentStatusId: STATUS_RESIGNED, separationDate: "2026-02-01",
      separationReasonId: REASON_RESIGN, originalHireDate: "2019-03-10",
      currentEmploymentStartDate: "2019-03-10", rowVersion: "carlos-rv",
    }),
    baseEmployee({
      id: DANA_ID, employeeNumber: "EMP-004", firstName: "Dana", lastName: "Lim",
      departmentId: DEPT_FIN, positionId: POS_ACCOUNTANT, employmentStatusId: STATUS_RESIGNED,
      isArchived: true, separationDate: "2026-02-20", separationReasonId: REASON_RESIGN,
      originalHireDate: "2018-06-01", currentEmploymentStartDate: "2018-06-01",
      rowVersion: "dana-rv", archivedAtUtc: "2026-03-01T00:00:00Z", archivedByUserId: ACTOR_ID,
    }),
  ]
}

function fromPayload(id: string, body: EmployeePayload, base: Partial<Employee> = {}): Employee {
  return baseEmployee({
    id,
    ...base,
    employeeNumber: body.employeeNumber.trim(),
    firstName: body.firstName.trim(),
    middleName: body.middleName,
    lastName: body.lastName.trim(),
    nameSuffix: body.nameSuffix,
    preferredName: body.preferredName,
    dateOfBirth: body.dateOfBirth,
    sexCode: body.sexCode,
    civilStatusCode: body.civilStatusCode,
    nationalityCode: body.nationalityCode,
    workEmail: body.workEmail,
    workPhone: body.workPhone,
    workPhoneExtension: body.workPhoneExtension,
    profilePhoto: body.profilePhoto,
    biometricsId: body.biometricsId,
    departmentId: body.departmentId,
    positionId: body.positionId,
    reportsToEmployeeId: body.reportsToEmployeeId,
    workLocationId: body.workLocationId,
    employmentTypeId: body.employmentTypeId,
    employmentStatusId: body.employmentStatusId,
    originalHireDate: body.originalHireDate,
    currentEmploymentStartDate: body.currentEmploymentStartDate,
    regularizationDate: body.regularizationDate,
    separationDate: body.separationDate,
    separationReasonId: body.separationReasonId,
  })
}

function seedProfiles(): Map<string, EmployeeProfile> {
  const createdAtUtc = "2026-01-01T00:00:00Z"
  const audit = { createdAtUtc, updatedAtUtc: null, createdByUserId: ACTOR_ID, updatedByUserId: null }
  return new Map([[ALEX_ID, {
    employeeId: ALEX_ID,
    isArchived: false,
    identifiersMasked: false,
    personalInformation: {
      birthDate: "1990-05-15", birthPlace: "Cebu City", sexCode: "M", civilStatusCode: "S",
      citizenship: "PHL", bloodType: "O+", ...audit, rowVersion: "personal-rv",
    },
    contactInformation: {
      personalEmail: "alex.private@example.com", mobileNumber: "+63 917 555 0101",
      telephoneNumber: "(032) 255-0100", ...audit, rowVersion: "contact-rv",
    },
    addresses: [{
      id: ADDRESS_ID, employeeId: ALEX_ID, addressType: "Residential", addressLine1: "12 Mabini Street",
      addressLine2: "Unit 4", barangay: "Lahug", city: "Cebu City", province: "Cebu", postalCode: "6000",
      country: "Philippines", ...audit, rowVersion: "address-rv",
    }],
    emergencyContacts: [{
      id: EMERGENCY_ID, employeeId: ALEX_ID, fullName: "Liza Santos", relationship: "Sister",
      contactNumber: "+63 918 555 0102", address: "Mandaue City", ...audit, rowVersion: "emergency-rv",
    }],
    familyMembers: [{
      id: FAMILY_ID, employeeId: ALEX_ID, fullName: "Maria Santos", relationship: "Child",
      dateOfBirth: "2015-03-04", sexCode: "F", occupation: "Student", employer: "Cebu Academy",
      contactNumber: null, isDependent: true, ...audit, rowVersion: "family-rv",
    }],
    governmentIdentifications: [{
      id: GOVERNMENT_ID, employeeId: ALEX_ID, idType: "GSIS", number: "12345678901", isMasked: false,
      issueDate: "2020-01-01", expiryDate: "2030-01-01", ...audit, rowVersion: "gov-rv",
    }],
    education: [{
      id: EDUCATION_ID, employeeId: ALEX_ID, educationLevel: "College", school: "University of San Carlos",
      degree: "BS Computer Science", startDate: "2010-06-01", endDate: "2014-03-31", honors: "Cum Laude",
      ...audit, rowVersion: "education-rv",
    }],
    workExperiences: [{
      id: WORK_ID, employeeId: ALEX_ID, employer: "Acme Corp", position: "Software Engineer",
      startDate: "2015-01-05", endDate: "2019-12-31", responsibilities: "Built internal systems",
      ...audit, rowVersion: "work-rv",
    }],
    eligibilities: [{
      id: ELIGIBILITY_ID, employeeId: ALEX_ID, eligibilityType: "Career Service Professional",
      rating: "85.50", examinationDate: "2016-08-14", licenseReference: "CSC-2016-001",
      ...audit, rowVersion: "eligibility-rv",
    }],
    licenses: [
      {
        id: LICENSE_ID, employeeId: ALEX_ID, licenseName: "Registered Nurse", licenseNumber: "RN-123456",
        issuingAuthority: "Professional Regulation Commission", issueDate: "2020-01-01",
        expirationDate: dayFromToday(365), isExpired: false, isExpiringSoon: false,
        ...audit, rowVersion: "license-rv",
      },
      {
        id: LICENSE_EXPIRING_ID, employeeId: ALEX_ID, licenseName: "Tax Practitioner",
        licenseNumber: "TP-654321", issuingAuthority: "Professional Regulation Commission",
        issueDate: "2020-01-01", expirationDate: dayFromToday(10), isExpired: false,
        isExpiringSoon: true, ...audit, rowVersion: "license-expiring-rv",
      },
      {
        id: LICENSE_EXPIRED_ID, employeeId: ALEX_ID, licenseName: "Driver's License",
        licenseNumber: "DL-998877", issuingAuthority: "Land Transportation Office",
        issueDate: "2020-01-01", expirationDate: dayFromToday(-5), isExpired: true,
        isExpiringSoon: false, ...audit, rowVersion: "license-expired-rv",
      },
    ],
    trainings: [{
      id: TRAINING_ID, employeeId: ALEX_ID, trainingTitle: "Leadership Seminar",
      provider: "Civil Service Commission", startDate: "2021-05-03", endDate: "2021-05-05",
      trainingHours: 24.5, ...audit, rowVersion: "training-rv",
    }],
    skills: [{
      id: SKILL_ID, employeeId: ALEX_ID, skillName: "C#", category: "Technical", proficiency: "Advanced",
      ...audit, rowVersion: "skill-rv",
    }],
    references: [{
      id: REFERENCE_ID, employeeId: ALEX_ID, referenceName: "Jane Doe", relationship: "Former Supervisor",
      contactDetails: "jane@example.com / +63 917 555 0100", ...audit, rowVersion: "reference-rv",
    }],
  }]])
}

function installBackend(config: {
  permissions?: string[]
  employees?: Employee[]
  archiveFailures?: number
} = {}) {
  const permissions = config.permissions ?? allManagePermissions
  const hasIdentifiers = permissions.includes("employees.identifiers.read")
  const state = {
    employees: (config.employees ?? seedEmployees()).map(employee => ({ ...employee })),
    profiles: seedProfiles(),
    archiveFailures: config.archiveFailures ?? 0,
    versionCounter: 0,
    documentTypes: [{
      id: DOCUMENT_TYPE_PDS, code: "PDS", name: "Personal Data Sheet",
      description: "Completed Personal Data Sheet (CS Form 212).", category: "PERSONAL", isRequired: true,
      requiredDepartmentId: null, requiredPositionId: null, requiredEmploymentTypeId: null,
      requiredEmploymentStatusId: null, dueWithinDays: null, gracePeriodDays: 0, allowsExemption: false,
      requiresExpiration: false, expirationReminderDays: 30, validityPeriodDays: null, maxFileSizeBytes: null,
      allowedExtensions: ".pdf,.jpg,.jpeg,.png,.docx", isActive: true,
      sortOrder: 1, documentCount: 1, createdAtUtc: "2026-12-26T01:00:00Z", updatedAtUtc: null,
      rowVersion: "type-rv",
    }] as EmployeeDocumentType[],
    documents: new Map<string, EmployeeDocument[]>([[ALEX_ID, [{
      id: DOCUMENT_PDS_ID, employeeId: ALEX_ID, documentTypeId: DOCUMENT_TYPE_PDS,
      documentTypeCode: "PDS", documentTypeName: "Personal Data Sheet", originalFileName: "pds-2026.pdf",
      contentType: "application/pdf", fileSize: 2048, uploadedByUserId: ACTOR_ID,
      uploadedAtUtc: "2026-12-26T01:00:00Z", expirationDate: dayFromToday(10), status: "Active",
      verificationStatus: "Verified", verificationHistory: [],
      isExpired: false, isExpiringSoon: true, versionCount: 2, currentVersionId: DOCUMENT_VERSION_V2_ID,
      versions: [{
        id: DOCUMENT_VERSION_V2_ID, versionNumber: 2, originalFileName: "pds-2026.pdf",
        contentType: "application/pdf", fileSize: 2048, uploadedByUserId: ACTOR_ID,
        uploadedAtUtc: "2026-12-26T01:00:00Z", createdAtUtc: "2026-12-26T01:00:00Z",
      }, {
        id: DOCUMENT_VERSION_V1_ID, versionNumber: 1, originalFileName: "pds-2025.pdf",
        contentType: "application/pdf", fileSize: 1024, uploadedByUserId: ACTOR_ID,
        uploadedAtUtc: "2026-01-05T01:00:00Z", createdAtUtc: "2026-01-05T01:00:00Z",
      }],
      createdAtUtc: "2026-12-26T01:00:00Z", updatedAtUtc: null, rowVersion: "doc-rv",
    }]]]),
  }
  const parseBody = <T,>(init?: RequestInit) => JSON.parse(String(init?.body ?? "{}")) as T
  let profileCounter = 0
  const nextVersion = (prefix: string) => `${prefix}-rv-${++state.versionCounter}`
  const profileFor = (employeeId: string): EmployeeProfile => {
    const existing = state.profiles.get(employeeId)
    if (existing) return existing
    const created: EmployeeProfile = {
      employeeId, isArchived: false, identifiersMasked: false, personalInformation: null,
      contactInformation: null, addresses: [], emergencyContacts: [], familyMembers: [],
      governmentIdentifications: [], education: [], workExperiences: [], eligibilities: [],
      licenses: [], trainings: [], skills: [], references: [],
    }
    state.profiles.set(employeeId, created)
    return created
  }
  const presentProfile = (employeeId: string): EmployeeProfile => {
    const profile = profileFor(employeeId)
    const employee = state.employees.find(item => item.id === employeeId)
    const today = dayFromToday(0)
    const soon = dayFromToday(30)
    return {
      ...profile,
      isArchived: employee?.isArchived ?? false,
      identifiersMasked: !hasIdentifiers,
      governmentIdentifications: profile.governmentIdentifications.map(item => ({
        ...item,
        isMasked: !hasIdentifiers,
        number: hasIdentifiers ? item.number : `****${item.number.slice(-4)}`,
      })),
      licenses: profile.licenses.map(item => ({
        ...item,
        isExpired: Boolean(item.expirationDate && item.expirationDate < today),
        isExpiringSoon: Boolean(item.expirationDate && item.expirationDate >= today && item.expirationDate <= soon),
      })),
    }
  }
  type ProfessionalField =
    | "education" | "workExperiences" | "eligibilities" | "licenses" | "trainings" | "skills" | "references"
  type ProfessionalRecord = {
    id: string
    employeeId: string
    rowVersion: string
    createdAtUtc: string
    updatedAtUtc: string | null
    createdByUserId: string
    updatedByUserId: string | null
  } & Record<string, unknown>
  const professionalResources: Record<string, { field: ProfessionalField; idPrefix: string }> = {
    education: { field: "education", idPrefix: "education" },
    "work-experiences": { field: "workExperiences", idPrefix: "work" },
    eligibilities: { field: "eligibilities", idPrefix: "eligibility" },
    licenses: { field: "licenses", idPrefix: "license" },
    trainings: { field: "trainings", idPrefix: "training" },
    skills: { field: "skills", idPrefix: "skill" },
    references: { field: "references", idPrefix: "reference" },
  }
  const professionalFieldsFor = (resource: string, body: Record<string, unknown>): Record<string, unknown> => {
    switch (resource) {
      case "education":
        return {
          educationLevel: body.educationLevel, school: body.school, degree: body.degree,
          startDate: body.startDate, endDate: body.endDate, honors: body.honors,
        }
      case "work-experiences":
        return {
          employer: body.employer, position: body.position, startDate: body.startDate,
          endDate: body.endDate, responsibilities: body.responsibilities,
        }
      case "eligibilities":
        return {
          eligibilityType: body.eligibilityType, rating: body.rating,
          examinationDate: body.examinationDate, licenseReference: body.licenseReference,
        }
      case "licenses":
        return {
          licenseName: body.licenseName, licenseNumber: body.licenseNumber,
          issuingAuthority: body.issuingAuthority, issueDate: body.issueDate,
          expirationDate: body.expirationDate,
        }
      case "trainings":
        return {
          trainingTitle: body.trainingTitle, provider: body.provider, startDate: body.startDate,
          endDate: body.endDate, trainingHours: body.trainingHours,
        }
      case "skills":
        return { skillName: body.skillName, category: body.category, proficiency: body.proficiency }
      default:
        return {
          referenceName: body.referenceName, relationship: body.relationship,
          contactDetails: body.contactDetails,
        }
    }
  }
  const professionalConflict = (
    resource: string,
    profile: EmployeeProfile,
    rowId: string | undefined,
    body: Record<string, unknown>,
  ): string | null => {
    if (resource === "licenses" &&
        profile.licenses.some(item => item.id !== rowId && item.licenseNumber === body.licenseNumber))
      return "A license with this number is already recorded for the employee."
    if (resource === "skills" &&
        profile.skills.some(item => item.id !== rowId && item.skillName === body.skillName))
      return "This skill is already recorded for the employee."
    return null
  }
  const professionalList = (profile: EmployeeProfile, field: ProfessionalField): ProfessionalRecord[] =>
    [...(profile[field] as unknown as ProfessionalRecord[])]
  const setProfessionalList = (profile: EmployeeProfile, field: ProfessionalField, records: ProfessionalRecord[]) => {
    ;(profile as unknown as Record<string, unknown>)[field] = records
  }
  const stale = () => Promise.resolve(Response.json(
    { message: "This record was changed by another user. Refresh and try again." }, { status: 409 }))
  const normalizeGovernmentNumber = (idType: string, number: string) => idType === "Other"
    ? number.trim().toUpperCase()
    : number.replace(/[\s-]/g, "")

  const describeEmployee = (employee: Employee): Employee => ({
    ...employee,
    departmentName: departments.find(item => item.id === employee.departmentId)?.name ?? null,
    positionName: positions.find(item => item.id === employee.positionId)?.title ?? null,
    employmentTypeName: employmentTypes.find(item => item.id === employee.employmentTypeId)?.name ?? null,
    employmentStatusName: employmentStatuses.find(item => item.id === employee.employmentStatusId)?.name ?? null,
    supervisorName: employee.reportsToEmployeeId
      ? state.employees.filter(item => item.id === employee.reportsToEmployeeId)
        .map(item => [item.firstName, item.middleName, item.lastName, item.nameSuffix]
          .map(part => part?.trim()).filter(Boolean).join(" "))[0] ?? null
      : null,
    workLocationName: workLocations.find(item => item.id === employee.workLocationId)?.name ?? null,
    separationReasonName: separationReasons.find(item => item.id === employee.separationReasonId)?.name ?? null,
  })

  const movements = new Map<string, object[]>()
  const api = vi.fn((input: string, init?: RequestInit): Promise<Response> => {
    const url = new URL(input)
    const path = url.pathname
    const method = (init?.method ?? "GET").toUpperCase()
    const json = (body: unknown, status = 200) =>
      Promise.resolve(Response.json(body, { status }))

    if (path === "/api/users/me" && method === "GET")
      return json({
        username: "ADMIN", roles: ["Administrator"],
        permissions: config.permissions ?? allManagePermissions,
      })
    if (path === "/api/navigation/tree" && method === "GET") return json([])

    if (path === "/api/organization/employees/directory" && method === "GET") {
      const archivedOnly = url.searchParams.get("archivedOnly") === "true"
      const includeArchived = url.searchParams.get("includeArchived") === "true"
      const page = Math.max(1, Number(url.searchParams.get("page") ?? "1") || 1)
      const pageSize = Math.max(1, Number(url.searchParams.get("pageSize") ?? "20") || 20)
      const search = url.searchParams.get("search")?.trim().toLowerCase() ?? ""
      let list = state.employees.filter(employee =>
        archivedOnly ? employee.isArchived : includeArchived || !employee.isArchived)
      const departmentId = url.searchParams.get("departmentId")
      if (departmentId) list = list.filter(employee => employee.departmentId === departmentId)
      const positionId = url.searchParams.get("positionId")
      if (positionId) list = list.filter(employee => employee.positionId === positionId)
      const employmentTypeId = url.searchParams.get("employmentTypeId")
      if (employmentTypeId) list = list.filter(employee => employee.employmentTypeId === employmentTypeId)
      const employmentStatusId = url.searchParams.get("employmentStatusId")
      if (employmentStatusId) list = list.filter(employee => employee.employmentStatusId === employmentStatusId)
      for (const term of search.split(/\s+/).filter(Boolean)) {
        list = list.filter(employee =>
          [employee.employeeNumber, employee.firstName, employee.middleName,
            employee.lastName, employee.nameSuffix, employee.preferredName, employee.biometricsId]
            .some(value => value?.toLowerCase().includes(term)))
      }
      list.sort((a, b) => a.employeeNumber.localeCompare(b.employeeNumber) || a.id.localeCompare(b.id))
      const total = list.length
      const items = list.slice((page - 1) * pageSize, page * pageSize).map(describeEmployee)
      return json({ items, total })
    }

    if (path === "/api/organization/employees" && method === "GET") {
      const includeArchived = url.searchParams.get("includeArchived") === "true"
      return json(state.employees
        .filter(employee => includeArchived || !employee.isArchived)
        .sort((a, b) => a.employeeNumber.localeCompare(b.employeeNumber) || a.id.localeCompare(b.id))
        .map(describeEmployee))
    }

    if (path === "/api/organization/employees" && method === "POST") {
      const body = parseBody<EmployeePayload>(init)
      if (state.employees.some(employee =>
        employee.employeeNumber.toUpperCase() === body.employeeNumber.trim().toUpperCase()))
        return json({ message: "An employee with this employee number already exists." }, 409)
      const created = fromPayload(`created-${crypto.randomUUID()}`, body, {
        rowVersion: "rv-created",
        createdAtUtc: "2026-12-26T00:00:00Z",
        createdByUserId: ACTOR_ID,
      })
      state.employees.push(created)
      return json(describeEmployee(created))
    }

    const movementMatch = path.match(/^\/api\/organization\/employees\/([^/]+)\/(assignments|employment-history)$/)
    if (movementMatch) {
      if (method === "GET") return json(movements.get(path) ?? [])
      const employee = state.employees.find(item => item.id === movementMatch[1])
      if (!employee) return json({ message: "Employee not found." }, 404)
      const body = parseBody<{
        rowVersion: string; reason: string; effectiveFrom: string; effectiveDate: string;
        employmentStatusId: string; employmentTypeId: string; departmentId: string; positionId: string;
        supervisorEmployeeId: string | null;
      }>(init)
      if (body.rowVersion !== employee.rowVersion)
        return json({ message: "The employee was changed by another user." }, 409)
      const common = { id: crypto.randomUUID(), employeeId: employee.id, reason: body.reason,
        changedByUserId: ACTOR_ID, createdAtUtc: "2026-12-26T01:00:00Z", rowVersion: "history-rv" }
      if (movementMatch[2] === "assignments") {
        movements.set(path, [{ ...common, departmentId: body.departmentId, positionId: body.positionId,
          supervisorEmployeeId: body.supervisorEmployeeId, employmentTypeId: body.employmentTypeId,
          effectiveFrom: body.effectiveFrom, effectiveTo: null, isCurrent: true }])
        Object.assign(employee, { departmentId: body.departmentId, positionId: body.positionId,
          employmentTypeId: body.employmentTypeId, reportsToEmployeeId: body.supervisorEmployeeId })
      } else {
        movements.set(path, [{ ...common, previousStatusId: employee.employmentStatusId,
          newStatusId: body.employmentStatusId, newStatusName: "On Leave", effectiveDate: body.effectiveDate }])
        employee.employmentStatusId = body.employmentStatusId
      }
      employee.rowVersion += "-moved"
      return json(describeEmployee(employee))
    }

    const archiveMatch = path.match(/^\/api\/organization\/employees\/([^/]+)\/archive$/)
    if (archiveMatch && method === "POST") {
      const target = state.employees.find(employee => employee.id === archiveMatch[1])
      if (!target) return json({ message: "Employee not found." }, 404)
      if (state.archiveFailures > 0) {
        state.archiveFailures -= 1
        return json({ message: "The employee was changed by another user. Refresh and try again." }, 409)
      }
      const body = parseBody<{ rowVersion: string }>(init)
      if (body.rowVersion !== target.rowVersion)
        return json({ message: "This record was changed by another user. Refresh and try again." }, 409)
      const archived: Employee = {
        ...target,
        isArchived: true,
        archivedAtUtc: "2026-12-26T02:00:00Z",
        archivedByUserId: ACTOR_ID,
        rowVersion: `${target.rowVersion}-archived`,
      }
      state.employees = state.employees.map(employee => employee.id === target.id ? archived : employee)
      return json(describeEmployee(archived))
    }

    const profileMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/(profile|personal-information|contact-information|addresses|emergency-contacts|family-members|government-identifications|education|work-experiences|eligibilities|licenses|trainings|skills|references)(?:\/([^/]+))?$/,
    )
    if (profileMatch) {
      const employeeId = profileMatch[1]
      const resource = profileMatch[2]
      const rowId = profileMatch[3]
      const employee = state.employees.find(item => item.id === employeeId)
      if (!employee) return json({ message: "Employee not found." }, 404)
      if (resource === "profile") {
        if (method === "GET") return json(presentProfile(employeeId))
        return json({ message: "Not found." }, 404)
      }
      if (!employee.isArchived) {
        const profile = profileFor(employeeId)
        const now = "2026-12-26T03:00:00Z"
        if (employee.isArchived) return json({ message: "Archived employee records are read-only." }, 400)
        const requireVersion = (current: string | undefined, supplied: string | undefined) => {
          if (!supplied || (current !== undefined && supplied !== current)) return false
          return true
        }
        const professionalConfig = professionalResources[resource]
        if (professionalConfig) {
          const records = professionalList(profile, professionalConfig.field)
          if (method === "POST") {
            const body = parseBody<Record<string, unknown>>(init)
            const conflict = professionalConflict(resource, profile, undefined, body)
            if (conflict) return json({ message: conflict }, 409)
            records.push({
              id: `${professionalConfig.idPrefix}-${++profileCounter}`, employeeId,
              ...professionalFieldsFor(resource, body), createdAtUtc: now, updatedAtUtc: null,
              createdByUserId: ACTOR_ID, updatedByUserId: null, rowVersion: nextVersion(professionalConfig.idPrefix),
            })
            setProfessionalList(profile, professionalConfig.field, records)
            return json(presentProfile(employeeId))
          }
          const existing = records.find(item => item.id === rowId)
          if (!existing) return json({ message: "Record not found." }, 404)
          if (method === "PUT") {
            const body = parseBody<Record<string, unknown>>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion as string | undefined)) return stale()
            const conflict = professionalConflict(resource, profile, rowId, body)
            if (conflict) return json({ message: conflict }, 409)
            setProfessionalList(profile, professionalConfig.field, records.map(item => item.id === rowId ? {
              ...item, ...professionalFieldsFor(resource, body), updatedAtUtc: now, updatedByUserId: ACTOR_ID,
              rowVersion: nextVersion(professionalConfig.idPrefix),
            } : item))
            return json(presentProfile(employeeId))
          }
          if (method === "DELETE") {
            const body = parseBody<{ rowVersion: string }>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            setProfessionalList(profile, professionalConfig.field, records.filter(item => item.id !== rowId))
            return json(presentProfile(employeeId))
          }
          return json({ message: "Not found." }, 404)
        }
        if (resource === "personal-information" && method === "PUT") {
          const body = parseBody<PersonalInformationPayload>(init)
          if (profile.personalInformation && !requireVersion(profile.personalInformation.rowVersion, body.rowVersion))
            return stale()
          if (!profile.personalInformation && body.rowVersion) return stale()
          const existing = profile.personalInformation
          profile.personalInformation = {
            birthDate: body.birthDate, birthPlace: body.birthPlace, sexCode: body.sexCode,
            civilStatusCode: body.civilStatusCode, citizenship: body.citizenship, bloodType: body.bloodType,
            createdAtUtc: existing?.createdAtUtc ?? now, updatedAtUtc: existing ? now : null,
            createdByUserId: ACTOR_ID, updatedByUserId: existing ? ACTOR_ID : null,
            rowVersion: nextVersion("personal"),
          }
          // The backend mirrors canonical personal information back onto the employee master.
          employee.dateOfBirth = body.birthDate
          employee.sexCode = body.sexCode
          employee.civilStatusCode = body.civilStatusCode
          employee.nationalityCode = body.citizenship
          employee.rowVersion += "-profile"
          return json(presentProfile(employeeId))
        }
        if (resource === "contact-information" && method === "PUT") {
          const body = parseBody<ContactInformationPayload>(init)
          if (profile.contactInformation && !requireVersion(profile.contactInformation.rowVersion, body.rowVersion))
            return stale()
          if (!profile.contactInformation && body.rowVersion) return stale()
          const existing = profile.contactInformation
          profile.contactInformation = {
            personalEmail: body.personalEmail, mobileNumber: body.mobileNumber,
            telephoneNumber: body.telephoneNumber,
            createdAtUtc: existing?.createdAtUtc ?? now, updatedAtUtc: existing ? now : null,
            createdByUserId: ACTOR_ID, updatedByUserId: existing ? ACTOR_ID : null,
            rowVersion: nextVersion("contact"),
          }
          return json(presentProfile(employeeId))
        }
        if (resource === "addresses") {
          if (method === "POST") {
            const body = parseBody<AddressPayload>(init)
            if (profile.addresses.some(item => item.addressType === body.addressType))
              return json({ message: "An address of this type already exists." }, 409)
            profile.addresses = [...profile.addresses, {
              id: `address-${++profileCounter}`, employeeId, addressType: body.addressType,
              addressLine1: body.addressLine1, addressLine2: body.addressLine2, barangay: body.barangay,
              city: body.city, province: body.province, postalCode: body.postalCode,
              country: body.country ?? "Philippines", createdAtUtc: now, updatedAtUtc: null,
              createdByUserId: ACTOR_ID, updatedByUserId: null, rowVersion: nextVersion("address"),
            }]
            return json(presentProfile(employeeId))
          }
          const existing = profile.addresses.find(item => item.id === rowId)
          if (!existing) return json({ message: "Address not found." }, 404)
          if (method === "PUT") {
            const body = parseBody<AddressPayload>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            if (profile.addresses.some(item => item.id !== rowId && item.addressType === body.addressType))
              return json({ message: "An address of this type already exists." }, 409)
            profile.addresses = profile.addresses.map(item => item.id === rowId ? {
              ...item, ...body, country: body.country ?? "Philippines",
              rowVersion: nextVersion("address"), updatedAtUtc: now, updatedByUserId: ACTOR_ID,
            } : item)
            return json(presentProfile(employeeId))
          }
          if (method === "DELETE") {
            const body = parseBody<{ rowVersion: string }>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            profile.addresses = profile.addresses.filter(item => item.id !== rowId)
            return json(presentProfile(employeeId))
          }
        }
        if (resource === "emergency-contacts") {
          if (method === "POST") {
            const body = parseBody<EmergencyContactPayload>(init)
            profile.emergencyContacts = [...profile.emergencyContacts, {
              id: `emergency-${++profileCounter}`, employeeId, fullName: body.fullName,
              relationship: body.relationship, contactNumber: body.contactNumber, address: body.address,
              createdAtUtc: now, updatedAtUtc: null, createdByUserId: ACTOR_ID, updatedByUserId: null,
              rowVersion: nextVersion("emergency"),
            }]
            return json(presentProfile(employeeId))
          }
          const existing = profile.emergencyContacts.find(item => item.id === rowId)
          if (!existing) return json({ message: "Emergency contact not found." }, 404)
          if (method === "PUT") {
            const body = parseBody<EmergencyContactPayload>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            profile.emergencyContacts = profile.emergencyContacts.map(item => item.id === rowId ? {
              ...item, ...body, rowVersion: nextVersion("emergency"), updatedAtUtc: now, updatedByUserId: ACTOR_ID,
            } : item)
            return json(presentProfile(employeeId))
          }
          if (method === "DELETE") {
            const body = parseBody<{ rowVersion: string }>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            profile.emergencyContacts = profile.emergencyContacts.filter(item => item.id !== rowId)
            return json(presentProfile(employeeId))
          }
        }
        if (resource === "family-members") {
          if (method === "POST") {
            const body = parseBody<FamilyMemberPayload>(init)
            if (body.relationship === "Spouse" && profile.familyMembers.some(item => item.relationship === "Spouse"))
              return json({ message: "Only one spouse can be recorded for an employee." }, 409)
            profile.familyMembers = [...profile.familyMembers, {
              id: `family-${++profileCounter}`, employeeId, fullName: body.fullName,
              relationship: body.relationship, dateOfBirth: body.dateOfBirth, sexCode: body.sexCode,
              occupation: body.occupation, employer: body.employer, contactNumber: body.contactNumber,
              isDependent: body.isDependent, createdAtUtc: now, updatedAtUtc: null,
              createdByUserId: ACTOR_ID, updatedByUserId: null, rowVersion: nextVersion("family"),
            }]
            return json(presentProfile(employeeId))
          }
          const existing = profile.familyMembers.find(item => item.id === rowId)
          if (!existing) return json({ message: "Family member not found." }, 404)
          if (method === "PUT") {
            const body = parseBody<FamilyMemberPayload>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            if (body.relationship === "Spouse" && profile.familyMembers.some(item =>
              item.id !== rowId && item.relationship === "Spouse"))
              return json({ message: "Only one spouse can be recorded for an employee." }, 409)
            profile.familyMembers = profile.familyMembers.map(item => item.id === rowId ? {
              ...item, ...body, rowVersion: nextVersion("family"), updatedAtUtc: now, updatedByUserId: ACTOR_ID,
            } : item)
            return json(presentProfile(employeeId))
          }
          if (method === "DELETE") {
            const body = parseBody<{ rowVersion: string }>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            profile.familyMembers = profile.familyMembers.filter(item => item.id !== rowId)
            return json(presentProfile(employeeId))
          }
        }
        if (resource === "government-identifications") {
          if (method === "POST") {
            const body = parseBody<GovernmentIdentificationPayload>(init)
            const number = normalizeGovernmentNumber(body.idType, body.number)
            if (body.idType !== "Other" && profile.governmentIdentifications.some(item => item.idType === body.idType))
              return json({ message: "An identification of this type already exists." }, 409)
            if (profile.governmentIdentifications.some(item => item.idType === body.idType && item.number === number))
              return json({ message: "An identification with this number already exists." }, 409)
            profile.governmentIdentifications = [...profile.governmentIdentifications, {
              id: `government-${++profileCounter}`, employeeId, idType: body.idType, number,
              isMasked: false, issueDate: body.issueDate, expiryDate: body.expiryDate,
              createdAtUtc: now, updatedAtUtc: null, createdByUserId: ACTOR_ID, updatedByUserId: null,
              rowVersion: nextVersion("government"),
            }]
            return json(presentProfile(employeeId))
          }
          const existing = profile.governmentIdentifications.find(item => item.id === rowId)
          if (!existing) return json({ message: "Government identification not found." }, 404)
          if (method === "PUT") {
            const body = parseBody<GovernmentIdentificationPayload>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            const number = normalizeGovernmentNumber(body.idType, body.number)
            if (body.idType !== "Other" && profile.governmentIdentifications.some(item =>
              item.id !== rowId && item.idType === body.idType))
              return json({ message: "An identification of this type already exists." }, 409)
            if (profile.governmentIdentifications.some(item =>
              item.id !== rowId && item.idType === body.idType && item.number === number))
              return json({ message: "An identification with this number already exists." }, 409)
            profile.governmentIdentifications = profile.governmentIdentifications.map(item => item.id === rowId ? {
              ...item, idType: body.idType, number, issueDate: body.issueDate, expiryDate: body.expiryDate,
              isMasked: false, rowVersion: nextVersion("government"), updatedAtUtc: now, updatedByUserId: ACTOR_ID,
            } : item)
            return json(presentProfile(employeeId))
          }
          if (method === "DELETE") {
            const body = parseBody<{ rowVersion: string }>(init)
            if (!requireVersion(existing.rowVersion, body.rowVersion)) return stale()
            profile.governmentIdentifications = profile.governmentIdentifications.filter(item => item.id !== rowId)
            return json(presentProfile(employeeId))
          }
        }
        return json({ message: "Not found." }, 404)
      }
      return json({ message: "Archived employee records are read-only." }, 400)
    }

    if (path === "/api/organization/document-types" && method === "GET") return json(state.documentTypes)
    if (path === "/api/organization/document-types" && method === "POST") {
      const body = parseBody<{
        code: string; name: string; description?: string | null; category: string; isRequired?: boolean;
        allowsEmployeeSelfService?: boolean;
        requiresExpiration: boolean; expirationReminderDays: number; validityPeriodDays: number | null;
        maxFileSizeBytes: number | null;
        requiredDepartmentId: string | null; requiredPositionId: string | null;
        requiredEmploymentTypeId: string | null; requiredEmploymentStatusId: string | null;
        dueWithinDays: number | null; gracePeriodDays: number; allowsExemption: boolean;
        allowedExtensions: string; isActive?: boolean; sortOrder?: number
      }>(init)
      const code = body.code.trim().toUpperCase()
      const name = body.name.trim()
      if (state.documentTypes.some(type => type.code.toUpperCase() === code ||
        type.name.toLowerCase() === name.toLowerCase()))
        return json({ message: "A document type with this code or name already exists." }, 409)
      const created: EmployeeDocumentType = {
        id: crypto.randomUUID(), code, name, description: body.description?.trim() || null,
        category: body.category,
        isRequired: body.isRequired ?? false,
        allowsEmployeeSelfService: body.allowsEmployeeSelfService ?? false,
        requiredDepartmentId: body.requiredDepartmentId, requiredPositionId: body.requiredPositionId,
        requiredEmploymentTypeId: body.requiredEmploymentTypeId, requiredEmploymentStatusId: body.requiredEmploymentStatusId,
        dueWithinDays: body.dueWithinDays, gracePeriodDays: body.gracePeriodDays,
        allowsExemption: body.allowsExemption, isActive: body.isActive ?? true,
        requiresExpiration: body.requiresExpiration, expirationReminderDays: body.expirationReminderDays,
        validityPeriodDays: body.validityPeriodDays,
        maxFileSizeBytes: body.maxFileSizeBytes, allowedExtensions: body.allowedExtensions,
        sortOrder: body.sortOrder ?? 0, documentCount: 0,
        createdAtUtc: "2026-12-26T01:00:00Z", updatedAtUtc: null, rowVersion: nextVersion("type"),
      }
      state.documentTypes.push(created)
      return json(created)
    }
    const typeStatusMatch = path.match(/^\/api\/organization\/document-types\/([^/]+)\/status$/)
    if (typeStatusMatch && method === "PUT") {
      const type = state.documentTypes.find(item => item.id === typeStatusMatch[1])
      if (!type) return json({ message: "Not found." }, 404)
      const body = parseBody<{ isActive: boolean; rowVersion: string }>(init)
      if (body.rowVersion !== type.rowVersion)
        return json({ message: "Record changed. Reload and try again." }, 409)
      type.isActive = body.isActive
      type.rowVersion = nextVersion("type")
      type.updatedAtUtc = "2026-12-26T02:00:00Z"
      return json(type)
    }
    const typeMatch = path.match(/^\/api\/organization\/document-types\/([^/]+)$/)
    if (typeMatch) {
      const index = state.documentTypes.findIndex(item => item.id === typeMatch[1])
      if (index < 0) return json({ message: "Not found." }, 404)
      const type = state.documentTypes[index]
      if (method === "PUT") {
        const body = parseBody<{
          code: string; name: string; description?: string | null; category: string; isRequired?: boolean;
          requiresExpiration: boolean; expirationReminderDays: number; validityPeriodDays: number | null;
          maxFileSizeBytes: number | null;
          allowedExtensions: string; isActive?: boolean; sortOrder?: number; rowVersion: string
        }>(init)
        if (body.rowVersion !== type.rowVersion)
          return json({ message: "Record changed. Reload and try again." }, 409)
        type.code = body.code.trim().toUpperCase()
        type.name = body.name.trim()
        type.description = body.description?.trim() || null
        type.category = body.category
        type.isRequired = body.isRequired ?? type.isRequired
        type.requiresExpiration = body.requiresExpiration
        type.expirationReminderDays = body.expirationReminderDays
        type.validityPeriodDays = body.validityPeriodDays
        type.maxFileSizeBytes = body.maxFileSizeBytes
        type.allowedExtensions = body.allowedExtensions
        type.isActive = body.isActive ?? type.isActive
        type.sortOrder = body.sortOrder ?? type.sortOrder
        type.rowVersion = nextVersion("type")
        return json(type)
      }
      if (method === "DELETE") {
        if (type.documentCount > 0)
          return json({ message: "Document types referenced by employee documents cannot be deleted." }, 409)
        state.documentTypes.splice(index, 1)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      return json(type)
    }
    const documentContentMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/documents\/([^/]+)\/versions\/([^/]+)\/content$/,
    )
    if (documentContentMatch && method === "GET") {
      return Promise.resolve(new Response("%PDF-1.4", {
        status: 200, headers: { "Content-Type": "application/pdf" },
      }))
    }
    const documentReplaceMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/documents\/([^/]+)\/replace$/,
    )
    if (documentReplaceMatch && method === "POST")
      return json({ message: "Replacement uploads are not supported by this mock." }, 400)
    const documentReviewMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/documents\/([^/]+)\/verification$/,
    )
    if (documentReviewMatch && method === "POST") {
      const list = state.documents.get(documentReviewMatch[1]) ?? []
      const doc = list.find(item => item.id === documentReviewMatch[2])
      if (!doc) return json({ message: "Not found." }, 404)
      const body = parseBody<{ decision: "Verified" | "Rejected" | "NeedsCorrection";
        reason: string | null; rowVersion: string }>(init)
      if (body.rowVersion !== doc.rowVersion)
        return json({ message: "Record changed. Reload and try again." }, 409)
      doc.verificationStatus = body.decision
      doc.verificationHistory.push({
        status: body.decision,
        action: body.decision === "NeedsCorrection" ? "CorrectionRequested" : body.decision,
        reason: body.reason,
        actorUserId: "90000000-0000-0000-0000-000000000006",
        occurredAtUtc: "2026-12-26T02:01:00Z",
      })
      doc.rowVersion = nextVersion("document-review")
      return json(doc)
    }
    const documentStatusMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/documents\/([^/]+)\/status$/,
    )
    if (documentStatusMatch && method === "PUT") {
      const list = state.documents.get(documentStatusMatch[1]) ?? []
      const doc = list.find(item => item.id === documentStatusMatch[2])
      if (!doc) return json({ message: "Not found." }, 404)
      const body = parseBody<{ status: string; rowVersion: string }>(init)
      if (body.rowVersion !== doc.rowVersion)
        return json({ message: "Record changed. Reload and try again." }, 409)
      doc.status = body.status
      doc.rowVersion = nextVersion("document")
      return json(doc)
    }
    const documentItemMatch = path.match(
      /^\/api\/organization\/employees\/([^/]+)\/documents\/([^/]+)$/,
    )
    if (documentItemMatch) {
      const list = state.documents.get(documentItemMatch[1]) ?? []
      const index = list.findIndex(item => item.id === documentItemMatch[2])
      if (index < 0) return json({ message: "Not found." }, 404)
      const doc = list[index]
      if (method === "PUT") {
        const body = parseBody<{
          documentTypeId: string
          issueDate?: string | null
          issuingAuthority?: string | null
          expirationDate?: string | null
          remarks?: string | null
          rowVersion: string
        }>(init)
        if (body.rowVersion !== doc.rowVersion)
          return json({ message: "Record changed. Reload and try again." }, 409)
        const type = state.documentTypes.find(item => item.id === body.documentTypeId)
        doc.documentTypeId = body.documentTypeId
        doc.documentTypeCode = type?.code ?? doc.documentTypeCode
        doc.documentTypeName = type?.name ?? doc.documentTypeName
        doc.issueDate = body.issueDate ?? null
        doc.issuingAuthority = body.issuingAuthority ?? null
        doc.expirationDate = body.expirationDate ?? null
        doc.remarks = body.remarks ?? null
        doc.rowVersion = nextVersion("document")
        return json(doc)
      }
      if (method === "DELETE") {
        const body = parseBody<{ rowVersion: string }>(init)
        if (body.rowVersion !== doc.rowVersion)
          return json({ message: "Record changed. Reload and try again." }, 409)
        list.splice(index, 1)
        return Promise.resolve(new Response(null, { status: 204 }))
      }
      return json(doc)
    }
    const documentsMatch = path.match(/^\/api\/organization\/employees\/([^/]+)\/documents$/)
    if (documentsMatch) {
      const list = state.documents.get(documentsMatch[1]) ?? []
      if (method === "GET") return json(list)
      return json({ message: "Uploads use XMLHttpRequest." }, 400)
    }

    const employeeMatch = path.match(/^\/api\/organization\/employees\/([^/]+)$/)
    if (employeeMatch) {
      const target = state.employees.find(employee => employee.id === employeeMatch[1])
      if (method === "GET")
        return target ? json(describeEmployee(target)) : json({ message: "Employee not found." }, 404)
      if (method === "PUT") {
        if (!target) return json({ message: "Employee not found." }, 404)
        if (target.isArchived)
          return json({ message: "Archived employee records are read-only." }, 400)
        const body = parseBody<EmployeePayload>(init)
        if (state.employees.some(employee => employee.id !== target.id &&
          employee.employeeNumber.toUpperCase() === body.employeeNumber.trim().toUpperCase()))
          return json({ message: "An employee with this employee number already exists." }, 409)
        if (body.rowVersion !== target.rowVersion)
          return json({ message: "This record was changed by another user. Refresh and try again." }, 409)
        const updated = fromPayload(target.id, body, {
          ...target,
          rowVersion: `${target.rowVersion}-next`,
          updatedAtUtc: "2026-12-26T01:00:00Z",
          updatedByUserId: ACTOR_ID,
        })
        state.employees = state.employees.map(employee => employee.id === target.id ? updated : employee)
        return json(describeEmployee(updated))
      }
    }

    if (path === "/api/organization/departments" && method === "GET") return json(departments)
    if (path === "/api/organization/positions" && method === "GET") return json(positions)
    if (path === "/api/organization/employment-types" && method === "GET") return json(employmentTypes)
    if (path === "/api/organization/employment-statuses" && method === "GET") return json(employmentStatuses)
    if (path === "/api/organization/work-locations" && method === "GET") return json(workLocations)
    if (path === "/api/organization/separation-reasons" && method === "GET") return json(separationReasons)

    return json({ message: "Not found." }, 404)
  })
  vi.stubGlobal("fetch", withCompanyFetch(api))
  return { api, state }
}

type Call = unknown[]

function callsTo(api: { mock: { calls: Call[] } }, path: string, method?: string): Call[] {
  return api.mock.calls.filter(call => {
    const url = new URL(String(call[0]))
    const init = call[1] as RequestInit | undefined
    return url.pathname === path && (!method || (init?.method ?? "GET").toUpperCase() === method)
  })
}

function directorySearch(call: Call): URLSearchParams {
  return new URL(String(call[0])).searchParams
}

function bodyOf<T>(call: Call): T {
  const init = call[1] as RequestInit | undefined
  return JSON.parse(String(init?.body ?? "{}")) as T
}

function start() {
  render(<AppProviders>
    <MemoryRouter initialEntries={["/organization/employees"]}><AppRouter/></MemoryRouter>
  </AppProviders>)
}

function employeeRow(name: string) {
  const row = screen.getByRole("link", { name }).closest("li")
  if (!row) throw new Error(`Row not found for ${name}`)
  return row
}

async function employeeAction(label: string, action: string) {
  const visibleAction = screen.queryByRole("menuitem", { name: action })
  if (visibleAction) return visibleAction
  const openMenu = screen.queryByRole("menu")
  if (openMenu) {
    fireEvent.keyDown(openMenu, { key: "Escape" })
    await waitFor(() => expect(screen.queryByRole("menu")).toBeNull())
  }
  fireEvent.click(screen.getByRole("button", { name: `More actions for ${label}` }))
  return screen.findByRole("menuitem", { name: action })
}

async function waitForFormReferenceOptions(dialog: HTMLElement) {
  await within(dialog).findByRole("option", { name: /Human Resources/ })
  await within(dialog).findByRole("option", { name: /HR Officer/ })
  await within(dialog).findByRole("option", { name: `${BEA_NAME} (EMP-002)` })
  await within(dialog).findByRole("option", { name: "Branch Office" })
  await within(dialog).findByRole("option", { name: /Permanent/ })
  await within(dialog).findByRole("option", { name: /Active/ })
  await within(dialog).findByRole("option", { name: "Resignation" })
}

function formField(dialog: HTMLElement, label: string): HTMLElement {
  const escaped = label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
  return within(dialog).getByLabelText(new RegExp(`^${escaped}\\s*\\*?$`))
}

function fill(dialog: HTMLElement, label: string, value: string) {
  fireEvent.change(formField(dialog, label), { target: { value } })
}

afterEach(() => {
  vi.unstubAllGlobals()
  localStorage.removeItem("hris.signedOut")
  store.dispatch(signedOut(""))
})

it("lists, searches, filters, and shows employee master details from the server directory", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  store.dispatch(signedIn(session()))
  start()

  expect(await screen.findByRole("heading", { name: "Employees", level: 1 })).toBeTruthy()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(screen.getByText("3 employees")).toBeTruthy()
  const alexRow = within(employeeRow(ALEX_NAME))
  expect(alexRow.getByText("EMP-001")).toBeTruthy()
  expect(alexRow.getByText("HR Officer")).toBeTruthy()
  expect(alexRow.getByText("Human Resources")).toBeTruthy()
  expect(alexRow.getByText("Permanent")).toBeTruthy()
  expect(alexRow.getByText("Active")).toBeTruthy()
  expect(screen.getByText(CARLOS_NAME)).toBeTruthy()
  expect(screen.queryByText(DANA_NAME)).toBeNull()
  const initialCalls = callsTo(api, "/api/organization/employees/directory", "GET")
  expect(initialCalls).toHaveLength(1)
  expect(directorySearch(initialCalls[0]).get("page")).toBe("1")
  expect(directorySearch(initialCalls[0]).get("pageSize")).toBe("20")
  expect(directorySearch(initialCalls[0]).has("includeArchived")).toBe(false)

  const searchBox = screen.getByRole("searchbox", { name: "Search employees" })
  fireEvent.change(searchBox, { target: { value: "bea" } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("search")).toBe("bea")
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(BEA_NAME)).toBeTruthy()
  expect(screen.getByText("1 employee")).toBeTruthy()
  fireEvent.change(searchBox, { target: { value: "" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(await screen.findByText("3 employees")).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by department"), { target: { value: DEPT_FIN } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("departmentId")).toBe(DEPT_FIN)
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(CARLOS_NAME)).toBeTruthy()
  expect(screen.getByText("1 employee")).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by department"), { target: { value: "" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "More filters" }))
  fireEvent.change(screen.getByLabelText("Filter by position"), { target: { value: POS_MANAGER } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("positionId")).toBe(POS_MANAGER)
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(BEA_NAME)).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by position"), { target: { value: "" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by employment type"), { target: { value: TYPE_CONTRACT } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("employmentTypeId")).toBe(TYPE_CONTRACT)
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(BEA_NAME)).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by employment type"), { target: { value: "" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by employment status"), { target: { value: STATUS_RESIGNED } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("employmentStatusId")).toBe(STATUS_RESIGNED)
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(CARLOS_NAME)).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by employment status"), { target: { value: "" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by archive status"), { target: { value: "archived" } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("archivedOnly")).toBe("true")
    expect(directorySearch(calls.at(-1)!).has("includeArchived")).toBe(false)
  })
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  expect(await screen.findByText(DANA_NAME)).toBeTruthy()
  expect(screen.getByText("Archived")).toBeTruthy()
  expect(screen.getByText("1 employee")).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by archive status"), { target: { value: "all" } })
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    expect(directorySearch(calls.at(-1)!).get("includeArchived")).toBe("true")
    expect(directorySearch(calls.at(-1)!).has("archivedOnly")).toBe(false)
  })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(screen.getByText(DANA_NAME)).toBeTruthy()
  expect(screen.getByText("4 employees")).toBeTruthy()

  fireEvent.change(screen.getByLabelText("Filter by archive status"), { target: { value: "active" } })
  await waitFor(() => expect(screen.queryByText(DANA_NAME)).toBeNull())
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: `View details for ${ALEX_NAME}` }))
  const dialog = within(await screen.findByRole("dialog", { name: ALEX_NAME }))
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}`, "GET")).toHaveLength(1)
  expect(dialog.getByText("Employee number EMP-001")).toBeTruthy()
  expect(dialog.getByText("Active record")).toBeTruthy()
  expect(dialog.getByRole("img", { name: `${ALEX_NAME} profile photo` }).getAttribute("src"))
    .toBe("https://photos.example.com/alex.png")
  expect(dialog.getByText("Identity and contact")).toBeTruthy()
  expect(dialog.getByText("alex.santos@example.com")).toBeTruthy()
  expect(dialog.getByText("555-0100 ext. 12")).toBeTruthy()
  expect(dialog.getByText("Human Resources")).toBeTruthy()
  expect(dialog.getByText("HR Officer")).toBeTruthy()
  expect(dialog.getByText("None")).toBeTruthy()
  expect(dialog.getByText("Head Office")).toBeTruthy()
  expect(dialog.getByText("2020-07-15")).toBeTruthy()
  expect(dialog.getByText("1990-05-15")).toBeTruthy()
  expect(dialog.getByText("PHL")).toBeTruthy()
  expect(dialog.getAllByText("2020-01-15")).toHaveLength(2)
  expect(dialog.getByText("Created by user ID")).toBeTruthy()
  expect(dialog.getByText(ACTOR_ID)).toBeTruthy()
  expect(dialog.getByRole("button", { name: "Edit employee" })).toBeTruthy()
  expect(dialog.getByRole("button", { name: "Archive employee" })).toBeTruthy()
  fireEvent.click(dialog.getByRole("button", { name: "Close" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
})

it("pages through the employee directory with server-side query parameters", async () => {
  store.dispatch(signedIn(session()))
  const employees = Array.from({ length: 26 }, (_, index) => {
    const suffix = String(index + 1).padStart(3, "0")
    return baseEmployee({
      id: `00000000-0000-0000-0000-${String(index + 1).padStart(12, "0")}`,
      employeeNumber: `EMP-${suffix}`,
      firstName: "Employee",
      lastName: suffix,
      rowVersion: `rv-${suffix}`,
    })
  })
  const { api } = installBackend({ permissions: ["employees.read"], employees })
  start()

  expect(await screen.findByText("Employee 001")).toBeTruthy()
  expect(screen.getByText("Employee 020")).toBeTruthy()
  expect(screen.queryByText("Employee 021")).toBeNull()
  expect(screen.getByText("Page 1 · 26 total")).toBeTruthy()
  expect(screen.getByText("26 employees")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Next" }))
  expect(await screen.findByText("Employee 021")).toBeTruthy()
  expect(screen.getByText("Employee 026")).toBeTruthy()
  expect(screen.queryByText("Employee 001")).toBeNull()
  expect(screen.getByText("Page 2 · 26 total")).toBeTruthy()
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    const params = directorySearch(calls.at(-1)!)
    expect(params.get("page")).toBe("2")
    expect(params.get("pageSize")).toBe("20")
  })

  fireEvent.change(screen.getByLabelText("Rows per page"), { target: { value: "50" } })
  expect(await screen.findByText("Employee 001")).toBeTruthy()
  expect(screen.getByText("Employee 026")).toBeTruthy()
  expect(screen.getByText("Page 1 · 26 total")).toBeTruthy()
  await waitFor(() => {
    const calls = callsTo(api, "/api/organization/employees/directory", "GET")
    const params = directorySearch(calls.at(-1)!)
    expect(params.get("page")).toBe("1")
    expect(params.get("pageSize")).toBe("50")
  })
})

it("validates and creates employees, then edits while preserving legacy personal fields", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  store.dispatch(signedIn(session()))
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "New employee" }))
  const createDialogEl = await screen.findByRole("dialog", { name: "New employee" })
  const createDialog = within(createDialogEl)
  fireEvent.click(createDialog.getByRole("button", { name: "Create employee" }))
  const errors = (await createDialog.findAllByRole("alert")).map(node => node.textContent)
  expect(errors).toEqual(expect.arrayContaining([
    "Enter an employee number.",
    "Enter a first name.",
    "Enter a last name.",
    "Select a department.",
    "Select a position.",
    "Select an employment type.",
    "Select an employment status.",
    "Enter the original hire date.",
    "Enter the current employment start date.",
  ]))

  await waitForFormReferenceOptions(createDialogEl)
  fill(createDialogEl, "Employee number", "EMP-001")
  fill(createDialogEl, "Preferred name", "Nori")
  fill(createDialogEl, "First name", "Nora")
  fill(createDialogEl, "Middle name", "Q.")
  fill(createDialogEl, "Last name", "Villanueva")
  fill(createDialogEl, "Name suffix", "III")
  fill(createDialogEl, "Profile photo", "https://photos.example.com/nora.png")
  fill(createDialogEl, "Biometrics ID", "000123")
  fill(createDialogEl, "Work email", "nora.villanueva@example.com")
  fill(createDialogEl, "Work phone", "555-0200")
  fill(createDialogEl, "Work phone extension", "7")
  fill(createDialogEl, "Department", DEPT_HR)
  fill(createDialogEl, "Position", POS_OFFICER)
  fill(createDialogEl, "Immediate supervisor", ALEX_ID)
  fill(createDialogEl, "Work location", LOC_BRANCH)
  fill(createDialogEl, "Employment type", TYPE_PERM)
  fill(createDialogEl, "Employment status", STATUS_ACTIVE)
  fill(createDialogEl, "Original hire date", "2024-05-01")
  fill(createDialogEl, "Current employment start date", "2024-04-01")
  fill(createDialogEl, "Regularization date", "2024-08-01")
  fill(createDialogEl, "Separation reason", REASON_RESIGN)
  fill(createDialogEl, "Date of birth", "1990-02-03")
  fill(createDialogEl, "Sex code", "F")
  fill(createDialogEl, "Civil status code", "M")
  fill(createDialogEl, "Nationality code", "PHLX")

  fireEvent.click(createDialog.getByRole("button", { name: "Create employee" }))
  expect(await createDialog.findByText(
    "Current employment start date cannot be earlier than the original hire date.")).toBeTruthy()
  expect(createDialog.getByText("A separation reason requires a separation date.")).toBeTruthy()
  expect(createDialog.getByText("Use 3 characters or fewer.")).toBeTruthy()
  expect(callsTo(api, "/api/organization/employees", "POST")).toHaveLength(0)

  fill(createDialogEl, "Nationality code", "PHL")
  fill(createDialogEl, "Current employment start date", "2024-05-01")
  fill(createDialogEl, "Separation reason", "")
  fireEvent.click(createDialog.getByRole("button", { name: "Create employee" }))
  expect(await createDialog.findByText("An employee with this employee number already exists.")).toBeTruthy()
  expect(callsTo(api, "/api/organization/employees", "POST")).toHaveLength(1)

  fill(createDialogEl, "Employee number", "EMP-100")
  fireEvent.click(createDialog.getByRole("button", { name: "Create employee" }))
  expect(await screen.findByText('Employee "Nora Q. Villanueva III" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByText("Nora Q. Villanueva III")).toBeTruthy()
  const posts = callsTo(api, "/api/organization/employees", "POST")
  expect(posts).toHaveLength(2)
  expect(bodyOf<EmployeePayload>(posts.at(-1)!)).toEqual({
    employeeNumber: "EMP-100",
    firstName: "Nora",
    middleName: "Q.",
    lastName: "Villanueva",
    nameSuffix: "III",
    preferredName: "Nori",
    dateOfBirth: "1990-02-03",
    sexCode: "F",
    civilStatusCode: "M",
    nationalityCode: "PHL",
    workEmail: "nora.villanueva@example.com",
    workPhone: "555-0200",
    workPhoneExtension: "7",
    profilePhoto: "https://photos.example.com/nora.png",
    biometricsId: "000123",
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    reportsToEmployeeId: ALEX_ID,
    workLocationId: LOC_BRANCH,
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    originalHireDate: "2024-05-01",
    currentEmploymentStartDate: "2024-05-01",
    regularizationDate: "2024-08-01",
    separationDate: null,
    separationReasonId: null,
  })

  fireEvent.click(await employeeAction(ALEX_NAME, `Edit ${ALEX_NAME}`))
  const editDialogEl = await screen.findByRole("dialog", { name: "Edit employee" })
  const editDialog = within(editDialogEl)
  await waitForFormReferenceOptions(editDialogEl)
  expect((formField(editDialogEl, "First name") as HTMLInputElement).value).toBe("Alex")
  expect((formField(editDialogEl, "Middle name") as HTMLInputElement).value).toBe("M.")
  expect((formField(editDialogEl, "Last name") as HTMLInputElement).value).toBe("Santos")
  expect((formField(editDialogEl, "Name suffix") as HTMLInputElement).value).toBe("Jr.")
  expect((formField(editDialogEl, "Preferred name") as HTMLInputElement).value).toBe("Al")
  expect((formField(editDialogEl, "Date of birth") as HTMLInputElement).value).toBe("1990-05-15")
  expect((formField(editDialogEl, "Sex code") as HTMLInputElement).value).toBe("M")
  expect((formField(editDialogEl, "Civil status code") as HTMLInputElement).value).toBe("S")
  expect((formField(editDialogEl, "Nationality code") as HTMLInputElement).value).toBe("PHL")
  expect((formField(editDialogEl, "Department") as HTMLSelectElement).value).toBe(DEPT_HR)
  expect((formField(editDialogEl, "Employment status") as HTMLSelectElement).value).toBe(STATUS_ACTIVE)

  fill(editDialogEl, "First name", "Alexander")
  fireEvent.click(editDialog.getByRole("button", { name: "Save employee" }))
  expect(await screen.findByText("Employee updated.")).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  expect(await screen.findByText("Alexander M. Santos Jr.")).toBeTruthy()
  const puts = callsTo(api, `/api/organization/employees/${ALEX_ID}`, "PUT")
  expect(puts).toHaveLength(1)
  expect(bodyOf<EmployeePayload>(puts[0])).toEqual({
    employeeNumber: "EMP-001",
    firstName: "Alexander",
    middleName: "M.",
    lastName: "Santos",
    nameSuffix: "Jr.",
    preferredName: "Al",
    dateOfBirth: "1990-05-15",
    sexCode: "M",
    civilStatusCode: "S",
    nationalityCode: "PHL",
    workEmail: "alex.santos@example.com",
    workPhone: "555-0100",
    workPhoneExtension: "12",
    profilePhoto: "https://photos.example.com/alex.png",
    biometricsId: null,
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    reportsToEmployeeId: null,
    workLocationId: LOC_HQ,
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    originalHireDate: "2020-01-15",
    currentEmploymentStartDate: "2020-01-15",
    regularizationDate: "2020-07-15",
    separationDate: null,
    separationReasonId: null,
    rowVersion: "alex-rv",
  })
})

it("confirms employee archiving, surfaces server errors, and opens archived records read-only", async () => {
  store.dispatch(signedIn(session()))
  const { api, state } = installBackend({ archiveFailures: 1 })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  fireEvent.click(await employeeAction(ALEX_NAME, `Archive ${ALEX_NAME}`))
  const archiveDialogEl = await screen.findByRole("dialog", { name: "Archive employee" })
  const archiveDialog = within(archiveDialogEl)
  fireEvent.click(archiveDialog.getByRole("button", { name: "Archive employee" }))
  expect(await archiveDialog.findByText(
    "The employee was changed by another user. Refresh and try again.")).toBeTruthy()
  expect(archiveDialogEl.isConnected).toBe(true)
  let posts = callsTo(api, `/api/organization/employees/${ALEX_ID}/archive`, "POST")
  expect(posts).toHaveLength(1)
  expect(bodyOf<{ rowVersion: string }>(posts[0])).toEqual({ rowVersion: "alex-rv" })

  fireEvent.click(archiveDialog.getByRole("button", { name: "Archive employee" }))
  expect(await screen.findByText(`Employee "${ALEX_NAME}" archived.`)).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  await waitFor(() => expect(screen.queryByText(ALEX_NAME)).toBeNull())
  posts = callsTo(api, `/api/organization/employees/${ALEX_ID}/archive`, "POST")
  expect(posts).toHaveLength(2)
  expect(bodyOf<{ rowVersion: string }>(posts[1])).toEqual({ rowVersion: "alex-rv" })
  expect(state.employees.find(employee => employee.id === ALEX_ID)?.isArchived).toBe(true)

  fireEvent.change(screen.getByLabelText("Filter by archive status"), { target: { value: "archived" } })
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(screen.getByText(DANA_NAME)).toBeTruthy()
  expect(screen.getAllByText("Archived")).toHaveLength(2)
  fireEvent.click(screen.getByRole("button", { name: `View details for ${ALEX_NAME}` }))
  const detailDialog = within(await screen.findByRole("dialog", { name: ALEX_NAME }))
  expect(detailDialog.getByText("This employee record is archived and read-only.")).toBeTruthy()
  expect(detailDialog.queryByRole("button", { name: "Edit employee" })).toBeNull()
  expect(detailDialog.queryByRole("button", { name: "Archive employee" })).toBeNull()
  fireEvent.click(detailDialog.getByRole("button", { name: "Close" }))
})

it.each([
  {
    label: "a read-only user",
    permissions: ["employees.read", "departments.read", "positions.read", "employment.read"],
  },
  {
    label: "a manager without employees.private",
    permissions: ["employees.read", "employees.manage", "departments.read", "positions.read", "employment.read"],
  },
])("hides mutations and private details for $label", async ({ permissions }) => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({ permissions })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(screen.queryByRole("button", { name: "New employee" })).toBeNull()
  expect(screen.queryByRole("button", { name: `More actions for ${ALEX_NAME}` })).toBeNull()

  fireEvent.click(screen.getByRole("button", { name: `View details for ${ALEX_NAME}` }))
  const dialog = within(await screen.findByRole("dialog", { name: ALEX_NAME }))
  expect(dialog.getByText("alex.santos@example.com")).toBeTruthy()
  expect(dialog.queryByText("Date of birth")).toBeNull()
  expect(dialog.queryByText("1990-05-15")).toBeNull()
  expect(dialog.queryByText("PHL")).toBeNull()
  expect(dialog.getByText(
    "Private personal fields (date of birth, sex, civil status and nationality) require employees.private.")).toBeTruthy()
  expect(dialog.getByText(/You have read-only access to employees/)).toBeTruthy()
  expect(dialog.queryByRole("button", { name: "Change assignment" })).toBeNull()
  expect(dialog.queryByRole("button", { name: "Change employment status" })).toBeNull()
  expect(dialog.queryByRole("button", { name: "Edit employee" })).toBeNull()
  expect(dialog.queryByRole("button", { name: "Archive employee" })).toBeNull()
  expect(api.mock.calls.every(([, init]) =>
    ((init as RequestInit | undefined)?.method ?? "GET").toUpperCase() === "GET")).toBe(true)
})

it("hides related filters and falls back to GUID inputs without reference read permissions", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    permissions: ["employees.read", "employees.manage", "employees.private"],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  expect(screen.queryByLabelText("Filter by department")).toBeNull()
  expect(screen.queryByLabelText("Filter by position")).toBeNull()
  expect(screen.queryByLabelText("Filter by employment type")).toBeNull()
  expect(screen.queryByLabelText("Filter by employment status")).toBeNull()
  expect(screen.getByLabelText("Filter by archive status")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "New employee" }))
  const dialogEl = await screen.findByRole("dialog", { name: "New employee" })
  const dialog = within(dialogEl)
  for (const label of ["Department", "Position", "Employment type", "Employment status"]) {
    expect(formField(dialogEl, label).tagName).toBe("INPUT")
  }
  const restrictedPaths = [
    "/api/organization/departments",
    "/api/organization/positions",
    "/api/organization/employment-types",
    "/api/organization/employment-statuses",
  ]
  for (const path of restrictedPaths) expect(callsTo(api, path)).toHaveLength(0)

  fill(dialogEl, "Employee number", "EMP-200")
  fill(dialogEl, "First name", "Gina")
  fill(dialogEl, "Last name", "Torres")
  fill(dialogEl, "Department", DEPT_HR)
  fill(dialogEl, "Position", POS_OFFICER)
  fill(dialogEl, "Employment type", TYPE_PERM)
  fill(dialogEl, "Employment status", STATUS_ACTIVE)
  fill(dialogEl, "Original hire date", "2025-01-10")
  fill(dialogEl, "Current employment start date", "2025-01-10")
  fireEvent.click(dialog.getByRole("button", { name: "Create employee" }))
  expect(await screen.findByText('Employee "Gina Torres" created.')).toBeTruthy()
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())
  const posts = callsTo(api, "/api/organization/employees", "POST")
  expect(posts).toHaveLength(1)
  expect(bodyOf<EmployeePayload>(posts[0])).toMatchObject({
    employeeNumber: "EMP-200",
    firstName: "Gina",
    lastName: "Torres",
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    dateOfBirth: null,
    sexCode: null,
    civilStatusCode: null,
    nationalityCode: null,
    profilePhoto: null,
  })
  for (const path of restrictedPaths) expect(callsTo(api, path)).toHaveLength(0)
})

it("validates employee form rules and normalizes optional payload fields", () => {
  const base: EmployeeFormInput = {
    employeeNumber: "EMP-010",
    firstName: "Test",
    middleName: "",
    lastName: "User",
    nameSuffix: "",
    preferredName: "",
    dateOfBirth: "",
    sexCode: "",
    civilStatusCode: "",
    nationalityCode: "",
    workEmail: "",
    workPhone: "",
    workPhoneExtension: "",
    profilePhoto: "",
    biometricsId: "",
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    reportsToEmployeeId: "",
    workLocationId: "",
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    originalHireDate: "2024-05-01",
    currentEmploymentStartDate: "2024-05-01",
    regularizationDate: "",
    separationDate: "",
    separationReasonId: "",
  }
  const issues = (input: Partial<EmployeeFormInput>) => {
    const result = employeeFormSchema.safeParse({ ...base, ...input })
    return result.success ? [] : result.error.issues
  }
  expect(issues({ workEmail: "not-an-email" }).some(issue => issue.path[0] === "workEmail")).toBe(true)
  expect(issues({ dateOfBirth: "2025-02-30" }).some(issue => issue.path[0] === "dateOfBirth")).toBe(true)
  expect(issues({ nationalityCode: "PHLX" }).some(issue => issue.path[0] === "nationalityCode")).toBe(true)
  expect(issues({ profilePhoto: "x".repeat(501) }).some(issue => issue.path[0] === "profilePhoto")).toBe(true)
  expect(issues({ biometricsId: "x".repeat(51) }).some(issue => issue.path[0] === "biometricsId")).toBe(true)
  expect(issues({ currentEmploymentStartDate: "2024-04-30" })[0]).toMatchObject({
    path: ["currentEmploymentStartDate"],
    message: "Current employment start date cannot be earlier than the original hire date.",
  })
  expect(issues({
    regularizationDate: "2024-04-30",
    currentEmploymentStartDate: "2024-05-01",
    originalHireDate: "2024-05-01",
  })[0]).toMatchObject({
    path: ["regularizationDate"],
    message: "Regularization date cannot be earlier than the current employment start date.",
  })
  expect(issues({ separationDate: "2024-04-30" })[0]).toMatchObject({
    path: ["separationDate"],
    message: "Separation date cannot be earlier than the current employment start date.",
  })
  expect(issues({ separationReasonId: REASON_RESIGN })[0]).toMatchObject({
    path: ["separationDate"],
    message: "A separation reason requires a separation date.",
  })

  const parsed = employeeFormSchema.parse({
    ...base,
    middleName: "  ",
    profilePhoto: "  ",
    biometricsId: "  ",
    nationalityCode: " PHL ",
  })
  expect(toEmployeePayload(parsed)).toEqual({
    employeeNumber: "EMP-010",
    firstName: "Test",
    middleName: null,
    lastName: "User",
    nameSuffix: null,
    preferredName: null,
    dateOfBirth: null,
    sexCode: null,
    civilStatusCode: null,
    nationalityCode: "PHL",
    workEmail: null,
    workPhone: null,
    workPhoneExtension: null,
    profilePhoto: null,
    biometricsId: null,
    departmentId: DEPT_HR,
    positionId: POS_OFFICER,
    reportsToEmployeeId: null,
    workLocationId: null,
    employmentTypeId: TYPE_PERM,
    employmentStatusId: STATUS_ACTIVE,
    originalHireDate: "2024-05-01",
    currentEmploymentStartDate: "2024-05-01",
    regularizationDate: null,
    separationDate: null,
    separationReasonId: null,
  })
  expect(toEmployeePayload(parsed, "rv-1")).toMatchObject({ rowVersion: "rv-1" })
  expect(toEmployeePayload(parsed)).not.toHaveProperty("rowVersion")
  const biometricsParsed = employeeFormSchema.parse({ ...base, biometricsId: " 000123 " })
  expect(toEmployeePayload(biometricsParsed).biometricsId).toBe("000123")
})

it("shows, searches, and preserves leading zeros in employee biometrics IDs", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    employees: [
      baseEmployee({
        id: ALEX_ID, employeeNumber: "EMP-001", firstName: "Alex", middleName: "M.",
        lastName: "Santos", nameSuffix: "Jr.", biometricsId: "000123", rowVersion: "alex-rv",
      }),
      baseEmployee({
        id: BEA_ID, employeeNumber: "EMP-002", firstName: "Bea", lastName: "Cruz",
        biometricsId: "000456", rowVersion: "bea-rv",
      }),
    ],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  const alexRow = within(employeeRow(ALEX_NAME))
  expect(alexRow.getByText("Biometrics 000123")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: `View details for ${ALEX_NAME}` }))
  const details = within(await screen.findByRole("dialog", { name: ALEX_NAME }))
  expect(details.getByText("Biometrics ID")).toBeTruthy()
  expect(details.getByText("000123")).toBeTruthy()
  fireEvent.click(details.getByRole("button", { name: "Close" }))
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull())

  fireEvent.change(screen.getByRole("searchbox", { name: "Search employees" }), {
    target: { value: "000123" },
  })
  await waitFor(() => expect(screen.queryByText(BEA_NAME)).toBeNull())
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  const calls = callsTo(api, "/api/organization/employees/directory", "GET")
  expect(directorySearch(calls.at(-1)!).get("search")).toBe("000123")
})

it("records an assignment and shows it on the refreshed employee timeline", async () => {
  const { api } = installBackend()
  store.dispatch(signedIn(session()))
  start()
  fireEvent.click(await screen.findByRole("button", { name: `View details for ${ALEX_NAME}` }))
  fireEvent.click(await screen.findByRole("button", { name: "Change assignment" }))
  const form = await screen.findByRole("dialog", { name: "Change assignment" })
  await within(form).findByRole("option", { name: /Contractual/ })
  fill(form, "Employment type", TYPE_CONTRACT)
  fill(form, "Assignment effective date", "2026-02-01")
  fill(form, "Reason", "Change to fixed-term employment.")
  fireEvent.click(within(form).getByRole("button", { name: "Save assignment" }))
  expect(await screen.findByText(/Reason: Change to fixed-term employment/)).toBeTruthy()
  const calls = callsTo(api, `/api/organization/employees/${ALEX_ID}/assignments`, "POST")
  expect(calls).toHaveLength(1)
  expect(bodyOf(calls[0])).toMatchObject({
    rowVersion: "alex-rv", employmentTypeId: TYPE_CONTRACT, effectiveFrom: "2026-02-01",
    reason: "Change to fixed-term employment.",
  })
})

it("records an allowed employment status transition and refreshes the status timeline", async () => {
  const { api } = installBackend()
  store.dispatch(signedIn(session()))
  start()
  fireEvent.click(await screen.findByRole("button", { name: `View details for ${ALEX_NAME}` }))
  fireEvent.click(await screen.findByRole("button", { name: "Change employment status" }))
  const form = await screen.findByRole("dialog", { name: "Change employment status" })
  await within(form).findByRole("option", { name: /On Leave/ })
  expect(within(form).queryByRole("option", { name: /^ACTIVE/ })).toBeNull()
  fill(form, "Employment status", STATUS_ONLEAVE)
  fill(form, "Status effective date", "2026-02-02")
  fill(form, "Reason", "Approved leave recorded.")
  fireEvent.click(within(form).getByRole("button", { name: "Save employment status" }))
  expect(await screen.findByText(/Reason: Approved leave recorded/)).toBeTruthy()
  const calls = callsTo(api, `/api/organization/employees/${ALEX_ID}/employment-history`, "POST")
  expect(calls).toHaveLength(1)
  expect(bodyOf(calls[0])).toMatchObject({
    rowVersion: "alex-rv", employmentStatusId: STATUS_ONLEAVE, effectiveDate: "2026-02-02",
    reason: "Approved leave recorded.",
  })
})

async function openProfileDialog(buttonName: "Manage 201 profile" | "View 201 profile") {
  fireEvent.click(await screen.findByRole("button", { name: `View details for ${ALEX_NAME}` }))
  const details = within(await screen.findByRole("dialog", { name: ALEX_NAME }))
  fireEvent.click(details.getByRole("button", { name: buttonName }))
  return await screen.findByRole("dialog", { name: "Employee 201 profile" })
}

it("shows and edits the Employee 201 profile, masking identifiers without employees.identifiers.read", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    permissions: ["employees.read", "employees.manage", "employees.private"],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profileDialog = await openProfileDialog("Manage 201 profile")
  const profile = within(profileDialog)
  expect(await profile.findByText("12 Mabini Street")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/profile`, "GET")).toHaveLength(1)
  expect(profile.getByText("****8901")).toBeTruthy()
  expect(profile.queryByText("12345678901")).toBeNull()
  expect(profile.getByText("Masked")).toBeTruthy()
  expect(profile.getByText(
    "Identification numbers are masked. Viewing full numbers requires employees.identifiers.read.")).toBeTruthy()
  expect(profile.getByText("Liza Santos")).toBeTruthy()
  expect(profile.getByText("Maria Santos")).toBeTruthy()
  expect(profile.getByText("Dependent")).toBeTruthy()
  expect(profile.getByText("Personal information")).toBeTruthy()
  expect(profile.getByText("Contact information")).toBeTruthy()

  fireEvent.click(profile.getByRole("button", { name: "Edit GSIS identification" }))
  const governmentDialog = await screen.findByRole("dialog", { name: "Edit government identification" })
  expect((formField(governmentDialog, "Identification number") as HTMLInputElement).value).toBe("")
  expect(within(governmentDialog).getByText(/The current number is masked/)).toBeTruthy()
  fill(governmentDialog, "Identification number", "98765432109")
  fireEvent.click(within(governmentDialog).getByRole("button", { name: "Save government identification" }))
  expect(await screen.findByText("Government identification updated.")).toBeTruthy()
  const governmentPuts = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/government-identifications/${GOVERNMENT_ID}`, "PUT")
  expect(governmentPuts).toHaveLength(1)
  expect(bodyOf<GovernmentIdentificationPayload>(governmentPuts[0])).toEqual({
    idType: "GSIS", number: "98765432109", issueDate: "2020-01-01", expiryDate: "2030-01-01",
    rowVersion: "gov-rv",
  })
  expect(await screen.findByText("****2109")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Edit personal information" }))
  const personalDialog = await screen.findByRole("dialog", { name: "Edit personal information" })
  fill(personalDialog, "Birthplace", "Lapu-Lapu City")
  fireEvent.click(within(personalDialog).getByRole("button", { name: "Save personal information" }))
  expect(await screen.findByText("Personal information saved.")).toBeTruthy()
  const personalPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/personal-information`, "PUT")
  expect(personalPuts).toHaveLength(1)
  expect(bodyOf<PersonalInformationPayload>(personalPuts[0])).toEqual({
    birthDate: "1990-05-15", birthPlace: "Lapu-Lapu City", sexCode: "M", civilStatusCode: "S",
    citizenship: "PHL", bloodType: "O+", rowVersion: "personal-rv",
  })
  expect(await screen.findByText("Lapu-Lapu City")).toBeTruthy()

  fireEvent.click(screen.getByRole("button", { name: "Edit contact information" }))
  const contactDialog = await screen.findByRole("dialog", { name: "Edit contact information" })
  fill(contactDialog, "Mobile number", "+63 917 555 0199")
  fireEvent.click(within(contactDialog).getByRole("button", { name: "Save contact information" }))
  expect(await screen.findByText("Contact information saved.")).toBeTruthy()
  const contactPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/contact-information`, "PUT")
  expect(contactPuts).toHaveLength(1)
  expect(bodyOf<ContactInformationPayload>(contactPuts[0])).toEqual({
    personalEmail: "alex.private@example.com", mobileNumber: "+63 917 555 0199",
    telephoneNumber: "(032) 255-0100", rowVersion: "contact-rv",
  })
  expect(await screen.findByText("+63 917 555 0199")).toBeTruthy()

  let overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(overview.getByRole("button", { name: "Add address" }))
  const addressDialog = await screen.findByRole("dialog", { name: "Add address" })
  fill(addressDialog, "Address line 1", "45 Osmeña Boulevard")
  fill(addressDialog, "City or municipality", "Cebu City")
  fill(addressDialog, "Province", "Cebu")
  fireEvent.click(within(addressDialog).getByRole("button", { name: "Save address" }))
  expect(await within(addressDialog).findByText("An address of this type already exists.")).toBeTruthy()
  fireEvent.change(formField(addressDialog, "Address type"), { target: { value: "Mailing" } })
  fireEvent.click(within(addressDialog).getByRole("button", { name: "Save address" }))
  expect(await screen.findByText("Address added.")).toBeTruthy()
  const addressPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/addresses`, "POST")
  expect(addressPosts).toHaveLength(2)
  expect(bodyOf<AddressPayload>(addressPosts[1])).toEqual({
    addressType: "Mailing", addressLine1: "45 Osmeña Boulevard", addressLine2: null, barangay: null,
    city: "Cebu City", province: "Cebu", postalCode: null, country: "Philippines",
  })
  expect(await screen.findByText("45 Osmeña Boulevard")).toBeTruthy()

  overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(overview.getByRole("button", { name: "Delete Residential address" }))
  const removeAddressDialog = await screen.findByRole("dialog", { name: "Remove address" })
  fireEvent.click(within(removeAddressDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("Residential address removed.")).toBeTruthy()
  const addressDeletes = callsTo(api, `/api/organization/employees/${ALEX_ID}/addresses/${ADDRESS_ID}`, "DELETE")
  expect(addressDeletes).toHaveLength(1)
  expect(bodyOf<{ rowVersion: string }>(addressDeletes[0])).toEqual({ rowVersion: "address-rv" })
  expect(screen.queryByText("12 Mabini Street")).toBeNull()
})

it("adds and removes Employee 201 profile subresources and surfaces conflicts", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profile = within(await openProfileDialog("Manage 201 profile"))
  expect(await profile.findByText("12345678901")).toBeTruthy()
  expect(profile.getByText("Full number")).toBeTruthy()
  expect(profile.queryByText(/Identification numbers are masked/)).toBeNull()

  fireEvent.click(profile.getByRole("button", { name: "Add emergency contact" }))
  const emergencyDialog = await screen.findByRole("dialog", { name: "Add emergency contact" })
  fill(emergencyDialog, "Full name", "Ramon Santos")
  fill(emergencyDialog, "Relationship", "Father")
  fill(emergencyDialog, "Contact number", "+63 919 555 0103")
  fireEvent.click(within(emergencyDialog).getByRole("button", { name: "Save emergency contact" }))
  expect(await screen.findByText("Emergency contact added.")).toBeTruthy()
  const emergencyPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/emergency-contacts`, "POST")
  expect(emergencyPosts).toHaveLength(1)
  expect(bodyOf<EmergencyContactPayload>(emergencyPosts[0])).toEqual({
    fullName: "Ramon Santos", relationship: "Father", contactNumber: "+63 919 555 0103", address: null,
  })

  let overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  await overview.findByText("Ramon Santos")
  fireEvent.click(overview.getByRole("button", { name: "Add family member" }))
  const familyDialog = await screen.findByRole("dialog", { name: "Add family member" })
  fill(familyDialog, "Full name", "Elena Santos")
  fireEvent.change(formField(familyDialog, "Relationship"), { target: { value: "Spouse" } })
  fireEvent.click(within(familyDialog).getByRole("checkbox", { name: "Dependent" }))
  fireEvent.click(within(familyDialog).getByRole("button", { name: "Save family member" }))
  expect(await screen.findByText("Family member added.")).toBeTruthy()
  const familyPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/family-members`, "POST")
  expect(familyPosts).toHaveLength(1)
  expect(bodyOf<FamilyMemberPayload>(familyPosts[0])).toEqual({
    fullName: "Elena Santos", relationship: "Spouse", dateOfBirth: null, sexCode: null, occupation: null,
    employer: null, contactNumber: null, isDependent: true,
  })

  overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  await overview.findByText("Elena Santos")
  fireEvent.click(overview.getByRole("button", { name: "Add family member" }))
  const conflictDialog = await screen.findByRole("dialog", { name: "Add family member" })
  fill(conflictDialog, "Full name", "Another Spouse")
  fireEvent.change(formField(conflictDialog, "Relationship"), { target: { value: "Spouse" } })
  fireEvent.click(within(conflictDialog).getByRole("button", { name: "Save family member" }))
  expect(await within(conflictDialog).findByText("Only one spouse can be recorded for an employee.")).toBeTruthy()
  fireEvent.click(within(conflictDialog).getByRole("button", { name: "Cancel" }))

  overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(overview.getByRole("button", { name: "Add government identification" }))
  const governmentDialog = await screen.findByRole("dialog", { name: "Add government identification" })
  fireEvent.change(formField(governmentDialog, "Identification type"), { target: { value: "TIN" } })
  fill(governmentDialog, "Identification number", "12345")
  fireEvent.click(within(governmentDialog).getByRole("button", { name: "Save government identification" }))
  expect(await within(governmentDialog).findByText("TIN number must contain 9 or 12 digits.")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/government-identifications`, "POST")).toHaveLength(0)
  fill(governmentDialog, "Identification number", "123-456-789")
  fireEvent.click(within(governmentDialog).getByRole("button", { name: "Save government identification" }))
  expect(await screen.findByText("Government identification added.")).toBeTruthy()
  const governmentPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/government-identifications`, "POST")
  expect(governmentPosts).toHaveLength(1)
  expect(bodyOf<GovernmentIdentificationPayload>(governmentPosts[0])).toEqual({
    idType: "TIN", number: "123-456-789", issueDate: null, expiryDate: null,
  })

  overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  await overview.findByText("123456789")
  fireEvent.click(overview.getByRole("button", { name: "Delete GSIS identification" }))
  const removeGovernmentDialog = await screen.findByRole("dialog", { name: "Remove government identification" })
  fireEvent.click(within(removeGovernmentDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("GSIS identification removed.")).toBeTruthy()
  const governmentDeletes = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/government-identifications/${GOVERNMENT_ID}`, "DELETE")
  expect(governmentDeletes).toHaveLength(1)
  expect(bodyOf<{ rowVersion: string }>(governmentDeletes[0])).toEqual({ rowVersion: "gov-rv" })

  overview = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(overview.getByRole("button", { name: "Delete emergency contact Liza Santos" }))
  const removeEmergencyDialog = await screen.findByRole("dialog", { name: "Remove emergency contact" })
  fireEvent.click(within(removeEmergencyDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("Emergency contact Liza Santos removed.")).toBeTruthy()
  const emergencyDeletes = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/emergency-contacts/${EMERGENCY_ID}`, "DELETE")
  expect(emergencyDeletes).toHaveLength(1)
  expect(bodyOf<{ rowVersion: string }>(emergencyDeletes[0])).toEqual({ rowVersion: "emergency-rv" })
  expect(screen.queryByText("Liza Santos")).toBeNull()
})

it("edits emergency contacts, family members, and full government identification numbers", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  let profile = within(await openProfileDialog("Manage 201 profile"))
  await profile.findByText("Liza Santos")

  fireEvent.click(profile.getByRole("button", { name: "Edit emergency contact Liza Santos" }))
  const emergencyDialog = await screen.findByRole("dialog", { name: "Edit emergency contact" })
  expect((formField(emergencyDialog, "Full name") as HTMLInputElement).value).toBe("Liza Santos")
  fill(emergencyDialog, "Address", "Talisay City")
  fireEvent.click(within(emergencyDialog).getByRole("button", { name: "Save emergency contact" }))
  expect(await screen.findByText("Emergency contact updated.")).toBeTruthy()
  const emergencyPuts = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/emergency-contacts/${EMERGENCY_ID}`, "PUT")
  expect(emergencyPuts).toHaveLength(1)
  expect(bodyOf<EmergencyContactPayload>(emergencyPuts[0])).toEqual({
    fullName: "Liza Santos", relationship: "Sister", contactNumber: "+63 918 555 0102",
    address: "Talisay City", rowVersion: "emergency-rv",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  await profile.findByText("Talisay City")
  fireEvent.click(profile.getByRole("button", { name: "Edit family member Maria Santos" }))
  const familyDialog = await screen.findByRole("dialog", { name: "Edit family member" })
  expect((within(familyDialog).getByRole("checkbox", { name: "Dependent" }) as HTMLInputElement).checked).toBe(true)
  fill(familyDialog, "Occupation", "Student leader")
  fireEvent.click(within(familyDialog).getByRole("button", { name: "Save family member" }))
  expect(await screen.findByText("Family member updated.")).toBeTruthy()
  const familyPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/family-members/${FAMILY_ID}`, "PUT")
  expect(familyPuts).toHaveLength(1)
  expect(bodyOf<FamilyMemberPayload>(familyPuts[0])).toEqual({
    fullName: "Maria Santos", relationship: "Child", dateOfBirth: "2015-03-04", sexCode: "F",
    occupation: "Student leader", employer: "Cebu Academy", contactNumber: null, isDependent: true,
    rowVersion: "family-rv",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  await profile.findByText("Student leader", { exact: false })
  fireEvent.click(profile.getByRole("button", { name: "Edit GSIS identification" }))
  const governmentDialog = await screen.findByRole("dialog", { name: "Edit government identification" })
  expect((formField(governmentDialog, "Identification number") as HTMLInputElement).value).toBe("12345678901")
  fill(governmentDialog, "Identification number", "98765432109")
  fireEvent.click(within(governmentDialog).getByRole("button", { name: "Save government identification" }))
  expect(await screen.findByText("Government identification updated.")).toBeTruthy()
  const governmentPuts = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/government-identifications/${GOVERNMENT_ID}`, "PUT")
  expect(governmentPuts).toHaveLength(1)
  expect(bodyOf<GovernmentIdentificationPayload>(governmentPuts[0])).toEqual({
    idType: "GSIS", number: "98765432109", issueDate: "2020-01-01", expiryDate: "2030-01-01",
    rowVersion: "gov-rv",
  })
  expect(await screen.findByText("98765432109")).toBeTruthy()
})

it("shows the Employee 201 profile read-only without employees.manage", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend({
    permissions: ["employees.read", "employees.private"],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profile = within(await openProfileDialog("View 201 profile"))
  expect(await profile.findByText("12 Mabini Street")).toBeTruthy()
  expect(profile.getByText("****8901")).toBeTruthy()
  expect(profile.getByText(
    "You have read-only access to the employee profile. Contact an administrator to make changes.")).toBeTruthy()
  expect(profile.queryByRole("button", { name: /Edit personal information|Add address|Edit GSIS|Delete GSIS/ })).toBeNull()
  expect(profile.getByRole("table", { name: "Educational background records" })).toBeTruthy()
  expect(profile.getByText("University of San Carlos")).toBeTruthy()
  expect(profile.queryByRole("button", {
    name: /Add education record|Edit education|Delete education|Add license|Edit license|Add skill|Delete skill/,
  })).toBeNull()
  expect(api.mock.calls.every(([, init]) =>
    (((init as RequestInit | undefined)?.method ?? "GET").toUpperCase() === "GET"))).toBe(true)
})

it("hides the Employee 201 dialog documents tab without employees.documents.read and hides document actions without employees.documents.manage", async () => {
  store.dispatch(signedIn(session()))
  installBackend({
    permissions: ["employees.read", "employees.manage", "employees.private"],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profile = within(await openProfileDialog("Manage 201 profile"))
  expect(await profile.findByText("12 Mabini Street")).toBeTruthy()
  expect(profile.queryByRole("tab", { name: "Documents" })).toBeNull()
})

it("shows the Employee 201 dialog documents tab read-only when the user has documents.read but not documents.manage", async () => {
  store.dispatch(signedIn(session()))
  installBackend({
    permissions: ["employees.read", "employees.manage", "employees.private", "employees.documents.read"],
  })
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profile = within(await openProfileDialog("Manage 201 profile"))
  expect(await profile.findByText("12 Mabini Street")).toBeTruthy()
  fireEvent.click(profile.getByRole("tab", { name: "Documents" }))
  expect(await profile.findByText("pds-2026.pdf")).toBeTruthy()
  expect(profile.queryByRole("button", { name: "Upload document" })).toBeNull()
  expect(profile.queryByRole("button", { name: "Manage document types" })).toBeNull()
})

it("keeps archived employee 201 profiles read-only", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  fireEvent.change(screen.getByLabelText("Filter by archive status"), { target: { value: "archived" } })
  expect(await screen.findByText(DANA_NAME)).toBeTruthy()
  fireEvent.click(screen.getByRole("button", { name: `View details for ${DANA_NAME}` }))
  const details = within(await screen.findByRole("dialog", { name: DANA_NAME }))
  expect(details.getByRole("button", { name: "View 201 profile" })).toBeTruthy()
  expect(details.queryByRole("button", { name: "Manage 201 profile" })).toBeNull()
  fireEvent.click(details.getByRole("button", { name: "View 201 profile" }))
  const profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("This employee record is archived and read-only.")).toBeTruthy()
  expect(profile.getByText("No personal information is recorded.")).toBeTruthy()
  expect(profile.getByText("No addresses are recorded.")).toBeTruthy()
  expect(profile.getByText("No educational background is recorded.")).toBeTruthy()
  expect(profile.getByText("No work experience is recorded.")).toBeTruthy()
  expect(profile.getByText("No eligibilities are recorded.")).toBeTruthy()
  expect(profile.getByText("No licenses or certifications are recorded.")).toBeTruthy()
  expect(profile.getByText("No training or seminars are recorded.")).toBeTruthy()
  expect(profile.getByText("No skills are recorded.")).toBeTruthy()
  expect(profile.getByText("No professional references are recorded.")).toBeTruthy()
  expect(profile.queryByRole("button", { name: /Add personal information|Add address|Add emergency contact/ })).toBeNull()
  expect(profile.queryByRole("button", {
    name: /Add education record|Add work experience|Add eligibility|Add license|Add training record|Add skill|Add reference/,
  })).toBeNull()
  const profileGets = callsTo(api, `/api/organization/employees/${DANA_ID}/profile`, "GET")
  expect(profileGets).toHaveLength(1)
})

it("validates and normalizes Employee 201 profile forms and payloads", () => {
  const personalBase: PersonalInformationFormInput = {
    birthDate: "1990-05-15", birthPlace: "", sexCode: "M", civilStatusCode: "", citizenship: "", bloodType: "",
  }
  expect(personalInformationFormSchema.safeParse({ ...personalBase, birthDate: "2999-01-01" }).success).toBe(false)
  expect(personalInformationFormSchema.safeParse({ ...personalBase, birthDate: "1990-02-30" }).success).toBe(false)
  expect(personalInformationFormSchema.safeParse({ ...personalBase, sexCode: "" }).success).toBe(false)
  expect(personalInformationFormSchema.safeParse({ ...personalBase, citizenship: "PHL1" }).success).toBe(false)
  expect(toPersonalInformationPayload({
    birthDate: " 1990-05-15 ", birthPlace: " Cebu City ", sexCode: "m", civilStatusCode: "S",
    citizenship: "phl", bloodType: "O+",
  }, "prv")).toEqual({
    birthDate: "1990-05-15", birthPlace: "Cebu City", sexCode: "M", civilStatusCode: "S",
    citizenship: "PHL", bloodType: "O+", rowVersion: "prv",
  })
  expect(toPersonalInformationPayload(personalBase)).not.toHaveProperty("rowVersion")

  const contactBase: ContactInformationFormInput = { personalEmail: "", mobileNumber: "", telephoneNumber: "" }
  expect(contactInformationFormSchema.safeParse(contactBase).success).toBe(false)
  expect(contactInformationFormSchema.safeParse({ ...contactBase, personalEmail: "not-an-email" }).success).toBe(false)
  expect(contactInformationFormSchema.safeParse({ ...contactBase, mobileNumber: "abc" }).success).toBe(false)
  expect(contactInformationFormSchema.safeParse({ ...contactBase, mobileNumber: "+63 917 555 0100" }).success).toBe(true)
  expect(toContactInformationPayload({
    personalEmail: " alex@example.com ", mobileNumber: " +63 917 555 0100 ", telephoneNumber: " ",
  }, "crv")).toEqual({
    personalEmail: "alex@example.com", mobileNumber: "+63 917 555 0100", telephoneNumber: null, rowVersion: "crv",
  })

  const addressBase: AddressFormInput = {
    addressType: "Residential", addressLine1: "12 Mabini", addressLine2: "", barangay: "", city: "Cebu City",
    province: "Cebu", postalCode: "6000", country: "Philippines",
  }
  expect(addressFormSchema.safeParse({ ...addressBase, postalCode: "12" }).success).toBe(false)
  expect(addressFormSchema.safeParse({ ...addressBase, addressType: "Office" }).success).toBe(false)
  expect(addressFormSchema.safeParse({ ...addressBase, city: " " }).success).toBe(false)
  expect(toAddressPayload({ ...addressBase, addressLine2: " ", postalCode: " 6000 " }, "arv")).toEqual({
    addressType: "Residential", addressLine1: "12 Mabini", addressLine2: null, barangay: null, city: "Cebu City",
    province: "Cebu", postalCode: "6000", country: "Philippines", rowVersion: "arv",
  })

  const emergencyBase: EmergencyContactFormInput = {
    fullName: "Liza", relationship: "Sister", contactNumber: "+63 918 555 0102", address: "",
  }
  expect(emergencyContactFormSchema.safeParse({ ...emergencyBase, contactNumber: "call me" }).success).toBe(false)
  expect(emergencyContactFormSchema.safeParse({ ...emergencyBase, relationship: " " }).success).toBe(false)
  expect(toEmergencyContactPayload({ ...emergencyBase, fullName: " Liza ", address: " " }, "erv")).toEqual({
    fullName: "Liza", relationship: "Sister", contactNumber: "+63 918 555 0102", address: null, rowVersion: "erv",
  })

  const familyBase: FamilyMemberFormInput = {
    fullName: "Maria", relationship: "Child", dateOfBirth: "2015-03-04", sexCode: "F", occupation: "",
    employer: "", contactNumber: "", isDependent: true,
  }
  expect(familyMemberFormSchema.safeParse({ ...familyBase, relationship: "Cousin" }).success).toBe(false)
  expect(familyMemberFormSchema.safeParse({ ...familyBase, dateOfBirth: "2999-01-01" }).success).toBe(false)
  expect(familyMemberFormSchema.safeParse({ ...familyBase, sexCode: "X" }).success).toBe(false)
  expect(toFamilyMemberPayload({
    ...familyBase, occupation: " Student ", employer: " ", contactNumber: " ",
  }, "frv")).toEqual({
    fullName: "Maria", relationship: "Child", dateOfBirth: "2015-03-04", sexCode: "F", occupation: "Student",
    employer: null, contactNumber: null, isDependent: true, rowVersion: "frv",
  })

  const governmentBase: GovernmentIdentificationFormInput = {
    idType: "GSIS", number: "12345678901", issueDate: "", expiryDate: "",
  }
  expect(governmentIdentificationFormSchema.safeParse({ ...governmentBase, number: "1234567890" }).success).toBe(false)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "SSS", number: "12-3456789-0",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "SSS", number: "123456789",
  }).success).toBe(false)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "PhilHealth", number: "12-345678901-2",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "Pag-IBIG", number: "1234-5678-9012",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "TIN", number: "123-456-789",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "TIN", number: "123-456-789-000",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "TIN", number: "12345678",
  }).success).toBe(false)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "Other", number: "AB",
  }).success).toBe(false)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, idType: "Other", number: "A-12345",
  }).success).toBe(true)
  expect(governmentIdentificationFormSchema.safeParse({
    ...governmentBase, issueDate: "2024-05-01", expiryDate: "2024-04-30",
  }).success).toBe(false)
  expect(toGovernmentIdentificationPayload({
    idType: "GSIS", number: " 1234-5678-901 ", issueDate: "2020-01-01", expiryDate: "",
  }, "grv")).toEqual({
    idType: "GSIS", number: "1234-5678-901", issueDate: "2020-01-01", expiryDate: null, rowVersion: "grv",
  })
})

it("shows professional background sections with license expiration tracking", async () => {
  store.dispatch(signedIn(session()))
  installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profile = within(await openProfileDialog("Manage 201 profile"))
  expect(await profile.findByText("University of San Carlos")).toBeTruthy()
  expect(profile.getByText("Educational background")).toBeTruthy()
  expect(profile.getByText("Work experience")).toBeTruthy()
  expect(profile.getByText("Civil service eligibility")).toBeTruthy()
  expect(profile.getByText("Professional licenses and certifications")).toBeTruthy()
  expect(profile.getByText("Training and seminars")).toBeTruthy()
  expect(profile.getByText("Skills")).toBeTruthy()
  expect(profile.getByText("Professional references")).toBeTruthy()

  const educationTable = profile.getByRole("table", { name: "Educational background records" })
  expect(within(educationTable).getByText("BS Computer Science")).toBeTruthy()
  expect(within(educationTable).getByText("Cum Laude")).toBeTruthy()
  expect(within(educationTable).getByText("2010-06-01 – 2014-03-31")).toBeTruthy()

  const workTable = profile.getByRole("table", { name: "Work experience records" })
  expect(within(workTable).getByText("Acme Corp")).toBeTruthy()
  expect(within(workTable).getByText("Built internal systems")).toBeTruthy()

  const eligibilityTable = profile.getByRole("table", { name: "Eligibility records" })
  expect(within(eligibilityTable).getByText("Career Service Professional")).toBeTruthy()
  expect(within(eligibilityTable).getByText("85.50")).toBeTruthy()

  const licenseTable = profile.getByRole("table", { name: "Professional licenses and certifications" })
  expect(within(licenseTable).getByText("Registered Nurse")).toBeTruthy()
  expect(within(licenseTable).getByText("RN-123456")).toBeTruthy()
  expect(within(licenseTable).getByText("Valid")).toBeTruthy()
  expect(within(licenseTable).getByText("Expiring soon")).toBeTruthy()
  expect(within(licenseTable).getByText("Expired")).toBeTruthy()
  expect(profile.getByText(
    "License expiration notice: 1 license has expired; 1 license is expiring within 30 days.")).toBeTruthy()

  const trainingTable = profile.getByRole("table", { name: "Training and seminar records" })
  expect(within(trainingTable).getByText("Leadership Seminar")).toBeTruthy()
  expect(within(trainingTable).getByText("24.5 hours")).toBeTruthy()

  const skillTable = profile.getByRole("table", { name: "Skill records" })
  expect(within(skillTable).getByText("C#")).toBeTruthy()
  expect(within(skillTable).getByText("Advanced")).toBeTruthy()

  const referenceTable = profile.getByRole("table", { name: "Professional reference records" })
  expect(within(referenceTable).getByText("Jane Doe")).toBeTruthy()
  expect(within(referenceTable).getByText("jane@example.com / +63 917 555 0100")).toBeTruthy()
})

it("validates, adds, edits, and removes education records", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  let profile = within(await openProfileDialog("Manage 201 profile"))
  await profile.findByText("University of San Carlos")

  fireEvent.click(profile.getByRole("button", { name: "Add education record" }))
  const addDialog = await screen.findByRole("dialog", { name: "Add education record" })
  fill(addDialog, "Education level", "Graduate Studies")
  fill(addDialog, "School or institution", "University of the Philippines")
  fill(addDialog, "Start date", "2016-06-01")
  fill(addDialog, "End date", "2015-01-01")
  fireEvent.click(within(addDialog).getByRole("button", { name: "Save education record" }))
  expect(await within(addDialog).findByText("End date cannot precede the start date.")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/education`, "POST")).toHaveLength(0)
  fill(addDialog, "End date", "")
  fireEvent.click(within(addDialog).getByRole("button", { name: "Save education record" }))
  expect(await screen.findByText("Education record added.")).toBeTruthy()
  const educationPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/education`, "POST")
  expect(educationPosts).toHaveLength(1)
  expect(bodyOf<EducationPayload>(educationPosts[0])).toEqual({
    educationLevel: "Graduate Studies", school: "University of the Philippines", degree: null,
    startDate: "2016-06-01", endDate: null, honors: null,
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("University of the Philippines")).toBeTruthy()
  expect(profile.getByText("2016-06-01 – Present")).toBeTruthy()

  fireEvent.click(profile.getByRole("button", { name: "Edit education University of San Carlos" }))
  const editDialog = await screen.findByRole("dialog", { name: "Edit education record" })
  expect((formField(editDialog, "Honors") as HTMLInputElement).value).toBe("Cum Laude")
  fill(editDialog, "Honors", "  Summa Cum Laude  ")
  fireEvent.click(within(editDialog).getByRole("button", { name: "Save education record" }))
  expect(await screen.findByText("Education record updated.")).toBeTruthy()
  const educationPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/education/${EDUCATION_ID}`, "PUT")
  expect(educationPuts).toHaveLength(1)
  expect(bodyOf<EducationPayload>(educationPuts[0])).toEqual({
    educationLevel: "College", school: "University of San Carlos", degree: "BS Computer Science",
    startDate: "2010-06-01", endDate: "2014-03-31", honors: "Summa Cum Laude", rowVersion: "education-rv",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("Summa Cum Laude")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Delete education University of San Carlos" }))
  const deleteDialog = await screen.findByRole("dialog", { name: "Remove education record" })
  fireEvent.click(within(deleteDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("education record (University of San Carlos) removed.")).toBeTruthy()
  const educationDeletes = callsTo(api, `/api/organization/employees/${ALEX_ID}/education/${EDUCATION_ID}`, "DELETE")
  expect(educationDeletes).toHaveLength(1)
  expect(bodyOf<{ rowVersion: string }>(educationDeletes[0]).rowVersion).toMatch(/^education-rv-/)
  expect(screen.queryByText("University of San Carlos")).toBeNull()
})

it("adds, edits, and removes work experience, eligibility, and training records", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  let profile = within(await openProfileDialog("Manage 201 profile"))
  await profile.findByText("Acme Corp")

  fireEvent.click(profile.getByRole("button", { name: "Add work experience" }))
  const workDialog = await screen.findByRole("dialog", { name: "Add work experience" })
  fill(workDialog, "Employer", "Globex")
  fill(workDialog, "Position or job title", "Business Analyst")
  fill(workDialog, "Start date", "2020-02-01")
  fill(workDialog, "End date", "2020-02-01")
  fill(workDialog, "Responsibilities", "Gather business requirements")
  fireEvent.click(within(workDialog).getByRole("button", { name: "Save work experience" }))
  expect(await screen.findByText("Work experience added.")).toBeTruthy()
  const workPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/work-experiences`, "POST")
  expect(workPosts).toHaveLength(1)
  expect(bodyOf<WorkExperiencePayload>(workPosts[0])).toEqual({
    employer: "Globex", position: "Business Analyst", startDate: "2020-02-01", endDate: "2020-02-01",
    responsibilities: "Gather business requirements",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("Globex")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Edit work experience Acme Corp" }))
  const editWorkDialog = await screen.findByRole("dialog", { name: "Edit work experience" })
  expect((formField(editWorkDialog, "Employer") as HTMLInputElement).value).toBe("Acme Corp")
  fill(editWorkDialog, "End date", "2020-01-31")
  fireEvent.click(within(editWorkDialog).getByRole("button", { name: "Save work experience" }))
  expect(await screen.findByText("Work experience updated.")).toBeTruthy()
  const workPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/work-experiences/${WORK_ID}`, "PUT")
  expect(workPuts).toHaveLength(1)
  expect(bodyOf<WorkExperiencePayload>(workPuts[0])).toEqual({
    employer: "Acme Corp", position: "Software Engineer", startDate: "2015-01-05", endDate: "2020-01-31",
    responsibilities: "Built internal systems", rowVersion: "work-rv",
  })
  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("2015-01-05 – 2020-01-31")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Delete work experience Acme Corp" }))
  const deleteWorkDialog = await screen.findByRole("dialog", { name: "Remove work experience" })
  fireEvent.click(within(deleteWorkDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("work experience at Acme Corp removed.")).toBeTruthy()
  const workDeletes = callsTo(api, `/api/organization/employees/${ALEX_ID}/work-experiences/${WORK_ID}`, "DELETE")
  expect(bodyOf<{ rowVersion: string }>(workDeletes[0]).rowVersion).toMatch(/^work-rv-/)
  expect(screen.queryByText("Acme Corp")).toBeNull()

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(profile.getByRole("button", { name: "Add eligibility" }))
  const eligibilityDialog = await screen.findByRole("dialog", { name: "Add eligibility" })
  fill(eligibilityDialog, "Eligibility type", "Career Service Subprofessional")
  fill(eligibilityDialog, "Rating", "82.00")
  fill(eligibilityDialog, "Examination date", "2015-03-08")
  fireEvent.click(within(eligibilityDialog).getByRole("button", { name: "Save eligibility" }))
  expect(await screen.findByText("Eligibility added.")).toBeTruthy()
  const eligibilityPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/eligibilities`, "POST")
  expect(eligibilityPosts).toHaveLength(1)
  expect(bodyOf<EligibilityPayload>(eligibilityPosts[0])).toEqual({
    eligibilityType: "Career Service Subprofessional", rating: "82.00", examinationDate: "2015-03-08",
    licenseReference: null,
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("Career Service Subprofessional")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Add eligibility" }))
  const invalidEligibilityDialog = await screen.findByRole("dialog", { name: "Add eligibility" })
  fill(invalidEligibilityDialog, "Eligibility type", "Board Examination")
  fill(invalidEligibilityDialog, "Examination date", dayFromToday(1))
  fireEvent.click(within(invalidEligibilityDialog).getByRole("button", { name: "Save eligibility" }))
  expect(await within(invalidEligibilityDialog).findByText(
    "Examination date cannot be in the future.")).toBeTruthy()
  fireEvent.click(within(invalidEligibilityDialog).getByRole("button", { name: "Cancel" }))
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/eligibilities`, "POST")).toHaveLength(1)

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(profile.getByRole("button", { name: "Add training record" }))
  const trainingDialog = await screen.findByRole("dialog", { name: "Add training record" })
  fill(trainingDialog, "Training title", "First Aid")
  fill(trainingDialog, "Training provider", "Philippine Red Cross")
  fill(trainingDialog, "Start date", "2022-01-10")
  fill(trainingDialog, "End date", "2022-01-11")
  fill(trainingDialog, "Training hours", "0")
  fireEvent.click(within(trainingDialog).getByRole("button", { name: "Save training record" }))
  expect(await within(trainingDialog).findByText(
    "Training hours must be greater than 0 and at most 10000.")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/trainings`, "POST")).toHaveLength(0)
  fill(trainingDialog, "Training hours", "8.5")
  fireEvent.click(within(trainingDialog).getByRole("button", { name: "Save training record" }))
  expect(await screen.findByText("Training record added.")).toBeTruthy()
  const trainingPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/trainings`, "POST")
  expect(trainingPosts).toHaveLength(1)
  expect(bodyOf<TrainingPayload>(trainingPosts[0])).toEqual({
    trainingTitle: "First Aid", provider: "Philippine Red Cross", startDate: "2022-01-10",
    endDate: "2022-01-11", trainingHours: 8.5,
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("8.5 hours")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Edit training Leadership Seminar" }))
  const editTrainingDialog = await screen.findByRole("dialog", { name: "Edit training record" })
  expect((formField(editTrainingDialog, "Training hours") as HTMLInputElement).value).toBe("24.5")
  fill(editTrainingDialog, "Training hours", "30")
  fireEvent.click(within(editTrainingDialog).getByRole("button", { name: "Save training record" }))
  expect(await screen.findByText("Training record updated.")).toBeTruthy()
  const trainingPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/trainings/${TRAINING_ID}`, "PUT")
  expect(trainingPuts).toHaveLength(1)
  expect(bodyOf<TrainingPayload>(trainingPuts[0])).toEqual({
    trainingTitle: "Leadership Seminar", provider: "Civil Service Commission", startDate: "2021-05-03",
    endDate: "2021-05-05", trainingHours: 30, rowVersion: "training-rv",
  })
  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("30 hours")).toBeTruthy()
})

it("manages licenses, skills, and references with conflicts and expiration updates", async () => {
  store.dispatch(signedIn(session()))
  const { api } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()
  let profile = within(await openProfileDialog("Manage 201 profile"))
  await profile.findByText("Registered Nurse")

  const futureExpiry = dayFromToday(20)
  fireEvent.click(profile.getByRole("button", { name: "Add license" }))
  const licenseDialog = await screen.findByRole("dialog", { name: "Add license" })
  fill(licenseDialog, "License name or title", "Certified Public Accountant")
  fill(licenseDialog, "License number", "CPA-123456")
  fill(licenseDialog, "Issuing authority", "Professional Regulation Commission")
  fill(licenseDialog, "Issue date", "2021-01-01")
  fill(licenseDialog, "Expiration date", futureExpiry)
  fireEvent.click(within(licenseDialog).getByRole("button", { name: "Save license" }))
  expect(await screen.findByText("License added.")).toBeTruthy()
  const licensePosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/licenses`, "POST")
  expect(licensePosts).toHaveLength(1)
  expect(bodyOf<LicensePayload>(licensePosts[0])).toEqual({
    licenseName: "Certified Public Accountant", licenseNumber: "CPA-123456",
    issuingAuthority: "Professional Regulation Commission", issueDate: "2021-01-01",
    expirationDate: futureExpiry,
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("Certified Public Accountant")).toBeTruthy()
  expect(profile.getByText(
    "License expiration notice: 1 license has expired; 2 licenses are expiring within 30 days.")).toBeTruthy()

  fireEvent.click(profile.getByRole("button", { name: "Add license" }))
  const duplicateLicenseDialog = await screen.findByRole("dialog", { name: "Add license" })
  fill(duplicateLicenseDialog, "License name or title", "Duplicate License")
  fill(duplicateLicenseDialog, "License number", "CPA-123456")
  fill(duplicateLicenseDialog, "Issuing authority", "Professional Regulation Commission")
  fill(duplicateLicenseDialog, "Issue date", "2021-01-01")
  fill(duplicateLicenseDialog, "Expiration date", "2020-12-31")
  fireEvent.click(within(duplicateLicenseDialog).getByRole("button", { name: "Save license" }))
  expect(await within(duplicateLicenseDialog).findByText(
    "Expiration date cannot precede the issue date.")).toBeTruthy()
  fill(duplicateLicenseDialog, "Expiration date", "")
  fireEvent.click(within(duplicateLicenseDialog).getByRole("button", { name: "Save license" }))
  expect(await within(duplicateLicenseDialog).findByText(
    "A license with this number is already recorded for the employee.")).toBeTruthy()
  fireEvent.click(within(duplicateLicenseDialog).getByRole("button", { name: "Cancel" }))

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(profile.getByRole("button", { name: "Add skill" }))
  const skillDialog = await screen.findByRole("dialog", { name: "Add skill" })
  fill(skillDialog, "Skill name", "C#")
  fill(skillDialog, "Category", "Technical")
  fill(skillDialog, "Proficiency", "Expert")
  fireEvent.click(within(skillDialog).getByRole("button", { name: "Save skill" }))
  expect(await within(skillDialog).findByText("This skill is already recorded for the employee.")).toBeTruthy()
  fill(skillDialog, "Skill name", "SQL")
  fill(skillDialog, "Proficiency", "Intermediate")
  fireEvent.click(within(skillDialog).getByRole("button", { name: "Save skill" }))
  expect(await screen.findByText("Skill added.")).toBeTruthy()
  const skillPosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/skills`, "POST")
  expect(skillPosts).toHaveLength(2)
  expect(bodyOf<SkillPayload>(skillPosts[1])).toEqual({
    skillName: "SQL", category: "Technical", proficiency: "Intermediate",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("SQL")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Edit skill C#" }))
  const editSkillDialog = await screen.findByRole("dialog", { name: "Edit skill" })
  expect((formField(editSkillDialog, "Proficiency") as HTMLInputElement).value).toBe("Advanced")
  fill(editSkillDialog, "Proficiency", "Expert")
  fireEvent.click(within(editSkillDialog).getByRole("button", { name: "Save skill" }))
  expect(await screen.findByText("Skill updated.")).toBeTruthy()
  const skillPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/skills/${SKILL_ID}`, "PUT")
  expect(skillPuts).toHaveLength(1)
  expect(bodyOf<SkillPayload>(skillPuts[0])).toEqual({
    skillName: "C#", category: "Technical", proficiency: "Expert", rowVersion: "skill-rv",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("Expert")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Add reference" }))
  const referenceDialog = await screen.findByRole("dialog", { name: "Add reference" })
  fill(referenceDialog, "Reference name", "John Smith")
  fill(referenceDialog, "Relationship", "Colleague")
  fill(referenceDialog, "Contact details", "john@example.com")
  fireEvent.click(within(referenceDialog).getByRole("button", { name: "Save reference" }))
  expect(await screen.findByText("Reference added.")).toBeTruthy()
  const referencePosts = callsTo(api, `/api/organization/employees/${ALEX_ID}/references`, "POST")
  expect(referencePosts).toHaveLength(1)
  expect(bodyOf<ReferencePayload>(referencePosts[0])).toEqual({
    referenceName: "John Smith", relationship: "Colleague", contactDetails: "john@example.com",
  })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  expect(await profile.findByText("John Smith")).toBeTruthy()
  fireEvent.click(profile.getByRole("button", { name: "Delete reference Jane Doe" }))
  const deleteReferenceDialog = await screen.findByRole("dialog", { name: "Remove reference" })
  fireEvent.click(within(deleteReferenceDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("reference Jane Doe removed.")).toBeTruthy()
  const referenceDeletes = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/references/${REFERENCE_ID}`, "DELETE")
  expect(bodyOf<{ rowVersion: string }>(referenceDeletes[0])).toEqual({ rowVersion: "reference-rv" })

  profile = within(await screen.findByRole("dialog", { name: "Employee 201 profile" }))
  fireEvent.click(profile.getByRole("button", { name: "Delete license Registered Nurse" }))
  const deleteLicenseDialog = await screen.findByRole("dialog", { name: "Remove license" })
  fireEvent.click(within(deleteLicenseDialog).getByRole("button", { name: "Remove" }))
  expect(await screen.findByText("license Registered Nurse removed.")).toBeTruthy()
  const licenseDeletes = callsTo(api, `/api/organization/employees/${ALEX_ID}/licenses/${LICENSE_ID}`, "DELETE")
  expect(bodyOf<{ rowVersion: string }>(licenseDeletes[0])).toEqual({ rowVersion: "license-rv" })
  expect(screen.queryByText("Registered Nurse")).toBeNull()
})

it("validates and normalizes professional background forms and payloads", () => {
  const education: EducationFormInput = {
    educationLevel: "College", school: "State University", degree: "", startDate: "2010-06-01", endDate: "",
    honors: "",
  }
  expect(educationFormSchema.safeParse({ ...education, school: " " }).success).toBe(false)
  expect(educationFormSchema.safeParse({ ...education, startDate: "2999-01-01" }).success).toBe(false)
  expect(educationFormSchema.safeParse({ ...education, startDate: "2014-01-01", endDate: "2013-01-01" }).success)
    .toBe(false)
  expect(educationFormSchema.safeParse(education).success).toBe(true)
  expect(toEducationPayload({
    ...education, educationLevel: " College ", school: " State University ", honors: " Cum Laude ",
  }, "erv")).toEqual({
    educationLevel: "College", school: "State University", degree: null, startDate: "2010-06-01", endDate: null,
    honors: "Cum Laude", rowVersion: "erv",
  })
  expect(toEducationPayload(education)).not.toHaveProperty("rowVersion")

  const work: WorkExperienceFormInput = {
    employer: "Acme Corp", position: "Engineer", startDate: "2015-01-05", endDate: "2019-12-31",
    responsibilities: "",
  }
  expect(workExperienceFormSchema.safeParse({ ...work, employer: " " }).success).toBe(false)
  expect(workExperienceFormSchema.safeParse({ ...work, endDate: "2999-01-01" }).success).toBe(false)
  expect(workExperienceFormSchema.safeParse({ ...work, startDate: "2020-01-01", endDate: "2019-12-31" }).success)
    .toBe(false)
  expect(toWorkExperiencePayload({ ...work, employer: " Acme Corp ", responsibilities: " " }, "wrv")).toEqual({
    employer: "Acme Corp", position: "Engineer", startDate: "2015-01-05", endDate: "2019-12-31",
    responsibilities: null, rowVersion: "wrv",
  })

  const eligibility: EligibilityFormInput = {
    eligibilityType: "Career Service Professional", rating: "", examinationDate: "2016-08-14", licenseReference: "",
  }
  expect(eligibilityFormSchema.safeParse({ ...eligibility, eligibilityType: "" }).success).toBe(false)
  expect(eligibilityFormSchema.safeParse({ ...eligibility, examinationDate: "2016-02-30" }).success).toBe(false)
  expect(toEligibilityPayload({ ...eligibility, rating: " 85.50 ", licenseReference: " " }, "elrv")).toEqual({
    eligibilityType: "Career Service Professional", rating: "85.50", examinationDate: "2016-08-14",
    licenseReference: null, rowVersion: "elrv",
  })

  const license: LicenseFormInput = {
    licenseName: "Registered Nurse", licenseNumber: "RN-123456", issuingAuthority: "PRC",
    issueDate: "2020-01-01", expirationDate: "2030-01-01",
  }
  expect(licenseFormSchema.safeParse({ ...license, licenseNumber: " " }).success).toBe(false)
  expect(licenseFormSchema.safeParse({ ...license, issueDate: "2999-01-01" }).success).toBe(false)
  expect(licenseFormSchema.safeParse({ ...license, issueDate: "2024-05-01", expirationDate: "2024-04-30" }).success)
    .toBe(false)
  expect(toLicensePayload({ ...license, licenseName: " Registered Nurse ", expirationDate: "" }, "lrv")).toEqual({
    licenseName: "Registered Nurse", licenseNumber: "RN-123456", issuingAuthority: "PRC",
    issueDate: "2020-01-01", expirationDate: null, rowVersion: "lrv",
  })

  const training: TrainingFormInput = {
    trainingTitle: "Leadership Seminar", provider: "CSC", startDate: "2021-05-03", endDate: "2021-05-05",
    trainingHours: "24.5",
  }
  expect(trainingFormSchema.safeParse({ ...training, trainingHours: "0" }).success).toBe(false)
  expect(trainingFormSchema.safeParse({ ...training, trainingHours: "-2" }).success).toBe(false)
  expect(trainingFormSchema.safeParse({ ...training, trainingHours: "12.345" }).success).toBe(false)
  expect(trainingFormSchema.safeParse({ ...training, trainingHours: "abc" }).success).toBe(false)
  expect(trainingFormSchema.safeParse({ ...training, startDate: "2021-05-05", endDate: "2021-05-03" }).success)
    .toBe(false)
  expect(toTrainingPayload({ ...training, trainingHours: " 24.5 ", endDate: "" }, "trv")).toEqual({
    trainingTitle: "Leadership Seminar", provider: "CSC", startDate: "2021-05-03", endDate: null,
    trainingHours: 24.5, rowVersion: "trv",
  })

  const skill: SkillFormInput = { skillName: "C#", category: "Technical", proficiency: "Advanced" }
  expect(skillFormSchema.safeParse({ ...skill, category: " " }).success).toBe(false)
  expect(toSkillPayload({ ...skill, skillName: " C# ", proficiency: " Advanced " }, "srv")).toEqual({
    skillName: "C#", category: "Technical", proficiency: "Advanced", rowVersion: "srv",
  })

  const reference: ReferenceFormInput = {
    referenceName: "Jane Doe", relationship: "Former Supervisor", contactDetails: "jane@example.com",
  }
  expect(referenceFormSchema.safeParse({ ...reference, contactDetails: " " }).success).toBe(false)
  expect(toReferencePayload({ ...reference, referenceName: " Jane Doe " }, "rrv")).toEqual({
    referenceName: "Jane Doe", relationship: "Former Supervisor", contactDetails: "jane@example.com",
    rowVersion: "rrv",
  })
})

it("validates document type categories, expiration and upload policies", () => {
  const form = {
    code: "MEDICAL",
    name: "Medical Record",
    description: "",
    category: "MEDICAL",
    isRequired: false,
    requiredDepartmentId: "",
    requiredPositionId: "",
    requiredEmploymentTypeId: "",
    requiredEmploymentStatusId: "",
    dueWithinDays: "",
    gracePeriodDays: "0",
    allowsExemption: false,
    requiresExpiration: true,
    expirationReminderDays: "30",
    validityPeriodDays: "365",
    maxFileSizeMb: "2.5",
    allowedExtensions: ".pdf,.jpg",
    isActive: true,
    sortOrder: "2",
  }
  const parsed = documentTypeFormSchema.safeParse(form)
  expect(parsed.success).toBe(true)
  if (parsed.success) {
    expect(toDocumentTypePayload(parsed.data)).toMatchObject({
      category: "MEDICAL",
        dueWithinDays: null,
        gracePeriodDays: 0,
        allowsExemption: false,
      requiresExpiration: true,
      expirationReminderDays: 30,
      validityPeriodDays: 365,
      maxFileSizeBytes: 2_621_440,
      allowedExtensions: ".pdf,.jpg",
    })
  }
  expect(documentTypeFormSchema.safeParse({ ...form, requiresExpiration: false }).success).toBe(false)
  expect(documentTypeFormSchema.safeParse({ ...form, allowedExtensions: ".pdf,.pdf" }).success).toBe(false)

  const policy = {
    allowedExtensions: ".pdf",
    maxFileSizeBytes: 1024,
  }
  expect(validateDocumentFile(new File(["small"], "record.pdf"), policy)).toBeNull()
  expect(validateDocumentFile(new File(["not allowed"], "record.jpg"), policy))
    .toBe("The selected file extension is not allowed for this document type.")
  expect(validateDocumentFile(new File([new Uint8Array(2048)], "record.pdf"), policy))
    .toBe("File size must be at most 0.01 MB.")
})

it("manages Employee 201 personnel documents with validation, progress, preview, versions and document types", async () => {
  store.dispatch(signedIn(session()))
  const { api, state } = installBackend()
  start()
  expect(await screen.findByText(ALEX_NAME)).toBeTruthy()

  const profileDialog = within(await openProfileDialog("Manage 201 profile"))
  expect(await profileDialog.findByText("12 Mabini Street")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/documents`)).toHaveLength(0)
  fireEvent.click(profileDialog.getByRole("tab", { name: "Documents" }))

  expect(await profileDialog.findByText("pds-2026.pdf")).toBeTruthy()
  expect(profileDialog.getByText("Expiring soon")).toBeTruthy()
  expect(callsTo(api, `/api/organization/employees/${ALEX_ID}/documents`, "GET")).toHaveLength(1)
  expect(callsTo(api, "/api/organization/document-types", "GET")).toHaveLength(1)
  const expirationReminders = profileDialog.getByRole("region", { name: "Expiration reminders" })
  fireEvent.click(within(expirationReminders).getByRole("button", { name: "Expiring soon (1)" }))
  expect(profileDialog.getByText("pds-2026.pdf")).toBeTruthy()
  fireEvent.click(within(expirationReminders).getByRole("button", { name: "Expired (0)" }))
  expect(await profileDialog.findByText("No documents match this expiration filter.")).toBeTruthy()
  fireEvent.click(within(expirationReminders).getByRole("button", { name: "All files (1)" }))

  // Version history lists every stored version with its own preview and download actions.
  fireEvent.click(profileDialog.getByRole("button", { name: "Version history for pds-2026.pdf" }))
  expect(await profileDialog.findByText("Version 1")).toBeTruthy()
  expect(profileDialog.getByText("Current")).toBeTruthy()
  const createObjectURL = vi.fn(() => "blob:document-preview")
  const revokeObjectURL = vi.fn()
  Object.defineProperty(URL, "createObjectURL", { value: createObjectURL, configurable: true })
  Object.defineProperty(URL, "revokeObjectURL", { value: revokeObjectURL, configurable: true })
  fireEvent.click(profileDialog.getByRole("button", { name: "Preview version 1 of pds-2026.pdf" }))
  const previewFrame = await profileDialog.findByTitle("Preview of pds-2025.pdf") as HTMLIFrameElement
  expect(previewFrame.getAttribute("src")).toBe("blob:document-preview")
  expect(callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${DOCUMENT_PDS_ID}/versions/${DOCUMENT_VERSION_V1_ID}/content`,
    "GET")).toHaveLength(1)
  fireEvent.click(profileDialog.getByRole("button", { name: "Close preview" }))
  expect(revokeObjectURL).toHaveBeenCalledWith("blob:document-preview")

  // Upload rejects unsupported files on the client, then shows progress for a valid PDF.
  fireEvent.click(profileDialog.getByRole("button", { name: "Upload document" }))
  const uploadForm = await profileDialog.findByRole("form", { name: "Upload document form" })
  const fileInput = formField(uploadForm, "File")
  fireEvent.change(fileInput, {
    target: { files: [new File(["plain text"], "notes.txt", { type: "text/plain" })] },
  })
  expect(await within(uploadForm).findByText(/Only PDF, JPEG, PNG and DOCX files are allowed/)).toBeTruthy()
  expect((within(uploadForm).getByRole("button", { name: "Upload file" }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.change(fileInput, {
    target: { files: [new File(["%PDF-1.4"], "appointment.pdf", { type: "application/pdf" })] },
  })
  expect(within(uploadForm).queryByText(/Only PDF, JPEG, PNG and DOCX files are allowed/)).toBeNull()
  fireEvent.change(formField(uploadForm, "Document type"), { target: { value: DOCUMENT_TYPE_PDS } })

  const uploads: FormData[] = []
  let progressPending: ((event: ProgressEvent) => void) | null = null
  let completePending: ((body: unknown, status?: number) => void) | null = null
  class FakeXhr {
    upload: { onprogress?: (event: ProgressEvent) => void } = {}
    withCredentials = false
    status = 200
    statusText = "OK"
    responseText = ""
    onload?: () => void
    onerror?: () => void
    onabort?: () => void
    open() { /* captured by the mock */ }
    setRequestHeader() { /* captured by the mock */ }
    getResponseHeader() { return "application/json" }
    abort() { /* not used in this test */ }
    send(form: FormData) {
      uploads.push(form)
      progressPending = event => { this.upload.onprogress?.(event) }
      completePending = (body, status = 200) => {
        this.status = status
        this.responseText = JSON.stringify(body)
        this.onload?.()
      }
    }
  }
  vi.stubGlobal("XMLHttpRequest", FakeXhr)
  fireEvent.click(within(uploadForm).getByRole("button", { name: "Upload file" }))
  await waitFor(() => expect(completePending).not.toBeNull())
  expect(uploads).toHaveLength(1)
  expect(uploads[0].get("documentTypeId")).toBe(DOCUMENT_TYPE_PDS)
  expect((uploads[0].get("file") as File).name).toBe("appointment.pdf")
  progressPending!({ lengthComputable: true, loaded: 50, total: 100 } as ProgressEvent)
  expect(await within(uploadForm).findByText("Uploading document: 50%")).toBeTruthy()
  const uploadedVersionId = "90000000-0000-0000-0000-000000000004"
  const uploadedDocument: EmployeeDocument = {
    id: "90000000-0000-0000-0000-000000000005", employeeId: ALEX_ID,
    documentTypeId: DOCUMENT_TYPE_PDS, documentTypeCode: "PDS", documentTypeName: "Personal Data Sheet",
    originalFileName: "appointment.pdf", contentType: "application/pdf", fileSize: 16,
    uploadedByUserId: ACTOR_ID, uploadedAtUtc: "2026-12-26T02:00:00Z", expirationDate: null,
    verificationStatus: "Pending",
    verificationHistory: [{
      status: "Pending", action: "Submitted", reason: null, actorUserId: ACTOR_ID,
      occurredAtUtc: "2026-12-26T02:00:00Z",
    }],
    status: "Active", isExpired: false, isExpiringSoon: false, versionCount: 1,
    currentVersionId: uploadedVersionId, versions: [{
      id: uploadedVersionId, versionNumber: 1, originalFileName: "appointment.pdf",
      contentType: "application/pdf", fileSize: 16, uploadedByUserId: ACTOR_ID,
      uploadedAtUtc: "2026-12-26T02:00:00Z", createdAtUtc: "2026-12-26T02:00:00Z",
    }], createdAtUtc: "2026-12-26T02:00:00Z", updatedAtUtc: null, rowVersion: "doc-uploaded-rv",
  }
  state.documents.get(ALEX_ID)!.push(uploadedDocument)
  state.documentTypes[0].documentCount += 1
  completePending!(uploadedDocument)
  expect(await profileDialog.findByText("Document uploaded.")).toBeTruthy()
  expect(await profileDialog.findByText("appointment.pdf")).toBeTruthy()

  // Verification is a separate, permission-gated decision with a required reason on rejection.
  fireEvent.click(profileDialog.getByRole("button", { name: "Review" }))
  fireEvent.change(profileDialog.getByRole("combobox"), { target: { value: "Rejected" } })
  expect((profileDialog.getByRole("button", { name: "Save decision" }) as HTMLButtonElement).disabled).toBe(true)
  fireEvent.change(profileDialog.getByRole("textbox", { name: "Reason" }), { target: { value: "Unreadable copy" } })
  fireEvent.click(profileDialog.getByRole("button", { name: "Save decision" }))
  await waitFor(() => expect(callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${uploadedDocument.id}/verification`, "POST")).toHaveLength(1))
  expect(bodyOf<{ decision: string; reason: string; rowVersion: string }>(callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${uploadedDocument.id}/verification`, "POST")[0])).toEqual({
    decision: "Rejected", reason: "Unreadable copy", rowVersion: "doc-uploaded-rv",
  })
  expect(await profileDialog.findByText("Document rejected.")).toBeTruthy()

  // Archive and restore send row-versioned status requests.
  fireEvent.click(profileDialog.getByRole("button", { name: "Archive pds-2026.pdf" }))
  await waitFor(() => expect(callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${DOCUMENT_PDS_ID}/status`, "PUT")).toHaveLength(1))
  expect(bodyOf<{ status: string; rowVersion: string }>(callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${DOCUMENT_PDS_ID}/status`, "PUT")[0])).toEqual({
    status: "Archived", rowVersion: "doc-rv",
  })
  expect(await profileDialog.findByText("Document archived.")).toBeTruthy()
  fireEvent.click(await profileDialog.findByRole("button", { name: "Restore pds-2026.pdf" }))
  expect(await profileDialog.findByText("Document restored.")).toBeTruthy()

  // Metadata editing updates type and expiration; records can be archived but not destroyed.
  fireEvent.click(profileDialog.getByRole("button", { name: "Edit metadata for appointment.pdf" }))
  const metadataForm = await profileDialog.findByRole("form", { name: "Edit document metadata form" })
  fill(metadataForm, "Issue date", "2026-12-01")
  fill(metadataForm, "Issuing authority", "Civil Registrar")
  fill(metadataForm, "Expiration date", "2030-12-31")
  fill(metadataForm, "Remarks", "Verified copy")
  fireEvent.click(within(metadataForm).getByRole("button", { name: "Save document details" }))
  expect(await profileDialog.findByText("Document details updated.")).toBeTruthy()
  const metadataPuts = callsTo(api, `/api/organization/employees/${ALEX_ID}/documents/${uploadedDocument.id}`, "PUT")
  expect(metadataPuts).toHaveLength(1)
  expect(bodyOf<{
    documentTypeId: string
    issueDate: string | null
    issuingAuthority: string | null
    expirationDate: string | null
    remarks: string | null
    rowVersion: string
  }>(metadataPuts[0])).toEqual({
    documentTypeId: DOCUMENT_TYPE_PDS, issueDate: "2026-12-01", issuingAuthority: "Civil Registrar",
    expirationDate: "2030-12-31", remarks: "Verified copy", rowVersion: "document-review-rv-1",
  })
  expect(await profileDialog.findByText(/Expires 2030-12-31/)).toBeTruthy()

  expect(profileDialog.queryByRole("button", { name: "Delete appointment.pdf" })).toBeNull()
  fireEvent.click(profileDialog.getByRole("button", { name: "Archive appointment.pdf" }))
  expect(await profileDialog.findByText("Document archived.")).toBeTruthy()
  const uploadedStatus = callsTo(api,
    `/api/organization/employees/${ALEX_ID}/documents/${uploadedDocument.id}/status`, "PUT")
  expect(uploadedStatus).toHaveLength(1)
  const archiveBody = bodyOf<{ status: string; rowVersion: string }>(uploadedStatus[0])
  expect(archiveBody.status).toBe("Archived")
  expect(archiveBody.rowVersion).toMatch(/^document-rv-/)
  expect(await profileDialog.findByText("appointment.pdf")).toBeTruthy()

  // Configurable document types can be added and validated for duplicates.
  fireEvent.click(profileDialog.getByRole("button", { name: "Manage document types" }))
  const typesPanel = await profileDialog.findByRole("region", { name: "Document type management" })
  expect(within(typesPanel).getByText("Personal Data Sheet")).toBeTruthy()
  fireEvent.click(within(typesPanel).getByRole("button", { name: "Add document type" }))
  const typeForm = within(typesPanel).getByRole("form", { name: "Document type form" })
  fill(typeForm, "Document type code", "MEDICAL")
  fill(typeForm, "Document type name", "Medical Record")
  fill(typeForm, "Document type description", "Annual medical examination")
  fill(typeForm, "Sort order", "2")
  fireEvent.change(formField(typeForm, "Document category"), { target: { value: "MEDICAL" } })
  fireEvent.click(within(typeForm).getByLabelText("Expiration date required"))
  fill(typeForm, "Default validity (days)", "365")
  fill(typeForm, "Expiration reminder (days before expiry)", "14")
  fill(typeForm, "Maximum file size (MB)", "2.5")
  fill(typeForm, "Allowed extensions", ".pdf,.jpg")
  fireEvent.click(within(typeForm).getByRole("button", { name: "Save document type" }))
  expect(await profileDialog.findByText("Medical Record")).toBeTruthy()
  const typePosts = callsTo(api, "/api/organization/document-types", "POST")
  expect(typePosts).toHaveLength(1)
  expect(bodyOf<{
    code: string; name: string; description: string | null; category: string; isRequired: boolean;
    allowsEmployeeSelfService: boolean;
    requiredDepartmentId: string | null; requiredPositionId: string | null;
    requiredEmploymentTypeId: string | null; requiredEmploymentStatusId: string | null;
    dueWithinDays: number | null; gracePeriodDays: number; allowsExemption: boolean;
    requiresExpiration: boolean; validityPeriodDays: number | null; maxFileSizeBytes: number | null;
    expirationReminderDays: number;
    allowedExtensions: string; isActive: boolean; sortOrder: number
  }>(typePosts[0])).toEqual({
    code: "MEDICAL", name: "Medical Record", description: "Annual medical examination",
    category: "MEDICAL", isRequired: false, allowsEmployeeSelfService: false,
    requiredDepartmentId: null, requiredPositionId: null, requiredEmploymentTypeId: null,
    requiredEmploymentStatusId: null, dueWithinDays: null, gracePeriodDays: 0, allowsExemption: false,
    requiresExpiration: true, expirationReminderDays: 14, validityPeriodDays: 365,
    maxFileSizeBytes: 2621440, allowedExtensions: ".pdf,.jpg", isActive: true, sortOrder: 2,
  })

  const medicalType = state.documentTypes.find(type => type.code === "MEDICAL")!
  const medicalDocument: EmployeeDocument = {
    ...uploadedDocument,
    id: "90000000-0000-0000-0000-000000000020",
    documentTypeId: medicalType.id,
    documentTypeCode: medicalType.code,
    documentTypeName: medicalType.name,
    originalFileName: "medical.pdf",
    issueDate: "2026-12-01",
    expirationDate: "2027-12-01",
    currentVersionId: "90000000-0000-0000-0000-000000000021",
    versions: [{
      ...uploadedDocument.versions[0],
      id: "90000000-0000-0000-0000-000000000021",
      originalFileName: "medical.pdf",
    }],
  }
  state.documents.get(ALEX_ID)!.push(medicalDocument)
  fireEvent.click(profileDialog.getByRole("button", { name: "Upload document" }))
  const policyUploadForm = await profileDialog.findByRole("form", { name: "Upload document form" })
  fireEvent.change(formField(policyUploadForm, "Document type"), { target: { value: medicalType.id } })
  fireEvent.change(formField(policyUploadForm, "Issue date"), { target: { value: "2026-12-01" } })
  fireEvent.change(formField(policyUploadForm, "File"), {
    target: { files: [new File(["%PDF-1.4"], "medical.pdf", { type: "application/pdf" })] },
  })
  fireEvent.click(within(policyUploadForm).getByRole("button", { name: "Upload file" }))
  await waitFor(() => expect(uploads).toHaveLength(2))
  expect(uploads[1].get("expirationDate")).toBeNull()
  completePending!(medicalDocument)
  expect(await profileDialog.findByText("Document uploaded.")).toBeTruthy()

  fireEvent.click(profileDialog.getByRole("button", { name: "Upload document" }))
  const duplicateForm = await profileDialog.findByRole("form", { name: "Upload document form" })
  fireEvent.change(formField(duplicateForm, "Document type"), { target: { value: medicalType.id } })
  fireEvent.change(formField(duplicateForm, "Issue date"), { target: { value: "2026-12-01" } })
  fireEvent.change(formField(duplicateForm, "File"), {
    target: { files: [new File(["%PDF-1.4"], "medical.pdf", { type: "application/pdf" })] },
  })
  fireEvent.click(within(duplicateForm).getByRole("button", { name: "Upload file" }))
  await waitFor(() => expect(uploads).toHaveLength(3))
  completePending!({
    message: "An identical file already exists for this employee and document type. Confirm to add another copy.",
  }, 400)
  expect(await within(duplicateForm).findByText(/Submit again to confirm a separate record/)).toBeTruthy()
  fireEvent.click(within(duplicateForm).getByRole("button", { name: "Upload separate copy" }))
  await waitFor(() => expect(uploads).toHaveLength(4))
  expect(uploads[3].get("allowDuplicate")).toBe("true")
  completePending!({ ...medicalDocument, id: "90000000-0000-0000-0000-000000000022" })
  expect(await profileDialog.findByText("Document uploaded.")).toBeTruthy()
})
