import { useState } from "react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import type { EmployeeProfile } from "@/features/organization/employees/schemas/employee-profile-schema"
import {
  AddButton,
  DataTable,
  DeleteButton,
  EditButton,
  SectionHeader,
} from "./ProfileShared"
import {
  dateRange,
  formatHours,
  licenseNotice,
  valueOrDash,
  type ProfileDeleteTarget,
  type ProfileEditor,
} from "./profile-utils"

type QualificationsFocus = "all" | "education" | "work" | "eligibility" | "training" | "references"

const focusTabs: { id: QualificationsFocus; label: string }[] = [
  { id: "all", label: "All" },
  { id: "education", label: "Education" },
  { id: "work", label: "Work Experience" },
  { id: "eligibility", label: "Eligibility & Licenses" },
  { id: "training", label: "Training & Skills" },
  { id: "references", label: "References" },
]

export default function QualificationsTab({
  profile,
  canEdit,
  onEdit,
  onDelete,
}: {
  profile: EmployeeProfile
  canEdit: boolean
  onEdit: (editor: ProfileEditor) => void
  onDelete: (target: ProfileDeleteTarget) => void
}) {
  const [focus, setFocus] = useState<QualificationsFocus>("all")

  const showEducation = focus === "all" || focus === "education"
  const showWork = focus === "all" || focus === "work"
  const showEligibility = focus === "all" || focus === "eligibility"
  const showTraining = focus === "all" || focus === "training"
  const showReferences = focus === "all" || focus === "references"

  return <div className="space-y-6">
    <div className="flex flex-wrap gap-1.5" role="group" aria-label="Qualifications sections filter">
      {focusTabs.map(tab => (
        <Button key={tab.id} type="button" size="xs"
          variant={focus === tab.id ? "default" : "outline"}
          onClick={() => setFocus(tab.id)}>
          {tab.label}
        </Button>
      ))}
    </div>

    {showEducation && (
      <section aria-labelledby="profile-education-heading" className="space-y-3">
        <SectionHeader id="profile-education-heading" title="Educational background"
          description="Schools, degrees, attendance dates and honors."
          action={canEdit && <AddButton label="Add education record"
            onClick={() => onEdit({ kind: "education" })}/>}/>
        {profile.education.length === 0
          ? <p className="text-sm text-muted-foreground">No educational background is recorded.</p>
          : <DataTable label="Educational background records" rows={profile.education}
            actions={canEdit ? education => <>
              <EditButton label={`Edit education ${education.school}`}
                onClick={() => onEdit({ kind: "education", record: education })}/>
              <DeleteButton label={`Delete education ${education.school}`}
                onClick={() => onDelete({
                  kind: "education", id: education.id, rowVersion: education.rowVersion,
                  label: `education record (${education.school})`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Level", render: education => education.educationLevel },
              { header: "School or institution", render: education => education.school },
              { header: "Degree or course", render: education => valueOrDash(education.degree) },
              { header: "Attendance", render: education => dateRange(education.startDate, education.endDate) },
              { header: "Honors", render: education => valueOrDash(education.honors) },
            ]}/>}
      </section>
    )}

    {showWork && (
      <section aria-labelledby="profile-work-heading" className="space-y-3">
        <SectionHeader id="profile-work-heading" title="Work experience"
          description="Previous employers, positions, employment periods and responsibilities."
          action={canEdit && <AddButton label="Add work experience"
            onClick={() => onEdit({ kind: "work" })}/>}/>
        {profile.workExperiences.length === 0
          ? <p className="text-sm text-muted-foreground">No work experience is recorded.</p>
          : <DataTable label="Work experience records" rows={profile.workExperiences}
            actions={canEdit ? experience => <>
              <EditButton label={`Edit work experience ${experience.employer}`}
                onClick={() => onEdit({ kind: "work", record: experience })}/>
              <DeleteButton label={`Delete work experience ${experience.employer}`}
                onClick={() => onDelete({
                  kind: "work", id: experience.id, rowVersion: experience.rowVersion,
                  label: `work experience at ${experience.employer}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Employer", render: experience => experience.employer },
              { header: "Position", render: experience => experience.position },
              { header: "Employment period", render: experience => dateRange(experience.startDate, experience.endDate) },
              {
                header: "Responsibilities", className: "min-w-56 max-w-80",
                render: experience => <span className="whitespace-pre-wrap">
                  {valueOrDash(experience.responsibilities)}
                </span>,
              },
            ]}/>}
      </section>
    )}

    {showEligibility && (
      <div className="space-y-6">
        <section aria-labelledby="profile-eligibility-heading" className="space-y-3">
          <SectionHeader id="profile-eligibility-heading" title="Civil service eligibility"
            description="Eligibility examinations, ratings and license references."
            action={canEdit && <AddButton label="Add eligibility"
              onClick={() => onEdit({ kind: "eligibility" })}/>}/>
          {profile.eligibilities.length === 0
            ? <p className="text-sm text-muted-foreground">No eligibilities are recorded.</p>
            : <DataTable label="Eligibility records" rows={profile.eligibilities}
              actions={canEdit ? eligibility => <>
                <EditButton label={`Edit eligibility ${eligibility.eligibilityType}`}
                  onClick={() => onEdit({ kind: "eligibility", record: eligibility })}/>
                <DeleteButton label={`Delete eligibility ${eligibility.eligibilityType}`}
                  onClick={() => onDelete({
                    kind: "eligibility", id: eligibility.id, rowVersion: eligibility.rowVersion,
                    label: `eligibility (${eligibility.eligibilityType})`,
                  })}/>
              </> : undefined}
              columns={[
                { header: "Eligibility", render: eligibility => eligibility.eligibilityType },
                { header: "Rating", render: eligibility => valueOrDash(eligibility.rating) },
                { header: "Examination date", render: eligibility => eligibility.examinationDate },
                { header: "License reference", render: eligibility => valueOrDash(eligibility.licenseReference) },
              ]}/>}
        </section>

        <section aria-labelledby="profile-license-heading" className="space-y-3">
          <SectionHeader id="profile-license-heading" title="Professional licenses and certifications"
            description="License numbers, issuing authorities, issuance and expiration dates."
            action={canEdit && <AddButton label="Add license"
              onClick={() => onEdit({ kind: "license" })}/>}/>
          {profile.licenses.some(item => item.isExpired || item.isExpiringSoon) &&
            <Alert variant="warning" role="status">{licenseNotice(profile.licenses)}</Alert>}
          {profile.licenses.length === 0
            ? <p className="text-sm text-muted-foreground">No licenses or certifications are recorded.</p>
            : <DataTable label="Professional licenses and certifications" rows={profile.licenses}
              actions={canEdit ? license => <>
                <EditButton label={`Edit license ${license.licenseName}`}
                  onClick={() => onEdit({ kind: "license", record: license })}/>
                <DeleteButton label={`Delete license ${license.licenseName}`}
                  onClick={() => onDelete({
                    kind: "license", id: license.id, rowVersion: license.rowVersion,
                    label: `license ${license.licenseName}`,
                  })}/>
              </> : undefined}
              columns={[
                { header: "License or certification", render: license => license.licenseName },
                { header: "License number", render: license => <span className="font-mono">{license.licenseNumber}</span> },
                { header: "Issuing authority", render: license => license.issuingAuthority },
                { header: "Issued", render: license => license.issueDate },
                { header: "Expires", render: license => license.expirationDate ?? "No expiration" },
                {
                  header: "Status",
                  render: license => license.isExpired
                    ? <Badge variant="destructive">Expired</Badge>
                    : license.isExpiringSoon
                      ? <Badge variant="warning">Expiring soon</Badge>
                      : <Badge variant="success">Valid</Badge>,
                },
              ]}/>}
        </section>
      </div>
    )}

    {showTraining && (
      <div className="space-y-6">
        <section aria-labelledby="profile-training-heading" className="space-y-3">
          <SectionHeader id="profile-training-heading" title="Training and seminars"
            description="Training titles, providers, dates and training hours."
            action={canEdit && <AddButton label="Add training record"
              onClick={() => onEdit({ kind: "training" })}/>}/>
          {profile.trainings.length === 0
            ? <p className="text-sm text-muted-foreground">No training or seminars are recorded.</p>
            : <DataTable label="Training and seminar records" rows={profile.trainings}
              actions={canEdit ? training => <>
                <EditButton label={`Edit training ${training.trainingTitle}`}
                  onClick={() => onEdit({ kind: "training", record: training })}/>
                <DeleteButton label={`Delete training ${training.trainingTitle}`}
                  onClick={() => onDelete({
                    kind: "training", id: training.id, rowVersion: training.rowVersion,
                    label: `training record "${training.trainingTitle}"`,
                  })}/>
              </> : undefined}
              columns={[
                { header: "Training", render: training => training.trainingTitle },
                { header: "Provider", render: training => training.provider },
                { header: "Dates", render: training => dateRange(training.startDate, training.endDate) },
                { header: "Hours", render: training => formatHours(training.trainingHours) },
              ]}/>}
        </section>

        <section aria-labelledby="profile-skill-heading" className="space-y-3">
          <SectionHeader id="profile-skill-heading" title="Skills"
            description="Skill names, categories and proficiency levels."
            action={canEdit && <AddButton label="Add skill" onClick={() => onEdit({ kind: "skill" })}/>}/>
          {profile.skills.length === 0
            ? <p className="text-sm text-muted-foreground">No skills are recorded.</p>
            : <DataTable label="Skill records" rows={profile.skills}
              actions={canEdit ? skill => <>
                <EditButton label={`Edit skill ${skill.skillName}`}
                  onClick={() => onEdit({ kind: "skill", record: skill })}/>
                <DeleteButton label={`Delete skill ${skill.skillName}`}
                  onClick={() => onDelete({
                    kind: "skill", id: skill.id, rowVersion: skill.rowVersion,
                    label: `skill ${skill.skillName}`,
                  })}/>
              </> : undefined}
              columns={[
                { header: "Skill", render: skill => skill.skillName },
                { header: "Category", render: skill => skill.category },
                { header: "Proficiency", render: skill => skill.proficiency },
              ]}/>}
        </section>
      </div>
    )}

    {showReferences && (
      <section aria-labelledby="profile-reference-heading" className="space-y-3">
        <SectionHeader id="profile-reference-heading" title="Professional references"
          description="Reference names, relationships and contact details."
          action={canEdit && <AddButton label="Add reference"
            onClick={() => onEdit({ kind: "reference" })}/>}/>
        {profile.references.length === 0
          ? <p className="text-sm text-muted-foreground">No professional references are recorded.</p>
          : <DataTable label="Professional reference records" rows={profile.references}
            actions={canEdit ? reference => <>
              <EditButton label={`Edit reference ${reference.referenceName}`}
                onClick={() => onEdit({ kind: "reference", record: reference })}/>
              <DeleteButton label={`Delete reference ${reference.referenceName}`}
                onClick={() => onDelete({
                  kind: "reference", id: reference.id, rowVersion: reference.rowVersion,
                  label: `reference ${reference.referenceName}`,
                })}/>
            </> : undefined}
            columns={[
              { header: "Name", render: reference => reference.referenceName },
              { header: "Relationship", render: reference => reference.relationship },
              {
                header: "Contact details", className: "min-w-56 max-w-80",
                render: reference => <span className="whitespace-pre-wrap">{reference.contactDetails}</span>,
              },
            ]}/>}
      </section>
    )}
  </div>
}
