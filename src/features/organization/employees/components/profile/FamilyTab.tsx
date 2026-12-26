import { Badge } from "@/components/ui/badge"
import {
  FAMILY_RELATIONSHIP_OPTIONS,
  SEX_OPTIONS,
  optionLabel,
  type EmployeeProfile,
} from "@/features/organization/employees/schemas/employee-profile-schema"
import {
  AddButton,
  DeleteButton,
  EditButton,
  SectionHeader,
} from "./ProfileShared"
import type { ProfileDeleteTarget, ProfileEditor } from "./profile-utils"

export default function FamilyTab({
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
  return <section aria-labelledby="profile-family-heading" className="space-y-3">
    <SectionHeader id="profile-family-heading" title="Family members and dependents"
      description="Spouse, parents, children, siblings and other dependents."
      action={canEdit && <AddButton label="Add family member"
        onClick={() => onEdit({ kind: "family" })}/>}/>
    {profile.familyMembers.length === 0
      ? <p className="text-sm text-muted-foreground">No family members are recorded.</p>
      : <ul className="space-y-3">
        {profile.familyMembers.map(member => <li key={member.id}
          className="space-y-2 rounded-lg border border-border bg-card p-3">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-sm font-medium text-foreground">{member.fullName}</p>
              <Badge variant="outline">{optionLabel(FAMILY_RELATIONSHIP_OPTIONS, member.relationship)}</Badge>
              {member.isDependent && <Badge variant="info">Dependent</Badge>}
            </div>
            {canEdit && <div className="flex flex-wrap gap-1.5">
              <EditButton label={`Edit family member ${member.fullName}`}
                onClick={() => onEdit({ kind: "family", record: member })}/>
              <DeleteButton label={`Delete family member ${member.fullName}`}
                onClick={() => onDelete({
                  kind: "family", id: member.id, rowVersion: member.rowVersion,
                  label: `Family member ${member.fullName}`,
                })}/>
            </div>}
          </div>
          <p className="text-sm text-muted-foreground">
            {[
              member.dateOfBirth ? `Born ${member.dateOfBirth}` : null,
              member.sexCode ? `Sex: ${optionLabel(SEX_OPTIONS, member.sexCode)}` : null,
              member.occupation ? `Occupation: ${member.occupation}` : null,
              member.employer ? `Employer: ${member.employer}` : null,
              member.contactNumber ? `Contact: ${member.contactNumber}` : null,
            ].filter(Boolean).join(" · ") || "No additional details recorded."}
          </p>
        </li>)}
      </ul>}
  </section>
}
