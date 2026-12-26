import { zodResolver } from "@hookform/resolvers/zod"
import { useForm } from "react-hook-form"
import { Alert } from "@/components/ui/alert"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import {
  createEmployeeEducation,
  createEmployeeEligibility,
  createEmployeeLicense,
  createEmployeeReference,
  createEmployeeSkill,
  createEmployeeTraining,
  createEmployeeWorkExperience,
  updateEmployeeEducation,
  updateEmployeeEligibility,
  updateEmployeeLicense,
  updateEmployeeReference,
  updateEmployeeSkill,
  updateEmployeeTraining,
  updateEmployeeWorkExperience,
} from "@/features/organization/employees/api/employee-profile-api"
import {
  FormActions,
  textareaClass,
  type FormCallbacks,
} from "@/features/organization/employees/components/EmployeeProfileForms"
import { useEmployeeProfileMutation } from "@/features/organization/employees/hooks/use-employee-profile"
import {
  educationFormSchema,
  eligibilityFormSchema,
  licenseFormSchema,
  referenceFormSchema,
  skillFormSchema,
  toEducationPayload,
  toEligibilityPayload,
  toLicensePayload,
  toReferencePayload,
  toSkillPayload,
  toTrainingPayload,
  toWorkExperiencePayload,
  trainingFormSchema,
  workExperienceFormSchema,
  type EducationFormInput,
  type EligibilityFormInput,
  type EmployeeEducation,
  type EmployeeEligibility,
  type EmployeeLicense,
  type EmployeeReference,
  type EmployeeSkill,
  type EmployeeTraining,
  type EmployeeWorkExperience,
  type LicenseFormInput,
  type ReferenceFormInput,
  type SkillFormInput,
  type TrainingFormInput,
  type WorkExperienceFormInput,
} from "@/features/organization/employees/schemas/employee-profile-schema"

export function EducationForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeEducation }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toEducationPayload>) =>
    record
      ? updateEmployeeEducation(employeeId, record.id, payload)
      : createEmployeeEducation(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<EducationFormInput>({
    resolver: zodResolver(educationFormSchema),
    defaultValues: {
      educationLevel: record?.educationLevel ?? "",
      school: record?.school ?? "",
      degree: record?.degree ?? "",
      startDate: record?.startDate ?? "",
      endDate: record?.endDate ?? "",
      honors: record?.honors ?? "",
    },
  })

  async function submit(values: EducationFormInput) {
    try {
      await mutation.mutateAsync(toEducationPayload(values, record?.rowVersion))
      onSaved(record ? "Education record updated." : "Education record added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Education level" htmlFor="profile-education-level"
        error={errors.educationLevel?.message} required description="For example Elementary, Secondary, College or Graduate Studies.">
        <Input id="profile-education-level" maxLength={100} disabled={saving} {...register("educationLevel")}/>
      </FormField>
      <FormField label="School or institution" htmlFor="profile-education-school"
        error={errors.school?.message} required>
        <Input id="profile-education-school" maxLength={200} disabled={saving} {...register("school")}/>
      </FormField>
      <FormField label="Degree or course" htmlFor="profile-education-degree" error={errors.degree?.message}>
        <Input id="profile-education-degree" maxLength={200} disabled={saving} {...register("degree")}/>
      </FormField>
      <FormField label="Honors" htmlFor="profile-education-honors" error={errors.honors?.message}>
        <Input id="profile-education-honors" maxLength={200} disabled={saving} {...register("honors")}/>
      </FormField>
      <FormField label="Start date" htmlFor="profile-education-start-date"
        error={errors.startDate?.message} required>
        <Input id="profile-education-start-date" type="date" disabled={saving} {...register("startDate")}/>
      </FormField>
      <FormField label="End date" htmlFor="profile-education-end-date" error={errors.endDate?.message}
        description="Leave blank if currently attending.">
        <Input id="profile-education-end-date" type="date" disabled={saving} {...register("endDate")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save education record"/>
  </form>
}

export function WorkExperienceForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeWorkExperience }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toWorkExperiencePayload>) =>
    record
      ? updateEmployeeWorkExperience(employeeId, record.id, payload)
      : createEmployeeWorkExperience(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<WorkExperienceFormInput>({
    resolver: zodResolver(workExperienceFormSchema),
    defaultValues: {
      employer: record?.employer ?? "",
      position: record?.position ?? "",
      startDate: record?.startDate ?? "",
      endDate: record?.endDate ?? "",
      responsibilities: record?.responsibilities ?? "",
    },
  })

  async function submit(values: WorkExperienceFormInput) {
    try {
      await mutation.mutateAsync(toWorkExperiencePayload(values, record?.rowVersion))
      onSaved(record ? "Work experience updated." : "Work experience added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Employer" htmlFor="profile-work-employer" error={errors.employer?.message} required>
        <Input id="profile-work-employer" maxLength={200} disabled={saving} {...register("employer")}/>
      </FormField>
      <FormField label="Position or job title" htmlFor="profile-work-position"
        error={errors.position?.message} required>
        <Input id="profile-work-position" maxLength={200} disabled={saving} {...register("position")}/>
      </FormField>
      <FormField label="Start date" htmlFor="profile-work-start-date" error={errors.startDate?.message} required>
        <Input id="profile-work-start-date" type="date" disabled={saving} {...register("startDate")}/>
      </FormField>
      <FormField label="End date" htmlFor="profile-work-end-date" error={errors.endDate?.message}
        description="Leave blank if this is the current employment.">
        <Input id="profile-work-end-date" type="date" disabled={saving} {...register("endDate")}/>
      </FormField>
      <FormField label="Responsibilities" htmlFor="profile-work-responsibilities"
        error={errors.responsibilities?.message} className="sm:col-span-2">
        <textarea id="profile-work-responsibilities" rows={3} maxLength={2000} disabled={saving}
          className={textareaClass} {...register("responsibilities")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save work experience"/>
  </form>
}

export function EligibilityForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeEligibility }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toEligibilityPayload>) =>
    record
      ? updateEmployeeEligibility(employeeId, record.id, payload)
      : createEmployeeEligibility(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<EligibilityFormInput>({
    resolver: zodResolver(eligibilityFormSchema),
    defaultValues: {
      eligibilityType: record?.eligibilityType ?? "",
      rating: record?.rating ?? "",
      examinationDate: record?.examinationDate ?? "",
      licenseReference: record?.licenseReference ?? "",
    },
  })

  async function submit(values: EligibilityFormInput) {
    try {
      await mutation.mutateAsync(toEligibilityPayload(values, record?.rowVersion))
      onSaved(record ? "Eligibility updated." : "Eligibility added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Eligibility type" htmlFor="profile-eligibility-type"
        error={errors.eligibilityType?.message} required
        description="For example Career Service Professional or Career Service Subprofessional.">
        <Input id="profile-eligibility-type" maxLength={200} disabled={saving} {...register("eligibilityType")}/>
      </FormField>
      <FormField label="Rating" htmlFor="profile-eligibility-rating" error={errors.rating?.message}>
        <Input id="profile-eligibility-rating" maxLength={50} disabled={saving} {...register("rating")}/>
      </FormField>
      <FormField label="Examination date" htmlFor="profile-eligibility-exam-date"
        error={errors.examinationDate?.message} required>
        <Input id="profile-eligibility-exam-date" type="date" disabled={saving}
          {...register("examinationDate")}/>
      </FormField>
      <FormField label="License reference" htmlFor="profile-eligibility-reference"
        error={errors.licenseReference?.message}>
        <Input id="profile-eligibility-reference" maxLength={100} disabled={saving}
          {...register("licenseReference")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save eligibility"/>
  </form>
}

export function LicenseForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeLicense }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toLicensePayload>) =>
    record
      ? updateEmployeeLicense(employeeId, record.id, payload)
      : createEmployeeLicense(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<LicenseFormInput>({
    resolver: zodResolver(licenseFormSchema),
    defaultValues: {
      licenseName: record?.licenseName ?? "",
      licenseNumber: record?.licenseNumber ?? "",
      issuingAuthority: record?.issuingAuthority ?? "",
      issueDate: record?.issueDate ?? "",
      expirationDate: record?.expirationDate ?? "",
    },
  })

  async function submit(values: LicenseFormInput) {
    try {
      await mutation.mutateAsync(toLicensePayload(values, record?.rowVersion))
      onSaved(record ? "License updated." : "License added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Record professional licenses and certifications. License numbers must be unique per employee. Leave the
        expiration date blank for a license that does not expire.
      </p>
      <FormField label="License name or title" htmlFor="profile-license-name"
        error={errors.licenseName?.message} required>
        <Input id="profile-license-name" maxLength={200} disabled={saving} {...register("licenseName")}/>
      </FormField>
      <FormField label="License number" htmlFor="profile-license-number"
        error={errors.licenseNumber?.message} required>
        <Input id="profile-license-number" maxLength={100} disabled={saving} {...register("licenseNumber")}/>
      </FormField>
      <FormField label="Issuing authority" htmlFor="profile-license-authority"
        error={errors.issuingAuthority?.message} required className="sm:col-span-2">
        <Input id="profile-license-authority" maxLength={200} disabled={saving}
          {...register("issuingAuthority")}/>
      </FormField>
      <FormField label="Issue date" htmlFor="profile-license-issue-date"
        error={errors.issueDate?.message} required>
        <Input id="profile-license-issue-date" type="date" disabled={saving} {...register("issueDate")}/>
      </FormField>
      <FormField label="Expiration date" htmlFor="profile-license-expiration-date"
        error={errors.expirationDate?.message} description="Leave blank if the license does not expire.">
        <Input id="profile-license-expiration-date" type="date" disabled={saving}
          {...register("expirationDate")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save license"/>
  </form>
}

export function TrainingForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeTraining }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toTrainingPayload>) =>
    record
      ? updateEmployeeTraining(employeeId, record.id, payload)
      : createEmployeeTraining(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<TrainingFormInput>({
    resolver: zodResolver(trainingFormSchema),
    defaultValues: {
      trainingTitle: record?.trainingTitle ?? "",
      provider: record?.provider ?? "",
      startDate: record?.startDate ?? "",
      endDate: record?.endDate ?? "",
      trainingHours: record ? String(record.trainingHours) : "",
    },
  })

  async function submit(values: TrainingFormInput) {
    try {
      await mutation.mutateAsync(toTrainingPayload(values, record?.rowVersion))
      onSaved(record ? "Training record updated." : "Training record added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Training title" htmlFor="profile-training-title"
        error={errors.trainingTitle?.message} required className="sm:col-span-2">
        <Input id="profile-training-title" maxLength={200} disabled={saving} {...register("trainingTitle")}/>
      </FormField>
      <FormField label="Training provider" htmlFor="profile-training-provider"
        error={errors.provider?.message} required className="sm:col-span-2">
        <Input id="profile-training-provider" maxLength={200} disabled={saving} {...register("provider")}/>
      </FormField>
      <FormField label="Start date" htmlFor="profile-training-start-date"
        error={errors.startDate?.message} required>
        <Input id="profile-training-start-date" type="date" disabled={saving} {...register("startDate")}/>
      </FormField>
      <FormField label="End date" htmlFor="profile-training-end-date" error={errors.endDate?.message}
        description="Leave blank for a single-day training.">
        <Input id="profile-training-end-date" type="date" disabled={saving} {...register("endDate")}/>
      </FormField>
      <FormField label="Training hours" htmlFor="profile-training-hours"
        error={errors.trainingHours?.message} required description="Enter hours greater than 0, up to 2 decimal places.">
        <Input id="profile-training-hours" type="number" inputMode="decimal" min="0.01" max="10000" step="0.01"
          disabled={saving} {...register("trainingHours")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save training record"/>
  </form>
}

export function SkillForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeSkill }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toSkillPayload>) =>
    record
      ? updateEmployeeSkill(employeeId, record.id, payload)
      : createEmployeeSkill(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<SkillFormInput>({
    resolver: zodResolver(skillFormSchema),
    defaultValues: {
      skillName: record?.skillName ?? "",
      category: record?.category ?? "",
      proficiency: record?.proficiency ?? "",
    },
  })

  async function submit(values: SkillFormInput) {
    try {
      await mutation.mutateAsync(toSkillPayload(values, record?.rowVersion))
      onSaved(record ? "Skill updated." : "Skill added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <p className="text-xs text-muted-foreground sm:col-span-2">
        Skill names must be unique per employee. Use the category and proficiency fields to describe how the skill
        applies to the employee's work.
      </p>
      <FormField label="Skill name" htmlFor="profile-skill-name" error={errors.skillName?.message} required>
        <Input id="profile-skill-name" maxLength={150} disabled={saving} {...register("skillName")}/>
      </FormField>
      <FormField label="Category" htmlFor="profile-skill-category" error={errors.category?.message} required
        description="For example Technical, Leadership, Clerical or Communication.">
        <Input id="profile-skill-category" maxLength={100} disabled={saving} {...register("category")}/>
      </FormField>
      <FormField label="Proficiency" htmlFor="profile-skill-proficiency"
        error={errors.proficiency?.message} required
        description="For example Beginner, Intermediate, Advanced or Expert.">
        <Input id="profile-skill-proficiency" maxLength={50} disabled={saving} {...register("proficiency")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save skill"/>
  </form>
}

export function ReferenceForm({
  employeeId,
  record,
  onCancel,
  onSaved,
}: FormCallbacks & { record?: EmployeeReference }) {
  const mutation = useEmployeeProfileMutation(employeeId, (payload: ReturnType<typeof toReferencePayload>) =>
    record
      ? updateEmployeeReference(employeeId, record.id, payload)
      : createEmployeeReference(employeeId, payload))
  const saving = mutation.isPending
  const { register, handleSubmit, formState: { errors } } = useForm<ReferenceFormInput>({
    resolver: zodResolver(referenceFormSchema),
    defaultValues: {
      referenceName: record?.referenceName ?? "",
      relationship: record?.relationship ?? "",
      contactDetails: record?.contactDetails ?? "",
    },
  })

  async function submit(values: ReferenceFormInput) {
    try {
      await mutation.mutateAsync(toReferencePayload(values, record?.rowVersion))
      onSaved(record ? "Reference updated." : "Reference added.")
    } catch {
      // Server errors are shown in the alert below.
    }
  }

  return <form className="space-y-4" onSubmit={handleSubmit(submit)} noValidate>
    <section className="grid gap-4 rounded-lg border border-border bg-card p-4 sm:grid-cols-2">
      <FormField label="Reference name" htmlFor="profile-reference-name"
        error={errors.referenceName?.message} required>
        <Input id="profile-reference-name" maxLength={200} disabled={saving} {...register("referenceName")}/>
      </FormField>
      <FormField label="Relationship" htmlFor="profile-reference-relationship"
        error={errors.relationship?.message} required
        description="For example Former Supervisor, Colleague or Professor.">
        <Input id="profile-reference-relationship" maxLength={100} disabled={saving} {...register("relationship")}/>
      </FormField>
      <FormField label="Contact details" htmlFor="profile-reference-contact"
        error={errors.contactDetails?.message} required className="sm:col-span-2"
        description="Include an email address, telephone number or both.">
        <textarea id="profile-reference-contact" rows={2} maxLength={300} disabled={saving}
          className={textareaClass} {...register("contactDetails")}/>
      </FormField>
    </section>

    {mutation.error && <Alert variant="destructive">{mutation.error.message}</Alert>}

    <FormActions saving={saving} onCancel={onCancel} submitLabel="Save reference"/>
  </form>
}
