import { z } from "zod"

export const SEX_OPTIONS = [
  { value: "M", label: "Male" },
  { value: "F", label: "Female" },
]

export const CIVIL_STATUS_OPTIONS = [
  { value: "S", label: "Single" },
  { value: "M", label: "Married" },
  { value: "W", label: "Widowed" },
  { value: "D", label: "Divorced" },
  { value: "SEP", label: "Separated" },
  { value: "A", label: "Annulled" },
]

export const BLOOD_TYPE_OPTIONS = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"]
  .map(value => ({ value, label: value }))

export const ADDRESS_TYPE_OPTIONS = ["Residential", "Permanent", "Mailing"]
  .map(value => ({ value, label: value }))

export const FAMILY_RELATIONSHIP_OPTIONS = ["Spouse", "Parent", "Child", "Sibling", "Other"]
  .map(value => ({ value, label: value }))

export const GOVERNMENT_ID_TYPE_OPTIONS = ["GSIS", "SSS", "PhilHealth", "Pag-IBIG", "TIN", "Other"]
  .map(value => ({ value, label: value }))

export function optionLabel(options: { value: string; label: string }[], value?: string | null): string {
  if (!value) return "—"
  return options.find(option => option.value === value)?.label ?? value
}

const auditFields = {
  createdAtUtc: z.string(),
  updatedAtUtc: z.string().nullable().optional(),
  createdByUserId: z.string().nullable().optional(),
  updatedByUserId: z.string().nullable().optional(),
  rowVersion: z.string().default(""),
}

export const employeePersonalInformationSchema = z.object({
  birthDate: z.string(),
  birthPlace: z.string().nullable().optional(),
  sexCode: z.string(),
  civilStatusCode: z.string().nullable().optional(),
  citizenship: z.string().nullable().optional(),
  bloodType: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeePersonalInformation = z.infer<typeof employeePersonalInformationSchema>

export const employeeContactInformationSchema = z.object({
  personalEmail: z.string().nullable().optional(),
  mobileNumber: z.string().nullable().optional(),
  telephoneNumber: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeContactInformation = z.infer<typeof employeeContactInformationSchema>

export const employeeAddressSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  addressType: z.string(),
  addressLine1: z.string(),
  addressLine2: z.string().nullable().optional(),
  barangay: z.string().nullable().optional(),
  city: z.string(),
  province: z.string(),
  postalCode: z.string().nullable().optional(),
  country: z.string(),
  ...auditFields,
})
export type EmployeeAddress = z.infer<typeof employeeAddressSchema>

export const employeeEmergencyContactSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  relationship: z.string(),
  contactNumber: z.string(),
  address: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeEmergencyContact = z.infer<typeof employeeEmergencyContactSchema>

export const employeeFamilyMemberSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  fullName: z.string(),
  relationship: z.string(),
  dateOfBirth: z.string().nullable().optional(),
  sexCode: z.string().nullable().optional(),
  occupation: z.string().nullable().optional(),
  employer: z.string().nullable().optional(),
  contactNumber: z.string().nullable().optional(),
  isDependent: z.boolean().default(false),
  ...auditFields,
})
export type EmployeeFamilyMember = z.infer<typeof employeeFamilyMemberSchema>

export const employeeGovernmentIdentificationSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  idType: z.string(),
  number: z.string(),
  isMasked: z.boolean().default(false),
  issueDate: z.string().nullable().optional(),
  expiryDate: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeGovernmentIdentification = z.infer<typeof employeeGovernmentIdentificationSchema>

export const employeeEducationSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  educationLevel: z.string(),
  school: z.string(),
  degree: z.string().nullable().optional(),
  startDate: z.string(),
  endDate: z.string().nullable().optional(),
  honors: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeEducation = z.infer<typeof employeeEducationSchema>

export const employeeWorkExperienceSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  employer: z.string(),
  position: z.string(),
  startDate: z.string(),
  endDate: z.string().nullable().optional(),
  responsibilities: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeWorkExperience = z.infer<typeof employeeWorkExperienceSchema>

export const employeeEligibilitySchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  eligibilityType: z.string(),
  rating: z.string().nullable().optional(),
  examinationDate: z.string(),
  licenseReference: z.string().nullable().optional(),
  ...auditFields,
})
export type EmployeeEligibility = z.infer<typeof employeeEligibilitySchema>

export const employeeLicenseSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  licenseName: z.string(),
  licenseNumber: z.string(),
  issuingAuthority: z.string(),
  issueDate: z.string(),
  expirationDate: z.string().nullable().optional(),
  isExpired: z.boolean().default(false),
  isExpiringSoon: z.boolean().default(false),
  ...auditFields,
})
export type EmployeeLicense = z.infer<typeof employeeLicenseSchema>

export const employeeTrainingSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  trainingTitle: z.string(),
  provider: z.string(),
  startDate: z.string(),
  endDate: z.string().nullable().optional(),
  trainingHours: z.number(),
  ...auditFields,
})
export type EmployeeTraining = z.infer<typeof employeeTrainingSchema>

export const employeeSkillSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  skillName: z.string(),
  category: z.string(),
  proficiency: z.string(),
  ...auditFields,
})
export type EmployeeSkill = z.infer<typeof employeeSkillSchema>

export const employeeReferenceSchema = z.object({
  id: z.string(),
  employeeId: z.string(),
  referenceName: z.string(),
  relationship: z.string(),
  contactDetails: z.string(),
  ...auditFields,
})
export type EmployeeReference = z.infer<typeof employeeReferenceSchema>

export const employeeProfileSchema = z.object({
  employeeId: z.string(),
  isArchived: z.boolean().default(false),
  identifiersMasked: z.boolean().default(false),
  personalInformation: employeePersonalInformationSchema.nullable().optional(),
  contactInformation: employeeContactInformationSchema.nullable().optional(),
  addresses: z.array(employeeAddressSchema).default([]),
  emergencyContacts: z.array(employeeEmergencyContactSchema).default([]),
  familyMembers: z.array(employeeFamilyMemberSchema).default([]),
  governmentIdentifications: z.array(employeeGovernmentIdentificationSchema).default([]),
  education: z.array(employeeEducationSchema).default([]),
  workExperiences: z.array(employeeWorkExperienceSchema).default([]),
  eligibilities: z.array(employeeEligibilitySchema).default([]),
  licenses: z.array(employeeLicenseSchema).default([]),
  trainings: z.array(employeeTrainingSchema).default([]),
  skills: z.array(employeeSkillSchema).default([]),
  references: z.array(employeeReferenceSchema).default([]),
})
export type EmployeeProfile = z.infer<typeof employeeProfileSchema>

const dateOnlyPattern = /^\d{4}-\d{2}-\d{2}$/
const phonePattern = /^[0-9+()\-.\s]{5,30}$/
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

function isValidDateOnly(value: string): boolean {
  if (!dateOnlyPattern.test(value)) return false
  const [year, month, day] = value.split("-").map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  return date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
}

function todayDateOnly(): string {
  return new Date().toISOString().slice(0, 10)
}

const optionalDate = z.string().trim()
  .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")

const optionalPhone = (label: string) => z.string().trim()
  .max(30, "Use 30 characters or fewer.")
  .refine(value => value.length === 0 || phonePattern.test(value), `Enter a valid ${label}.`)

export const personalInformationFormSchema = z.object({
  birthDate: z.string().trim()
    .min(1, "Enter the birth date.")
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")
    .refine(value => !isValidDateOnly(value) || value <= todayDateOnly(), "Birth date cannot be in the future."),
  birthPlace: z.string().trim().max(200, "Use 200 characters or fewer."),
  sexCode: z.string().trim().refine((value: string): boolean => value === "M" || value === "F", "Select a sex."),
  civilStatusCode: z.string().trim().refine(
    value => value === "" || CIVIL_STATUS_OPTIONS.some(option => option.value === value),
    "Select a valid civil status.",
  ),
  citizenship: z.string().trim().max(3, "Use 3 characters or fewer.")
    .refine(value => value.length === 0 || /^[A-Za-z]{3}$/.test(value), "Enter a 3-letter country code."),
  bloodType: z.string().trim().refine(
    value => value === "" || BLOOD_TYPE_OPTIONS.some(option => option.value === value),
    "Select a valid blood type.",
  ),
})
export type PersonalInformationFormInput = z.infer<typeof personalInformationFormSchema>

export const contactInformationFormSchema = z.object({
  personalEmail: z.string().trim().max(254, "Use 254 characters or fewer.")
    .refine(value => value.length === 0 || emailPattern.test(value), "Enter a valid personal email address."),
  mobileNumber: optionalPhone("mobile number"),
  telephoneNumber: optionalPhone("telephone number"),
}).superRefine((value, context) => {
  if (!value.personalEmail && !value.mobileNumber && !value.telephoneNumber) {
    context.addIssue({
      code: "custom", path: ["personalEmail"], message: "Enter at least one personal contact detail.",
    })
  }
})
export type ContactInformationFormInput = z.infer<typeof contactInformationFormSchema>

export const addressFormSchema = z.object({
  addressType: z.string().trim().refine(
    value => ADDRESS_TYPE_OPTIONS.some(option => option.value === value), "Select an address type.",
  ),
  addressLine1: z.string().trim().min(1, "Enter address line 1.").max(200, "Use 200 characters or fewer."),
  addressLine2: z.string().trim().max(200, "Use 200 characters or fewer."),
  barangay: z.string().trim().max(100, "Use 100 characters or fewer."),
  city: z.string().trim().min(1, "Enter the city or municipality.").max(100, "Use 100 characters or fewer."),
  province: z.string().trim().min(1, "Enter the province.").max(100, "Use 100 characters or fewer."),
  postalCode: z.string().trim().max(10, "Use 10 characters or fewer.")
    .refine(value => value.length === 0 || /^[0-9]{3,10}$/.test(value), "Enter 3 to 10 digits."),
  country: z.string().trim().max(100, "Use 100 characters or fewer."),
})
export type AddressFormInput = z.infer<typeof addressFormSchema>

export const emergencyContactFormSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the contact name.").max(200, "Use 200 characters or fewer."),
  relationship: z.string().trim().min(1, "Enter the relationship.").max(100, "Use 100 characters or fewer."),
  contactNumber: z.string().trim().min(1, "Enter the contact number.").max(30, "Use 30 characters or fewer.")
    .refine(value => value.length === 0 || phonePattern.test(value), "Enter a valid contact number."),
  address: z.string().trim().max(500, "Use 500 characters or fewer."),
})
export type EmergencyContactFormInput = z.infer<typeof emergencyContactFormSchema>

export const familyMemberFormSchema = z.object({
  fullName: z.string().trim().min(1, "Enter the family member's name.").max(200, "Use 200 characters or fewer."),
  relationship: z.string().trim().refine(
    value => FAMILY_RELATIONSHIP_OPTIONS.some(option => option.value === value), "Select a relationship.",
  ),
  dateOfBirth: optionalDate.refine(
    value => !isValidDateOnly(value) || value <= todayDateOnly(), "Date of birth cannot be in the future.",
  ),
  sexCode: z.string().trim().refine(
    value => value === "" || SEX_OPTIONS.some(option => option.value === value), "Select a sex.",
  ),
  occupation: z.string().trim().max(100, "Use 100 characters or fewer."),
  employer: z.string().trim().max(200, "Use 200 characters or fewer."),
  contactNumber: optionalPhone("contact number"),
  isDependent: z.boolean(),
})
export type FamilyMemberFormInput = z.infer<typeof familyMemberFormSchema>

const officialIdRules: Record<string, { max: number; message: string }> = {
  GSIS: { max: 11, message: "GSIS number must contain 11 digits." },
  SSS: { max: 10, message: "SSS number must contain 10 digits." },
  PhilHealth: { max: 12, message: "PhilHealth number must contain 12 digits." },
  "Pag-IBIG": { max: 12, message: "Pag-IBIG number must contain 12 digits." },
  TIN: { max: 12, message: "TIN number must contain 9 or 12 digits." },
}

export const governmentIdentificationFormSchema = z.object({
  idType: z.string().trim().refine(
    value => GOVERNMENT_ID_TYPE_OPTIONS.some(option => option.value === value),
    "Select an identification type.",
  ),
  number: z.string().trim().min(1, "Enter the identification number.").max(30, "Use 30 characters or fewer."),
  issueDate: optionalDate,
  expiryDate: optionalDate,
}).superRefine((value, context) => {
  const compact = value.number.replace(/[\s-]/g, "")
  if (value.idType === "Other") {
    if (!/^[A-Za-z0-9][A-Za-z0-9 -]{2,29}$/.test(value.number)) {
      context.addIssue({
        code: "custom", path: ["number"],
        message: "Other identification number must contain 3 to 30 letters, digits, spaces or hyphens.",
      })
    }
  } else if (value.idType && officialIdRules[value.idType]) {
    const rule = officialIdRules[value.idType]
    const digitsValid = value.idType === "TIN"
      ? /^[0-9]{9}$/.test(compact) || /^[0-9]{12}$/.test(compact)
      : new RegExp(`^[0-9]{${rule.max}}$`).test(compact)
    if (!digitsValid) {
      context.addIssue({ code: "custom", path: ["number"], message: rule.message })
    }
  }
  if (isValidDateOnly(value.issueDate) && isValidDateOnly(value.expiryDate) &&
      value.expiryDate < value.issueDate) {
    context.addIssue({
      code: "custom", path: ["expiryDate"], message: "Expiry date cannot precede the issue date.",
    })
  }
})
export type GovernmentIdentificationFormInput = z.infer<typeof governmentIdentificationFormSchema>

function requiredPastDate(missingMessage: string, futureMessage: string) {
  return z.string().trim()
    .min(1, missingMessage)
    .refine(value => value.length === 0 || isValidDateOnly(value), "Enter a valid date.")
    .refine(value => !isValidDateOnly(value) || value <= todayDateOnly(), futureMessage)
}

function optionalPastDate(futureMessage: string) {
  return optionalDate
    .refine(value => !isValidDateOnly(value) || value <= todayDateOnly(), futureMessage)
}

function validatePeriod(
  value: { startDate: string; endDate: string },
  context: z.RefinementCtx,
  message: string,
) {
  if (isValidDateOnly(value.startDate) && isValidDateOnly(value.endDate) && value.endDate < value.startDate) {
    context.addIssue({ code: "custom", path: ["endDate"], message })
  }
}

export const educationFormSchema = z.object({
  educationLevel: z.string().trim().min(1, "Enter the education level.").max(100, "Use 100 characters or fewer."),
  school: z.string().trim().min(1, "Enter the school or institution.").max(200, "Use 200 characters or fewer."),
  degree: z.string().trim().max(200, "Use 200 characters or fewer."),
  startDate: requiredPastDate("Enter the start date.", "Start date cannot be in the future."),
  endDate: optionalPastDate("End date cannot be in the future."),
  honors: z.string().trim().max(200, "Use 200 characters or fewer."),
}).superRefine((value, context) => validatePeriod(value, context, "End date cannot precede the start date."))
export type EducationFormInput = z.infer<typeof educationFormSchema>

export const workExperienceFormSchema = z.object({
  employer: z.string().trim().min(1, "Enter the employer.").max(200, "Use 200 characters or fewer."),
  position: z.string().trim().min(1, "Enter the position or job title.").max(200, "Use 200 characters or fewer."),
  startDate: requiredPastDate("Enter the start date.", "Start date cannot be in the future."),
  endDate: optionalPastDate("End date cannot be in the future."),
  responsibilities: z.string().trim().max(2000, "Use 2000 characters or fewer."),
}).superRefine((value, context) => validatePeriod(value, context, "End date cannot precede the start date."))
export type WorkExperienceFormInput = z.infer<typeof workExperienceFormSchema>

export const eligibilityFormSchema = z.object({
  eligibilityType: z.string().trim().min(1, "Enter the eligibility type.").max(200, "Use 200 characters or fewer."),
  rating: z.string().trim().max(50, "Use 50 characters or fewer."),
  examinationDate: requiredPastDate("Enter the examination date.", "Examination date cannot be in the future."),
  licenseReference: z.string().trim().max(100, "Use 100 characters or fewer."),
})
export type EligibilityFormInput = z.infer<typeof eligibilityFormSchema>

export const licenseFormSchema = z.object({
  licenseName: z.string().trim().min(1, "Enter the license name or title.").max(200, "Use 200 characters or fewer."),
  licenseNumber: z.string().trim().min(1, "Enter the license number.").max(100, "Use 100 characters or fewer."),
  issuingAuthority: z.string().trim().min(1, "Enter the issuing authority.").max(200, "Use 200 characters or fewer."),
  issueDate: requiredPastDate("Enter the issue date.", "Issue date cannot be in the future."),
  expirationDate: optionalDate,
}).superRefine((value, context) => {
  if (isValidDateOnly(value.issueDate) && isValidDateOnly(value.expirationDate) &&
      value.expirationDate < value.issueDate) {
    context.addIssue({
      code: "custom", path: ["expirationDate"], message: "Expiration date cannot precede the issue date.",
    })
  }
})
export type LicenseFormInput = z.infer<typeof licenseFormSchema>

export const trainingFormSchema = z.object({
  trainingTitle: z.string().trim().min(1, "Enter the training title.").max(200, "Use 200 characters or fewer."),
  provider: z.string().trim().min(1, "Enter the training provider.").max(200, "Use 200 characters or fewer."),
  startDate: requiredPastDate("Enter the start date.", "Start date cannot be in the future."),
  endDate: optionalPastDate("End date cannot be in the future."),
  trainingHours: z.string().trim()
    .min(1, "Enter the training hours.")
    .refine(value => /^-?\d+(\.\d{1,2})?$/.test(value), "Enter training hours with up to two decimal places.")
    .refine(value => {
      const hours = Number(value)
      return Number.isFinite(hours) && hours > 0 && hours <= 10000
    }, "Training hours must be greater than 0 and at most 10000."),
}).superRefine((value, context) => validatePeriod(value, context, "End date cannot precede the start date."))
export type TrainingFormInput = z.infer<typeof trainingFormSchema>

export const skillFormSchema = z.object({
  skillName: z.string().trim().min(1, "Enter the skill name.").max(150, "Use 150 characters or fewer."),
  category: z.string().trim().min(1, "Enter the skill category.").max(100, "Use 100 characters or fewer."),
  proficiency: z.string().trim().min(1, "Enter the proficiency level.").max(50, "Use 50 characters or fewer."),
})
export type SkillFormInput = z.infer<typeof skillFormSchema>

export const referenceFormSchema = z.object({
  referenceName: z.string().trim().min(1, "Enter the reference name.").max(200, "Use 200 characters or fewer."),
  relationship: z.string().trim().min(1, "Enter the relationship.").max(100, "Use 100 characters or fewer."),
  contactDetails: z.string().trim().min(1, "Enter the contact details.").max(300, "Use 300 characters or fewer."),
})
export type ReferenceFormInput = z.infer<typeof referenceFormSchema>

const optionalText = (value: string) => value.trim() || null
const trimmed = (value: string) => value.trim()

export type PersonalInformationPayload = {
  birthDate: string
  birthPlace: string | null
  sexCode: string
  civilStatusCode: string | null
  citizenship: string | null
  bloodType: string | null
  rowVersion?: string
}

export function toPersonalInformationPayload(
  values: PersonalInformationFormInput,
  rowVersion?: string,
): PersonalInformationPayload {
  return {
    birthDate: trimmed(values.birthDate),
    birthPlace: optionalText(values.birthPlace),
    sexCode: trimmed(values.sexCode).toUpperCase(),
    civilStatusCode: optionalText(values.civilStatusCode),
    citizenship: optionalText(values.citizenship)?.toUpperCase() ?? null,
    bloodType: optionalText(values.bloodType),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type ContactInformationPayload = {
  personalEmail: string | null
  mobileNumber: string | null
  telephoneNumber: string | null
  rowVersion?: string
}

export function toContactInformationPayload(
  values: ContactInformationFormInput,
  rowVersion?: string,
): ContactInformationPayload {
  return {
    personalEmail: optionalText(values.personalEmail),
    mobileNumber: optionalText(values.mobileNumber),
    telephoneNumber: optionalText(values.telephoneNumber),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type AddressPayload = {
  addressType: string
  addressLine1: string
  addressLine2: string | null
  barangay: string | null
  city: string
  province: string
  postalCode: string | null
  country: string | null
  rowVersion?: string
}

export function toAddressPayload(values: AddressFormInput, rowVersion?: string): AddressPayload {
  return {
    addressType: trimmed(values.addressType),
    addressLine1: trimmed(values.addressLine1),
    addressLine2: optionalText(values.addressLine2),
    barangay: optionalText(values.barangay),
    city: trimmed(values.city),
    province: trimmed(values.province),
    postalCode: optionalText(values.postalCode),
    country: optionalText(values.country),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type EmergencyContactPayload = {
  fullName: string
  relationship: string
  contactNumber: string
  address: string | null
  rowVersion?: string
}

export function toEmergencyContactPayload(
  values: EmergencyContactFormInput,
  rowVersion?: string,
): EmergencyContactPayload {
  return {
    fullName: trimmed(values.fullName),
    relationship: trimmed(values.relationship),
    contactNumber: trimmed(values.contactNumber),
    address: optionalText(values.address),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type FamilyMemberPayload = {
  fullName: string
  relationship: string
  dateOfBirth: string | null
  sexCode: string | null
  occupation: string | null
  employer: string | null
  contactNumber: string | null
  isDependent: boolean
  rowVersion?: string
}

export function toFamilyMemberPayload(
  values: FamilyMemberFormInput,
  rowVersion?: string,
): FamilyMemberPayload {
  return {
    fullName: trimmed(values.fullName),
    relationship: trimmed(values.relationship),
    dateOfBirth: optionalText(values.dateOfBirth),
    sexCode: optionalText(values.sexCode),
    occupation: optionalText(values.occupation),
    employer: optionalText(values.employer),
    contactNumber: optionalText(values.contactNumber),
    isDependent: values.isDependent,
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type GovernmentIdentificationPayload = {
  idType: string
  number: string
  issueDate: string | null
  expiryDate: string | null
  rowVersion?: string
}

export function toGovernmentIdentificationPayload(
  values: GovernmentIdentificationFormInput,
  rowVersion?: string,
): GovernmentIdentificationPayload {
  return {
    idType: trimmed(values.idType),
    number: trimmed(values.number),
    issueDate: optionalText(values.issueDate),
    expiryDate: optionalText(values.expiryDate),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type EducationPayload = {
  educationLevel: string
  school: string
  degree: string | null
  startDate: string
  endDate: string | null
  honors: string | null
  rowVersion?: string
}

export function toEducationPayload(values: EducationFormInput, rowVersion?: string): EducationPayload {
  return {
    educationLevel: trimmed(values.educationLevel),
    school: trimmed(values.school),
    degree: optionalText(values.degree),
    startDate: trimmed(values.startDate),
    endDate: optionalText(values.endDate),
    honors: optionalText(values.honors),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type WorkExperiencePayload = {
  employer: string
  position: string
  startDate: string
  endDate: string | null
  responsibilities: string | null
  rowVersion?: string
}

export function toWorkExperiencePayload(
  values: WorkExperienceFormInput,
  rowVersion?: string,
): WorkExperiencePayload {
  return {
    employer: trimmed(values.employer),
    position: trimmed(values.position),
    startDate: trimmed(values.startDate),
    endDate: optionalText(values.endDate),
    responsibilities: optionalText(values.responsibilities),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type EligibilityPayload = {
  eligibilityType: string
  rating: string | null
  examinationDate: string
  licenseReference: string | null
  rowVersion?: string
}

export function toEligibilityPayload(values: EligibilityFormInput, rowVersion?: string): EligibilityPayload {
  return {
    eligibilityType: trimmed(values.eligibilityType),
    rating: optionalText(values.rating),
    examinationDate: trimmed(values.examinationDate),
    licenseReference: optionalText(values.licenseReference),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type LicensePayload = {
  licenseName: string
  licenseNumber: string
  issuingAuthority: string
  issueDate: string
  expirationDate: string | null
  rowVersion?: string
}

export function toLicensePayload(values: LicenseFormInput, rowVersion?: string): LicensePayload {
  return {
    licenseName: trimmed(values.licenseName),
    licenseNumber: trimmed(values.licenseNumber),
    issuingAuthority: trimmed(values.issuingAuthority),
    issueDate: trimmed(values.issueDate),
    expirationDate: optionalText(values.expirationDate),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type TrainingPayload = {
  trainingTitle: string
  provider: string
  startDate: string
  endDate: string | null
  trainingHours: number
  rowVersion?: string
}

export function toTrainingPayload(values: TrainingFormInput, rowVersion?: string): TrainingPayload {
  return {
    trainingTitle: trimmed(values.trainingTitle),
    provider: trimmed(values.provider),
    startDate: trimmed(values.startDate),
    endDate: optionalText(values.endDate),
    trainingHours: Number(trimmed(values.trainingHours)),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type SkillPayload = {
  skillName: string
  category: string
  proficiency: string
  rowVersion?: string
}

export function toSkillPayload(values: SkillFormInput, rowVersion?: string): SkillPayload {
  return {
    skillName: trimmed(values.skillName),
    category: trimmed(values.category),
    proficiency: trimmed(values.proficiency),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}

export type ReferencePayload = {
  referenceName: string
  relationship: string
  contactDetails: string
  rowVersion?: string
}

export function toReferencePayload(values: ReferenceFormInput, rowVersion?: string): ReferencePayload {
  return {
    referenceName: trimmed(values.referenceName),
    relationship: trimmed(values.relationship),
    contactDetails: trimmed(values.contactDetails),
    ...(rowVersion !== undefined ? { rowVersion } : {}),
  }
}
