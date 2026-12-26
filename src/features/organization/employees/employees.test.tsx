import { afterEach, expect, it, vi } from "vitest"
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
import {
  addressFormSchema,
  contactInformationFormSchema,
  emergencyContactFormSchema,
  familyMemberFormSchema,
  governmentIdentificationFormSchema,
  personalInformationFormSchema,
  toAddressPayload,
  toContactInformationPayload,
  toEmergencyContactPayload,
  toFamilyMemberPayload,
  toGovernmentIdentificationPayload,
  toPersonalInformationPayload,
  type AddressFormInput,
  type AddressPayload,
  type ContactInformationFormInput,
  type ContactInformationPayload,
  type EmergencyContactFormInput,
  type EmergencyContactPayload,
  type EmployeeProfile,
  type FamilyMemberFormInput,
  type FamilyMemberPayload,
  type GovernmentIdentificationFormInput,
  type GovernmentIdentificationPayload,
  type PersonalInformationFormInput,
  type PersonalInformationPayload,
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
  "departments.read", "positions.read", "employment.read",
]

const ADDRESS_ID = "70000000-0000-0000-0000-000000000001"
const EMERGENCY_ID = "70000000-0000-0000-0000-000000000002"
const FAMILY_ID = "70000000-0000-0000-0000-000000000003"
const GOVERNMENT_ID = "70000000-0000-0000-0000-000000000004"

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
      governmentIdentifications: [],
    }
    state.profiles.set(employeeId, created)
    return created
  }
  const presentProfile = (employeeId: string): EmployeeProfile => {
    const profile = profileFor(employeeId)
    const employee = state.employees.find(item => item.id === employeeId)
    return {
      ...profile,
      isArchived: employee?.isArchived ?? false,
      identifiersMasked: !hasIdentifiers,
      governmentIdentifications: profile.governmentIdentifications.map(item => ({
        ...item,
        isMasked: !hasIdentifiers,
        number: hasIdentifiers ? item.number : `****${item.number.slice(-4)}`,
      })),
    }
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
            employee.lastName, employee.nameSuffix, employee.preferredName]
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
      /^\/api\/organization\/employees\/([^/]+)\/(profile|personal-information|contact-information|addresses|emergency-contacts|family-members|government-identifications)(?:\/([^/]+))?$/,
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
  vi.stubGlobal("fetch", api)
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
  expect(screen.getByText("EMP-001 · Human Resources · HR Officer · Permanent · Active · Location: Head Office")).toBeTruthy()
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

  fireEvent.click(await screen.findByRole("button", { name: `Edit ${ALEX_NAME}` }))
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

  fireEvent.click(screen.getByRole("button", { name: `Archive ${ALEX_NAME}` }))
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
  expect(screen.queryByRole("button", { name: `Edit ${ALEX_NAME}` })).toBeNull()
  expect(screen.queryByRole("button", { name: `Archive ${ALEX_NAME}` })).toBeNull()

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
  expect(api.mock.calls.every(([, init]) =>
    (((init as RequestInit | undefined)?.method ?? "GET").toUpperCase() === "GET"))).toBe(true)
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
  expect(profile.queryByRole("button", { name: /Add personal information|Add address|Add emergency contact/ })).toBeNull()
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
