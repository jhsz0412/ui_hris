import { useEffect, useMemo, useRef, useState } from "react"
import { Download, Eye, FileText, History, Pencil, Plus, Trash2, Upload } from "lucide-react"
import { Alert } from "@/components/ui/alert"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { FormField } from "@/components/ui/form-field"
import { Input } from "@/components/ui/input"
import { Select } from "@/components/ui/select"
import { usePermission } from "@/features/auth/hooks/use-account"
import { useDepartments } from "@/features/organization/departments/hooks/use-departments"
import { useEmploymentStatuses, useEmploymentTypes } from "@/features/organization/employment/hooks/use-employment"
import { usePositions } from "@/features/organization/positions/hooks/use-positions"
import {
  createDocumentType,
  deleteDocumentType,
  fetchDocumentContent,
  fetchMyDocumentContent,
  downloadRecruitmentCandidateFile,
  replaceMyEmployeeDocument,
  uploadMyEmployeeDocument,
  reviewEmployeeDocument,
  replaceEmployeeDocument,
  setDocumentTypeStatus,
  setEmployeeDocumentStatus,
  updateDocumentType,
  updateEmployeeDocument,
  uploadEmployeeDocument,
} from "@/features/organization/employees/api/employee-document-api"
import {
  useDocumentTypeMutation,
  useDocumentTypes,
  useEmployeeDocumentMutation,
  useEmployeeDocuments,
  useRecruitmentCandidateFiles,
} from "@/features/organization/employees/hooks/use-employee-documents"
import {
  DOCUMENT_FILE_ACCEPT,
  DOCUMENT_MAX_FILE_SIZE_BYTES,
  documentFileExtension,
  documentMetadataFormSchema,
  documentTypeFormSchema,
  formatFileSize,
  toDocumentMetadataPayload,
  toDocumentTypePayload,
  validateDocumentFile,
  type DocumentMetadataPayload,
  type DocumentTypePayload,
  type EmployeeDocument,
  type EmployeeDocumentType,
  type EmployeeDocumentVersion,
} from "@/features/organization/employees/schemas/employee-document-schema"

type TypeFormState = {
  id: string | null
  rowVersion: string
  code: string
  name: string
  description: string
  category: string
  isRequired: boolean
  allowsEmployeeSelfService: boolean
  requiredDepartmentId: string
  requiredPositionId: string
  requiredEmploymentTypeId: string
  requiredEmploymentStatusId: string
  dueWithinDays: string
  gracePeriodDays: string
  allowsExemption: boolean
  requiresExpiration: boolean
  expirationReminderDays: string
  validityPeriodDays: string
  maxFileSizeMb: string
  allowedExtensions: string
  isActive: boolean
  sortOrder: string
}

const CATEGORY_OPTIONS = [
  ["PERSONAL", "Personal"],
  ["GOVERNMENT", "Government"],
  ["EDUCATIONAL", "Educational"],
  ["PRE-EMPLOYMENT", "Pre-employment"],
  ["EMPLOYMENT", "Employment"],
  ["PERSONNEL-ACTIONS", "Personnel actions"],
  ["EMPLOYEE-RELATIONS", "Employee Relations"],
  ["TRAINING", "Training"],
  ["MEDICAL", "Medical"],
  ["SEPARATION", "Separation"],
  ["OTHER", "Other"],
]

type TypeMutation =
  | { kind: "create"; values: DocumentTypePayload }
  | { kind: "update"; id: string; values: DocumentTypePayload }
  | { kind: "status"; id: string; isActive: boolean; rowVersion: string }
  | { kind: "delete"; id: string }

type PreviewState = { key: string; fileName: string; contentType: string; url: string }

function formatDate(value?: string | null): string {
  return value ? value.slice(0, 10) : "—"
}

function errorMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message ? error.message : fallback
}

function UploadProgress({ percent, label }: { percent: number; label: string }) {
  return <div className="space-y-1">
    <div role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100}
      aria-valuenow={percent} className="h-2 w-full overflow-hidden rounded-full bg-muted">
      <div className="h-full rounded-full bg-primary transition-all" style={{ width: `${percent}%` }}/>
    </div>
    <p className="text-xs text-muted-foreground">{label}: {percent}%</p>
  </div>
}

function previewKind(contentType: string, fileName: string): "pdf" | "image" | "other" {
  if (contentType.toLowerCase().includes("pdf") || documentFileExtension(fileName) === ".pdf") return "pdf"
  if (contentType.toLowerCase().startsWith("image/")) return "image"
  return "other"
}

export default function EmployeeDocumentsSection({
  employeeId,
  canManage,
  canVerify,
  isArchived,
  selfService = false,
}: {
  employeeId: string
  canManage: boolean
  canVerify: boolean
  isArchived: boolean
  selfService?: boolean
}) {
  const canSelfManage = usePermission("employees.documents.self.manage")
  const canReadDocuments = usePermission("employees.documents.read")
  const canReadRecruitmentCandidates = usePermission("recruitment.candidates.read")
  const documentsQuery = useEmployeeDocuments(employeeId, true, selfService)
  const recruitmentCandidateFilesQuery = useRecruitmentCandidateFiles(employeeId,
    !selfService && canReadDocuments && canReadRecruitmentCandidates)
  const typesQuery = useDocumentTypes(true, selfService)
  const documents = useMemo(() => documentsQuery.data ?? [], [documentsQuery.data])
  const types = useMemo(
    () => [...(typesQuery.data ?? [])].sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name)),
    [typesQuery.data],
  )
  const activeTypes = useMemo(() => types.filter(type => type.isActive), [types])
  const [expirationFilter, setExpirationFilter] = useState<"all" | "expiring" | "expired">("all")
  const verifiedActiveDocuments = useMemo(
    () => documents.filter(doc => doc.status === "Active" && doc.verificationStatus === "Verified"),
    [documents],
  )
  const expiringDocuments = useMemo(
    () => verifiedActiveDocuments.filter(doc => doc.isExpiringSoon),
    [verifiedActiveDocuments],
  )
  const expiredDocuments = useMemo(
    () => verifiedActiveDocuments.filter(doc => doc.isExpired),
    [verifiedActiveDocuments],
  )
  const visibleDocuments = useMemo(() => documents.filter(doc =>
    expirationFilter === "all" ||
    (doc.status === "Active" && doc.verificationStatus === "Verified" &&
      (expirationFilter === "expiring" ? doc.isExpiringSoon : doc.isExpired))),
  [documents, expirationFilter])
  const editable = canManage && !isArchived
  const canSubmitDocuments = selfService ? canSelfManage && !isArchived : editable
  const canReplaceSelf = (document: EmployeeDocument) =>
    document.verificationStatus === "Rejected" ||
    document.verificationStatus === "NeedsCorrection" ||
    (document.verificationStatus === "Verified" && (document.isExpired || document.isExpiringSoon))

  const [notice, setNotice] = useState("")
  const [actionError, setActionError] = useState("")

  const [uploadOpen, setUploadOpen] = useState(false)
  const [uploadTypeId, setUploadTypeId] = useState("")
  const [uploadIssueDate, setUploadIssueDate] = useState("")
  const [uploadIssuingAuthority, setUploadIssuingAuthority] = useState("")
  const [uploadExpiration, setUploadExpiration] = useState("")
  const [uploadRemarks, setUploadRemarks] = useState("")
  const [uploadFile, setUploadFile] = useState<File | null>(null)
  const [uploadFileError, setUploadFileError] = useState("")
  const [uploadError, setUploadError] = useState("")
  const [allowDuplicateUpload, setAllowDuplicateUpload] = useState(false)
  const [uploadProgress, setUploadProgress] = useState<number | null>(null)

  const [replacingId, setReplacingId] = useState<string | null>(null)
  const [replaceFile, setReplaceFile] = useState<File | null>(null)
  const [replaceIssueDate, setReplaceIssueDate] = useState("")
  const [replaceIssuingAuthority, setReplaceIssuingAuthority] = useState("")
  const [replaceExpiration, setReplaceExpiration] = useState("")
  const [replaceRemarks, setReplaceRemarks] = useState("")
  const [replaceFileError, setReplaceFileError] = useState("")
  const [replaceError, setReplaceError] = useState("")
  const [allowDuplicateReplace, setAllowDuplicateReplace] = useState(false)
  const [replaceProgress, setReplaceProgress] = useState<number | null>(null)

  const [editingMetaId, setEditingMetaId] = useState<string | null>(null)
  const [metaTypeId, setMetaTypeId] = useState("")
  const [metaIssueDate, setMetaIssueDate] = useState("")
  const [metaIssuingAuthority, setMetaIssuingAuthority] = useState("")
  const [metaExpiration, setMetaExpiration] = useState("")
  const [metaRemarks, setMetaRemarks] = useState("")
  const [metaError, setMetaError] = useState("")
  const [reviewingId, setReviewingId] = useState<string | null>(null)
  const [reviewDecision, setReviewDecision] = useState<"Verified" | "Rejected" | "NeedsCorrection">("Verified")
  const [reviewReason, setReviewReason] = useState("")
  const [reviewError, setReviewError] = useState("")

  const [historyId, setHistoryId] = useState<string | null>(null)
  const [preview, setPreview] = useState<PreviewState | null>(null)
  const [previewLoading, setPreviewLoading] = useState<string | null>(null)
  const [downloadingKey, setDownloadingKey] = useState<string | null>(null)
  const [downloadingCandidateFileId, setDownloadingCandidateFileId] = useState<string | null>(null)
  const previewUrlRef = useRef<string | null>(null)

  async function downloadCandidateFile(fileId: string, fileName: string) {
    setDownloadingCandidateFileId(fileId)
    setActionError("")
    try {
      const blob = await downloadRecruitmentCandidateFile(employeeId, fileId)
      const url = URL.createObjectURL(blob)
      const anchor = window.document.createElement("a")
      anchor.href = url
      anchor.download = fileName
      anchor.click()
      window.setTimeout(() => URL.revokeObjectURL(url), 30_000)
    } catch (error) {
      setActionError(errorMessage(error, "Unable to download the Recruitment source file."))
    } finally {
      setDownloadingCandidateFileId(null)
    }
  }

  const [typesOpen, setTypesOpen] = useState(false)
  const [typeForm, setTypeForm] = useState<TypeFormState | null>(null)
  const [typeError, setTypeError] = useState("")
  const departmentsQuery = useDepartments(typesOpen)
  const positionsQuery = usePositions(typesOpen)
  const employmentTypesQuery = useEmploymentTypes(typesOpen)
  const employmentStatusesQuery = useEmploymentStatuses(typesOpen)

  useEffect(() => () => {
    if (previewUrlRef.current && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(previewUrlRef.current)
  }, [])

  const uploadMutation = useEmployeeDocumentMutation<
    {
      file: File
      documentTypeId: string
      issueDate: string | null
      issuingAuthority: string | null
      expirationDate: string | null
      remarks: string | null
      allowDuplicate: boolean
      onProgress: (percent: number) => void
    }
  >(employeeId, variables => selfService
    ? uploadMyEmployeeDocument(variables)
    : uploadEmployeeDocument(employeeId, variables))

  const replaceMutation = useEmployeeDocumentMutation<
    {
      documentId: string
      file: File
      issueDate: string | null
      issuingAuthority: string | null
      expirationDate: string | null
      remarks: string | null
      allowDuplicate: boolean
      rowVersion: string
      onProgress: (percent: number) => void
    }
  >(employeeId, variables => selfService
    ? replaceMyEmployeeDocument(variables.documentId, variables)
    : replaceEmployeeDocument(employeeId, variables.documentId, variables))

  const metadataMutation = useEmployeeDocumentMutation<{ documentId: string; values: DocumentMetadataPayload }>(
    employeeId,
    variables => updateEmployeeDocument(employeeId, variables.documentId, variables.values),
  )

  const reviewMutation = useEmployeeDocumentMutation<{
    documentId: string
    decision: "Verified" | "Rejected" | "NeedsCorrection"
    reason: string | null
    rowVersion: string
  }>(employeeId, variables => reviewEmployeeDocument(employeeId, variables.documentId,
    variables.decision, variables.reason, variables.rowVersion))

  const statusMutation = useEmployeeDocumentMutation<{ documentId: string; status: "Active" | "Archived"; rowVersion: string }>(
    employeeId,
    variables => setEmployeeDocumentStatus(employeeId, variables.documentId, variables.status, variables.rowVersion),
  )

  const typeMutation = useDocumentTypeMutation((variables: TypeMutation) => {
    if (variables.kind === "create") return createDocumentType(variables.values)
    if (variables.kind === "update") return updateDocumentType(variables.id, variables.values)
    if (variables.kind === "status") return setDocumentTypeStatus(variables.id, variables.isActive, variables.rowVersion)
    return deleteDocumentType(variables.id).then(() => undefined as unknown as EmployeeDocumentType)
  })

  function closePreview() {
    if (previewUrlRef.current && typeof URL.revokeObjectURL === "function") URL.revokeObjectURL(previewUrlRef.current)
    previewUrlRef.current = null
    setPreview(null)
  }

  async function openPreview(doc: EmployeeDocument, version: EmployeeDocumentVersion) {
    const key = `${doc.id}:${version.id}`
    setActionError("")
    setNotice("")
    if (typeof URL.createObjectURL !== "function") {
      setActionError("Preview is not supported in this browser. Download the file instead.")
      return
    }
    setPreviewLoading(key)
    try {
      const blob = selfService
        ? await fetchMyDocumentContent(doc.id, version.id, "inline")
        : await fetchDocumentContent(employeeId, doc.id, version.id, "inline")
      if (previewUrlRef.current) URL.revokeObjectURL(previewUrlRef.current)
      const url = URL.createObjectURL(blob)
      previewUrlRef.current = url
      setPreview({
        key,
        fileName: version.originalFileName,
        contentType: version.contentType || blob.type || "",
        url,
      })
    } catch (error) {
      setActionError(errorMessage(error, "Unable to load the preview."))
    } finally {
      setPreviewLoading(current => current === key ? null : current)
    }
  }

  async function downloadVersion(doc: EmployeeDocument, version: EmployeeDocumentVersion) {
    const key = `${doc.id}:${version.id}`
    setActionError("")
    setNotice("")
    if (typeof URL.createObjectURL !== "function") {
      setActionError("Download is not supported in this browser.")
      return
    }
    setDownloadingKey(key)
    try {
      const blob = selfService
        ? await fetchMyDocumentContent(doc.id, version.id, "attachment")
        : await fetchDocumentContent(employeeId, doc.id, version.id, "attachment")
      const url = URL.createObjectURL(blob)
      const anchor = document.createElement("a")
      anchor.href = url
      anchor.download = version.originalFileName
      document.body.appendChild(anchor)
      anchor.click()
      anchor.remove()
      window.setTimeout(() => URL.revokeObjectURL(url), 0)
    } catch (error) {
      setActionError(errorMessage(error, "Unable to download the file."))
    } finally {
      setDownloadingKey(current => current === key ? null : current)
    }
  }

  function pickUploadFile(file: File | null) {
    setUploadFile(file)
    setAllowDuplicateUpload(false)
    setUploadError("")
    const type = activeTypes.find(item => item.id === uploadTypeId)
    setUploadFileError(file ? validateDocumentFile(file, type) ?? "" : "")
  }

  function pickReplaceFile(file: File | null, documentTypeId: string) {
    setReplaceFile(file)
    setAllowDuplicateReplace(false)
    setReplaceError("")
    const type = types.find(item => item.id === documentTypeId)
    setReplaceFileError(file ? validateDocumentFile(file, type) ?? "" : "")
  }

  function closeUploadPanel() {
    if (uploadMutation.isPending) return
    setUploadOpen(false)
    setUploadError("")
    setAllowDuplicateUpload(false)
    setUploadFileError("")
    setUploadFile(null)
    setUploadIssueDate("")
    setUploadIssuingAuthority("")
    setUploadExpiration("")
    setUploadRemarks("")
    setUploadTypeId("")
    setUploadProgress(null)
  }

  async function handleUpload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setUploadError("")
    const selectedType = activeTypes.find(type => type.id === uploadTypeId)
    if (!selectedType) {
      setUploadError("Select a document type.")
      return
    }
    const fileError = validateDocumentFile(uploadFile, selectedType)
    if (fileError) {
      setUploadFileError(fileError)
      return
    }
    if (selectedType.requiresExpiration && !uploadExpiration &&
      !(uploadIssueDate && selectedType.validityPeriodDays)) {
      setUploadError("Enter an expiration date for this document type.")
      return
    }
    setUploadProgress(0)
    try {
      await uploadMutation.mutateAsync({
        file: uploadFile!,
        documentTypeId: uploadTypeId,
        issueDate: uploadIssueDate || null,
        issuingAuthority: uploadIssuingAuthority || null,
        expirationDate: uploadExpiration || null,
        remarks: uploadRemarks || null,
        allowDuplicate: allowDuplicateUpload,
        onProgress: setUploadProgress,
      })
      setUploadOpen(false)
      setUploadFile(null)
      setUploadIssueDate("")
      setUploadIssuingAuthority("")
      setUploadExpiration("")
      setUploadRemarks("")
      setAllowDuplicateUpload(false)
      setUploadTypeId("")
      setUploadProgress(null)
      setNotice("Document uploaded.")
    } catch (error) {
      const message = errorMessage(error, "Unable to upload the document.")
      if (message.includes("An identical file already exists")) {
        setAllowDuplicateUpload(true)
        setUploadError(`${message} Submit again to confirm a separate record.`)
      } else setUploadError(message)
      setUploadProgress(null)
    }
  }

  function openReplacePanel(doc: EmployeeDocument) {
    setActionError("")
    setEditingMetaId(null)
    setReplaceFile(null)
    setReplaceFileError("")
    setReplaceError("")
    setAllowDuplicateReplace(false)
    setReplaceProgress(null)
    setReplaceIssueDate(doc.issueDate ?? "")
    setReplaceIssuingAuthority(doc.issuingAuthority ?? "")
    setReplaceExpiration(doc.expirationDate ?? "")
    setReplaceRemarks(doc.remarks ?? "")
    setReplacingId(doc.id)
  }

  function closeReplacePanel() {
    if (replaceMutation.isPending) return
    setReplacingId(null)
    setReplaceFile(null)
    setReplaceIssueDate("")
    setReplaceIssuingAuthority("")
    setReplaceExpiration("")
    setReplaceRemarks("")
    setReplaceFileError("")
    setReplaceError("")
    setReplaceIssueDate("")
    setReplaceIssuingAuthority("")
    setAllowDuplicateReplace(false)
    setReplaceProgress(null)
  }

  async function handleReplace(event: React.FormEvent<HTMLFormElement>, doc: EmployeeDocument) {
    event.preventDefault()
    setReplaceError("")
    const documentType = types.find(type => type.id === doc.documentTypeId)
    const fileError = validateDocumentFile(replaceFile, documentType)
    if (fileError) {
      setReplaceFileError(fileError)
      return
    }
    if (documentType?.requiresExpiration && !replaceExpiration &&
      !(replaceIssueDate && documentType.validityPeriodDays)) {
      setReplaceError("Enter an expiration date for this document type.")
      return
    }
    setReplaceProgress(0)
    try {
      await replaceMutation.mutateAsync({
        documentId: doc.id,
        file: replaceFile!,
        issueDate: replaceIssueDate || null,
        issuingAuthority: replaceIssuingAuthority || null,
        expirationDate: replaceExpiration || null,
        remarks: replaceRemarks || null,
        allowDuplicate: allowDuplicateReplace,
        rowVersion: doc.rowVersion,
        onProgress: setReplaceProgress,
      })
      setReplacingId(null)
      setReplaceFile(null)
      setReplaceIssueDate("")
      setReplaceIssuingAuthority("")
      setReplaceExpiration("")
      setReplaceRemarks("")
      setAllowDuplicateReplace(false)
      setReplaceProgress(null)
      setNotice("Document replaced. A new version was saved.")
    } catch (error) {
      const message = errorMessage(error, "Unable to replace the document.")
      if (message.includes("An identical file already exists")) {
        setAllowDuplicateReplace(true)
        setReplaceError(`${message} Submit again to confirm a separate version.`)
      } else setReplaceError(message)
      setReplaceProgress(null)
    }
  }

  function openMetadataEditor(doc: EmployeeDocument) {
    setActionError("")
    setReplacingId(null)
    setMetaTypeId(doc.documentTypeId)
    setMetaIssueDate(doc.issueDate ?? "")
    setMetaIssuingAuthority(doc.issuingAuthority ?? "")
    setMetaExpiration(doc.expirationDate ?? "")
    setMetaRemarks(doc.remarks ?? "")
    setMetaError("")
    setEditingMetaId(doc.id)
  }

  async function handleMetadata(event: React.FormEvent<HTMLFormElement>, doc: EmployeeDocument) {
    event.preventDefault()
    setMetaError("")
    const metadataType = types.find(type => type.id === metaTypeId)
    if (metadataType?.requiresExpiration && !metaExpiration &&
      !(metaIssueDate && metadataType.validityPeriodDays)) {
      setMetaError("Enter an expiration date for this document type.")
      return
    }
    const parsed = documentMetadataFormSchema.safeParse({
      documentTypeId: metaTypeId,
      issueDate: metaIssueDate,
      issuingAuthority: metaIssuingAuthority,
      expirationDate: metaExpiration,
      remarks: metaRemarks,
    })
    if (!parsed.success) {
      setMetaError(parsed.error.issues[0]?.message ?? "Check the document details.")
      return
    }
    try {
      await metadataMutation.mutateAsync({
        documentId: doc.id,
        values: toDocumentMetadataPayload(parsed.data, doc.rowVersion),
      })
      setEditingMetaId(null)
      setNotice("Document details updated.")
    } catch (error) {
      setMetaError(errorMessage(error, "Unable to update the document details."))
    }
  }

  async function handleReview(event: React.FormEvent<HTMLFormElement>, doc: EmployeeDocument) {
    event.preventDefault()
    setReviewError("")
    if (reviewDecision !== "Verified" && !reviewReason.trim()) {
      setReviewError("A reason is required for rejection or correction.")
      return
    }
    try {
      await reviewMutation.mutateAsync({
        documentId: doc.id,
        decision: reviewDecision,
        reason: reviewReason.trim() || null,
        rowVersion: doc.rowVersion,
      })
      setReviewingId(null)
      setReviewReason("")
      setNotice(`Document ${reviewDecision === "NeedsCorrection" ? "returned for correction" : reviewDecision.toLowerCase()}.`)
    } catch (error) {
      setReviewError(errorMessage(error, "Unable to review this document."))
    }
  }

  async function toggleStatus(doc: EmployeeDocument) {
    setActionError("")
    setNotice("")
    const nextStatus = doc.status === "Archived" ? "Active" : "Archived"
    try {
      await statusMutation.mutateAsync({ documentId: doc.id, status: nextStatus, rowVersion: doc.rowVersion })
      setNotice(nextStatus === "Archived" ? "Document archived." : "Document restored.")
    } catch (error) {
      setActionError(errorMessage(error, "Unable to update the document status."))
    }
  }

  function openTypeCreate() {
    setTypeError("")
    setTypeForm({
      id: null,
      rowVersion: "",
      code: "",
      name: "",
      description: "",
      category: "OTHER",
      isRequired: false,
      allowsEmployeeSelfService: false,
      requiredDepartmentId: "",
      requiredPositionId: "",
      requiredEmploymentTypeId: "",
      requiredEmploymentStatusId: "",
      dueWithinDays: "",
      gracePeriodDays: "0",
      allowsExemption: false,
      requiresExpiration: false,
      expirationReminderDays: "30",
      validityPeriodDays: "",
      maxFileSizeMb: "",
      allowedExtensions: ".pdf,.jpg,.jpeg,.png,.docx",
      isActive: true,
      sortOrder: String(types.length + 1),
    })
  }

  function openTypeEdit(type: EmployeeDocumentType) {
    setTypeError("")
    setTypeForm({
      id: type.id,
      rowVersion: type.rowVersion,
      code: type.code,
      name: type.name,
      description: type.description ?? "",
      category: type.category,
      isRequired: type.isRequired,
      allowsEmployeeSelfService: type.allowsEmployeeSelfService,
      requiredDepartmentId: type.requiredDepartmentId ?? "",
      requiredPositionId: type.requiredPositionId ?? "",
      requiredEmploymentTypeId: type.requiredEmploymentTypeId ?? "",
      requiredEmploymentStatusId: type.requiredEmploymentStatusId ?? "",
      dueWithinDays: type.dueWithinDays == null ? "" : String(type.dueWithinDays),
      gracePeriodDays: String(type.gracePeriodDays),
      allowsExemption: type.allowsExemption,
      requiresExpiration: type.requiresExpiration,
      expirationReminderDays: String(type.expirationReminderDays),
      validityPeriodDays: type.validityPeriodDays == null ? "" : String(type.validityPeriodDays),
      maxFileSizeMb: type.maxFileSizeBytes == null ? "" :
        String(Number((type.maxFileSizeBytes / (1024 * 1024)).toFixed(2))),
      allowedExtensions: type.allowedExtensions,
      isActive: type.isActive,
      sortOrder: String(type.sortOrder),
    })
  }

  async function handleTypeSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!typeForm) return
    setTypeError("")
    if (typeForm.isRequired && [
      departmentsQuery, positionsQuery, employmentTypesQuery, employmentStatusesQuery,
    ].some(query => query.isPending || query.isError)) {
      setTypeError("Wait for requirement reference data to load successfully before saving.")
      return
    }
    const parsed = documentTypeFormSchema.safeParse({
      code: typeForm.code,
      name: typeForm.name,
      description: typeForm.description,
      category: typeForm.category,
      isRequired: typeForm.isRequired,
      allowsEmployeeSelfService: typeForm.allowsEmployeeSelfService,
      requiredDepartmentId: typeForm.requiredDepartmentId,
      requiredPositionId: typeForm.requiredPositionId,
      requiredEmploymentTypeId: typeForm.requiredEmploymentTypeId,
      requiredEmploymentStatusId: typeForm.requiredEmploymentStatusId,
      dueWithinDays: typeForm.dueWithinDays,
      gracePeriodDays: typeForm.gracePeriodDays,
      allowsExemption: typeForm.allowsExemption,
      requiresExpiration: typeForm.requiresExpiration,
      expirationReminderDays: typeForm.expirationReminderDays,
      validityPeriodDays: typeForm.validityPeriodDays,
      maxFileSizeMb: typeForm.maxFileSizeMb,
      allowedExtensions: typeForm.allowedExtensions,
      isActive: typeForm.isActive,
      sortOrder: typeForm.sortOrder,
    })
    if (!parsed.success) {
      setTypeError(parsed.error.issues[0]?.message ?? "Check the document type details.")
      return
    }
    try {
      if (typeForm.id) {
        await typeMutation.mutateAsync({
          kind: "update",
          id: typeForm.id,
          values: toDocumentTypePayload(parsed.data, typeForm.rowVersion),
        })
      } else {
        await typeMutation.mutateAsync({ kind: "create", values: toDocumentTypePayload(parsed.data) })
      }
      setTypeForm(null)
      setNotice("Document type saved.")
    } catch (error) {
      setTypeError(errorMessage(error, "Unable to save the document type."))
    }
  }

  async function toggleTypeStatus(type: EmployeeDocumentType) {
    setTypeError("")
    setNotice("")
    try {
      await typeMutation.mutateAsync({
        kind: "status",
        id: type.id,
        isActive: !type.isActive,
        rowVersion: type.rowVersion,
      })
      setNotice(type.isActive ? "Document type deactivated." : "Document type activated.")
    } catch (error) {
      setTypeError(errorMessage(error, "Unable to update the document type."))
    }
  }

  async function removeType(type: EmployeeDocumentType) {
    setTypeError("")
    setNotice("")
    try {
      await typeMutation.mutateAsync({ kind: "delete", id: type.id })
      if (typeForm?.id === type.id) setTypeForm(null)
      setNotice("Document type deleted.")
    } catch (error) {
      setTypeError(errorMessage(error, "Unable to delete the document type."))
    }
  }

  function selectTypeOptions(currentTypeId?: string): EmployeeDocumentType[] {
    if (!currentTypeId || activeTypes.some(type => type.id === currentTypeId)) return activeTypes
    return types
  }

  return <div className="space-y-4">
    <div className="flex flex-wrap items-start justify-between gap-2">
      <div>
        <h3 id="profile-documents-heading" className="text-sm font-semibold text-foreground">
          {selfService ? "My documents" : "Personnel documents"}
        </h3>
        <p className="text-xs text-muted-foreground">
          {selfService
            ? "Your available documents, verification results, expiration dates and version history."
            : "Private 201 records with upload validation, preview, download, replacement and version history."}
        </p>
      </div>
      {(editable || canSubmitDocuments) && <div className="flex flex-wrap gap-2">
        {editable && <Button type="button" variant="outline" size="sm"
          onClick={() => {
            setTypesOpen(open => !open)
            setTypeForm(null)
            setTypeError("")
          }}>
          {typesOpen ? "Hide document types" : "Manage document types"}
        </Button>}
        {canSubmitDocuments && <Button type="button" size="sm" onClick={() => {
          setUploadOpen(open => !open)
          setUploadError("")
          setActionError("")
        }}>
          <Upload size={14} aria-hidden="true"/> {uploadOpen ? "Close upload" : "Upload document"}
        </Button>}
      </div>}
    </div>

    {notice && <Alert variant="success" role="status">{notice}</Alert>}
    {actionError && <Alert variant="destructive">{actionError}</Alert>}

    {preview && <section aria-label="Document preview" className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">Preview: {preview.fileName}</h4>
        <Button type="button" variant="outline" size="xs" onClick={closePreview}>Close preview</Button>
      </div>
      {previewKind(preview.contentType, preview.fileName) === "pdf"
        ? <iframe title={`Preview of ${preview.fileName}`} src={preview.url}
          className="h-96 w-full rounded border border-border bg-background"/>
        : previewKind(preview.contentType, preview.fileName) === "image"
          ? <img src={preview.url} alt={`Preview of ${preview.fileName}`}
            className="max-h-96 w-auto rounded border border-border bg-background"/>
          : <p className="text-sm text-muted-foreground">
            Inline preview is not available for this file type. Download the file to view it.
          </p>}
    </section>}

    {canSubmitDocuments && uploadOpen && <form onSubmit={handleUpload} className="space-y-3 rounded-lg border border-border bg-card p-4"
      aria-label="Upload document form">
      <h4 className="text-sm font-semibold text-foreground">Upload document</h4>
      {uploadError && <Alert variant="destructive">{uploadError}</Alert>}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Document type" htmlFor="document-upload-type" required>
          <Select id="document-upload-type" value={uploadTypeId}
            onChange={event => {
              const nextTypeId = event.target.value
              setUploadTypeId(nextTypeId)
              setAllowDuplicateUpload(false)
              setUploadError("")
              const nextType = activeTypes.find(type => type.id === nextTypeId)
              setUploadFileError(uploadFile ? validateDocumentFile(uploadFile, nextType) ?? "" : "")
            }} disabled={uploadMutation.isPending}>
            <option value="">Select a document type</option>
            {activeTypes.map(type => <option key={type.id} value={type.id}>{type.name}</option>)}
          </Select>
        </FormField>
        <FormField label="Issue date" htmlFor="document-upload-issue-date">
          <Input id="document-upload-issue-date" type="date" value={uploadIssueDate}
            onChange={event => setUploadIssueDate(event.target.value)} disabled={uploadMutation.isPending}/>
        </FormField>
        <FormField label="Issuing authority" htmlFor="document-upload-issuer">
          <Input id="document-upload-issuer" value={uploadIssuingAuthority} maxLength={200}
            onChange={event => setUploadIssuingAuthority(event.target.value)} disabled={uploadMutation.isPending}/>
        </FormField>
        <FormField label="Expiration date" htmlFor="document-upload-expiration"
          required={Boolean(activeTypes.find(type => type.id === uploadTypeId)?.requiresExpiration &&
            !(uploadIssueDate && activeTypes.find(type => type.id === uploadTypeId)?.validityPeriodDays))}
          description="If omitted, the configured validity period is calculated from the issue date.">
          <Input id="document-upload-expiration" type="date" value={uploadExpiration}
            onChange={event => setUploadExpiration(event.target.value)} disabled={uploadMutation.isPending}/>
        </FormField>
      </div>
      <FormField label="Remarks" htmlFor="document-upload-remarks">
        <Input id="document-upload-remarks" value={uploadRemarks} maxLength={1000}
          onChange={event => setUploadRemarks(event.target.value)} disabled={uploadMutation.isPending}/>
      </FormField>
      <FormField label="File" htmlFor="document-upload-file" required error={uploadFileError || undefined}
        description={`Allowed: ${activeTypes.find(type => type.id === uploadTypeId)?.allowedExtensions ??
          ".pdf,.jpg,.jpeg,.png,.docx"} · Maximum ${
          ((Math.min(DOCUMENT_MAX_FILE_SIZE_BYTES,
            activeTypes.find(type => type.id === uploadTypeId)?.maxFileSizeBytes ?? DOCUMENT_MAX_FILE_SIZE_BYTES)) /
            (1024 * 1024)).toFixed(2).replace(/\.?0+$/, "")} MB. Server validates file contents before storage.`}>
        <Input id="document-upload-file" type="file" accept={DOCUMENT_FILE_ACCEPT}
          onChange={event => pickUploadFile(event.target.files?.[0] ?? null)} disabled={uploadMutation.isPending}/>
      </FormField>
      {uploadProgress !== null && <UploadProgress percent={uploadProgress} label="Uploading document"/>}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" onClick={closeUploadPanel} disabled={uploadMutation.isPending}>
          Cancel
        </Button>
        <Button type="submit" disabled={uploadMutation.isPending || Boolean(uploadFileError)}>
          {uploadMutation.isPending ? "Uploading…" : allowDuplicateUpload ? "Upload separate copy" : "Upload file"}
        </Button>
      </div>
    </form>}

    {editable && typesOpen && <section aria-label="Document type management"
      className="space-y-3 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-sm font-semibold text-foreground">Document types</h4>
        {!typeForm && <Button type="button" variant="outline" size="sm" onClick={openTypeCreate}>
          <Plus size={14} aria-hidden="true"/> Add document type
        </Button>}
      </div>
      {typeError && <Alert variant="destructive">{typeError}</Alert>}
      {typeForm && <form onSubmit={handleTypeSubmit} className="space-y-3 rounded-lg border border-border bg-muted/20 p-3"
        aria-label="Document type form">
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Document type code" htmlFor="document-type-code" required>
            <Input id="document-type-code" value={typeForm.code}
              onChange={event => setTypeForm({ ...typeForm, code: event.target.value })}
              disabled={typeMutation.isPending}/>
          </FormField>
          <FormField label="Document type name" htmlFor="document-type-name" required>
            <Input id="document-type-name" value={typeForm.name}
              onChange={event => setTypeForm({ ...typeForm, name: event.target.value })}
              disabled={typeMutation.isPending}/>
          </FormField>
        </div>
        <FormField label="Document category" htmlFor="document-type-category" required>
          <Select id="document-type-category" value={typeForm.category}
            onChange={event => setTypeForm({ ...typeForm, category: event.target.value })}
            disabled={typeMutation.isPending}>
            {CATEGORY_OPTIONS.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </Select>
        </FormField>
        <FormField label="Document type description" htmlFor="document-type-description">
          <Input id="document-type-description" value={typeForm.description}
            onChange={event => setTypeForm({ ...typeForm, description: event.target.value })}
            disabled={typeMutation.isPending}/>
        </FormField>
        {typeForm.isRequired && <div className="space-y-3 rounded-md border border-border p-3">
          <h5 className="text-sm font-medium text-foreground">Requirement applicability and deadline</h5>
          <p className="text-xs text-muted-foreground">
            Empty scope fields apply to all employees. Selected filters are combined. Due dates are measured from the current employment start date.
          </p>
          {(departmentsQuery.isError || positionsQuery.isError || employmentTypesQuery.isError ||
            employmentStatusesQuery.isError) && <Alert variant="destructive">
            Reference data could not be loaded. Retry the page before configuring requirement scope.
          </Alert>}
          <div className="grid gap-3 sm:grid-cols-2">
            <FormField label="Department" htmlFor="document-type-required-department">
              <Select id="document-type-required-department" value={typeForm.requiredDepartmentId}
                onChange={event => setTypeForm({ ...typeForm, requiredDepartmentId: event.target.value })}
                disabled={typeMutation.isPending}>
                <option value="">All departments</option>
                {(departmentsQuery.data ?? []).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Position" htmlFor="document-type-required-position">
              <Select id="document-type-required-position" value={typeForm.requiredPositionId}
                onChange={event => setTypeForm({ ...typeForm, requiredPositionId: event.target.value })}
                disabled={typeMutation.isPending}>
                <option value="">All positions</option>
                {(positionsQuery.data ?? []).map(item => <option key={item.id} value={item.id}>{item.title}</option>)}
              </Select>
            </FormField>
            <FormField label="Employment type" htmlFor="document-type-required-employment-type">
              <Select id="document-type-required-employment-type" value={typeForm.requiredEmploymentTypeId}
                onChange={event => setTypeForm({ ...typeForm, requiredEmploymentTypeId: event.target.value })}
                disabled={typeMutation.isPending}>
                <option value="">All employment types</option>
                {(employmentTypesQuery.data ?? []).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Employment status" htmlFor="document-type-required-employment-status">
              <Select id="document-type-required-employment-status" value={typeForm.requiredEmploymentStatusId}
                onChange={event => setTypeForm({ ...typeForm, requiredEmploymentStatusId: event.target.value })}
                disabled={typeMutation.isPending}>
                <option value="">All employment statuses</option>
                {(employmentStatusesQuery.data ?? []).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </Select>
            </FormField>
            <FormField label="Due after employment start (days)" htmlFor="document-type-due-days">
              <Input id="document-type-due-days" inputMode="numeric" value={typeForm.dueWithinDays}
                onChange={event => setTypeForm({ ...typeForm, dueWithinDays: event.target.value })}
                disabled={typeMutation.isPending}/>
            </FormField>
            <FormField label="Grace period (days)" htmlFor="document-type-grace-days">
              <Input id="document-type-grace-days" inputMode="numeric" value={typeForm.gracePeriodDays}
                onChange={event => setTypeForm({ ...typeForm, gracePeriodDays: event.target.value })}
                disabled={typeMutation.isPending}/>
            </FormField>
          </div>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={typeForm.allowsExemption}
              onChange={event => setTypeForm({ ...typeForm, allowsExemption: event.target.checked })}
              disabled={typeMutation.isPending}/>
            Authorized exemptions allowed
          </label>
        </div>}
        <FormField label="Sort order" htmlFor="document-type-sort-order" required>
          <Input id="document-type-sort-order" inputMode="numeric" value={typeForm.sortOrder}
            onChange={event => setTypeForm({ ...typeForm, sortOrder: event.target.value })}
            disabled={typeMutation.isPending}/>
        </FormField>
        <label className="flex items-center gap-2 text-sm text-foreground">
          <input type="checkbox" className="size-4 accent-primary" checked={typeForm.allowsEmployeeSelfService}
            onChange={event => setTypeForm({ ...typeForm, allowsEmployeeSelfService: event.target.checked })}
            disabled={typeMutation.isPending}/>
          Employees may submit this document type for themselves
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField label="Default validity (days)" htmlFor="document-type-validity-days"
            description="Optional policy value, up to 36500 days.">
            <Input id="document-type-validity-days" inputMode="numeric" value={typeForm.validityPeriodDays}
              onChange={event => setTypeForm({ ...typeForm, validityPeriodDays: event.target.value })}
              disabled={typeMutation.isPending || !typeForm.requiresExpiration}/>
          </FormField>
          <FormField label="Expiration reminder (days before expiry)" htmlFor="document-type-expiration-reminder-days"
            description="Company-local date reminder window; set 0 to alert only on the expiration date.">
            <Input id="document-type-expiration-reminder-days" inputMode="numeric"
              value={typeForm.expirationReminderDays}
              onChange={event => setTypeForm({ ...typeForm, expirationReminderDays: event.target.value })}
              disabled={typeMutation.isPending || !typeForm.requiresExpiration}/>
          </FormField>
          <FormField label="Maximum file size (MB)" htmlFor="document-type-max-file-size"
            description="Optional; the system-wide limit still applies.">
            <Input id="document-type-max-file-size" type="number" min="0.01" max="100" step="0.01"
              value={typeForm.maxFileSizeMb}
              onChange={event => setTypeForm({ ...typeForm, maxFileSizeMb: event.target.value })}
              disabled={typeMutation.isPending}/>
          </FormField>
        </div>
        <FormField label="Allowed extensions" htmlFor="document-type-extensions"
          description="Comma-separated: .pdf, .jpg, .jpeg, .png, .docx">
          <Input id="document-type-extensions" value={typeForm.allowedExtensions}
            onChange={event => setTypeForm({ ...typeForm, allowedExtensions: event.target.value })}
            disabled={typeMutation.isPending}/>
        </FormField>
        <div className="flex flex-wrap gap-4">
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={typeForm.isRequired}
              onChange={event => setTypeForm({
                ...typeForm,
                isRequired: event.target.checked,
                ...(!event.target.checked ? {
                  requiredDepartmentId: "",
                  requiredPositionId: "",
                  requiredEmploymentTypeId: "",
                  requiredEmploymentStatusId: "",
                  dueWithinDays: "",
                  gracePeriodDays: "0",
                  allowsExemption: false,
                } : {}),
              })}
              disabled={typeMutation.isPending}/>
            Required document type
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={typeForm.requiresExpiration}
              onChange={event => setTypeForm({
                ...typeForm,
                requiresExpiration: event.target.checked,
                validityPeriodDays: event.target.checked ? typeForm.validityPeriodDays : "",
              })}
              disabled={typeMutation.isPending}/>
            Expiration date required
          </label>
          <label className="flex items-center gap-2 text-sm text-foreground">
            <input type="checkbox" className="size-4 accent-primary" checked={typeForm.isActive}
              onChange={event => setTypeForm({ ...typeForm, isActive: event.target.checked })}
              disabled={typeMutation.isPending}/>
            Active
          </label>
        </div>
        <div className="flex flex-wrap justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setTypeForm(null)} disabled={typeMutation.isPending}>
            Cancel
          </Button>
          <Button type="submit" disabled={typeMutation.isPending}>
            {typeMutation.isPending ? "Saving…" : "Save document type"}
          </Button>
        </div>
      </form>}
      {typesQuery.isPending
        ? <p role="status">Loading document types…</p>
        : typesQuery.isError
          ? <Alert variant="destructive">{typesQuery.error.message}</Alert>
          : types.length === 0
            ? <p className="text-sm text-muted-foreground">No document types are configured.</p>
            : <ul className="divide-y divide-border rounded-lg border border-border">
              {types.map(type => <li key={type.id} className="flex flex-wrap items-start justify-between gap-2 p-2.5">
                <div className="min-w-0 space-y-0.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-medium text-foreground">{type.name}</span>
                    <Badge variant="outline">{type.code}</Badge>
                    <Badge variant="muted">{type.category.replaceAll("-", " ")}</Badge>
                    {type.isRequired && <Badge variant="info">Required</Badge>}
                    {type.requiresExpiration && <Badge variant="warning">Expiration required</Badge>}
                    <Badge variant={type.isActive ? "success" : "muted"}>
                      {type.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    {type.description || "No description."} · {type.documentCount}
                    {type.documentCount === 1 ? " document" : " documents"}
                  </p>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <Button type="button" variant="outline" size="xs"
                    aria-label={`Edit document type ${type.name}`} onClick={() => openTypeEdit(type)}>
                    <Pencil size={12} aria-hidden="true"/> Edit
                  </Button>
                  <Button type="button" variant="outline" size="xs"
                    aria-label={`${type.isActive ? "Deactivate" : "Activate"} document type ${type.name}`}
                    onClick={() => void toggleTypeStatus(type)} disabled={typeMutation.isPending}>
                    {type.isActive ? "Deactivate" : "Activate"}
                  </Button>
                  <Button type="button" variant="destructive" size="xs"
                    aria-label={`Delete document type ${type.name}`}
                    onClick={() => void removeType(type)}
                    disabled={typeMutation.isPending || type.documentCount > 0}>
                    <Trash2 size={12} aria-hidden="true"/> Delete
                  </Button>
                </div>
              </li>)}
            </ul>}
      {typesQuery.isError && <Button type="button" variant="outline" size="sm"
        onClick={() => void typesQuery.refetch()} disabled={typesQuery.isFetching}>Retry</Button>}
    </section>}

    {!selfService && canReadDocuments && canReadRecruitmentCandidates && <section
      aria-label="Recruitment source documents" className="space-y-2 rounded-lg border border-border bg-card p-3">
      <div>
        <h3 className="text-sm font-semibold">Recruitment source documents</h3>
        <p className="text-xs text-muted-foreground">
          Authorized references to original Recruitment files. Files remain owned by Recruitment and are not copied into Employee Files.
        </p>
      </div>
      {recruitmentCandidateFilesQuery.isPending ? <p role="status">Loading source documents…</p>
        : recruitmentCandidateFilesQuery.error ? <div className="space-y-2">
          <Alert variant="destructive">{errorMessage(recruitmentCandidateFilesQuery.error, "Unable to load source documents.")}</Alert>
          <Button type="button" variant="outline" size="sm"
            onClick={() => void recruitmentCandidateFilesQuery.refetch()}
            disabled={recruitmentCandidateFilesQuery.isFetching}>Retry</Button>
        </div>
          : recruitmentCandidateFilesQuery.data?.length ? <ul className="space-y-2">
            {recruitmentCandidateFilesQuery.data.map(file => <li key={file.id}
              className="flex flex-wrap items-center justify-between gap-2 rounded-md border p-2">
              <span className="text-sm">{file.purpose}: {file.name}</span>
              <Button type="button" size="sm" variant="outline"
                disabled={downloadingCandidateFileId === file.id}
                onClick={() => void downloadCandidateFile(file.id, file.name)}>
                {downloadingCandidateFileId === file.id ? "Downloading…" : "Download"}
              </Button>
            </li>)}
          </ul> : <p className="text-sm text-muted-foreground">No Recruitment source documents are linked to this employee.</p>}
    </section>}

    {documentsQuery.isPending
      ? <p role="status">Loading personnel documents…</p>
      : documentsQuery.isError
        ? <div className="space-y-3">
          <Alert variant="destructive">{documentsQuery.error.message}</Alert>
          <Button type="button" variant="outline" onClick={() => void documentsQuery.refetch()}
            disabled={documentsQuery.isFetching}>Retry</Button>
        </div>
        : documents.length === 0
          ? <p className="text-sm text-muted-foreground">No personnel documents are recorded.</p>
          : <>
            <section aria-label="Expiration reminders" className="space-y-2 rounded-lg border border-border bg-card p-3">
              <div>
                <h4 className="text-sm font-semibold">Expiration reminders</h4>
                <p className="text-xs text-muted-foreground">
                  Verified files use each document type&apos;s reminder period and the company&apos;s local date.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button type="button" size="xs" variant={expirationFilter === "all" ? "default" : "outline"}
                  aria-pressed={expirationFilter === "all"} onClick={() => setExpirationFilter("all")}>
                  All files ({documents.length})
                </Button>
                <Button type="button" size="xs" variant={expirationFilter === "expiring" ? "default" : "outline"}
                  aria-pressed={expirationFilter === "expiring"} onClick={() => setExpirationFilter("expiring")}>
                  Expiring soon ({expiringDocuments.length})
                </Button>
                <Button type="button" size="xs" variant={expirationFilter === "expired" ? "default" : "outline"}
                  aria-pressed={expirationFilter === "expired"} onClick={() => setExpirationFilter("expired")}>
                  Expired ({expiredDocuments.length})
                </Button>
              </div>
            </section>
            {visibleDocuments.length === 0
              ? <p className="text-sm text-muted-foreground">No documents match this expiration filter.</p>
              : <ul className="space-y-3">
            {visibleDocuments.map(doc => {
              const currentVersion = doc.versions.find(version => version.id === doc.currentVersionId) ??
                doc.versions[0]
              const documentKey = doc.id
              return <li key={doc.id} className="space-y-3 rounded-lg border border-border bg-card p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <FileText size={16} className="text-muted-foreground" aria-hidden="true"/>
                      <Badge variant="outline">{doc.documentTypeName || doc.documentTypeCode}</Badge>
                      <p className="break-all text-sm font-medium text-foreground">{doc.originalFileName}</p>
                      {doc.status === "Archived" && <Badge variant="muted">Archived</Badge>}
                      <Badge variant={doc.verificationStatus === "Verified" ? "success" :
                        doc.verificationStatus === "Rejected" ? "destructive" : "warning"}>
                        {doc.verificationStatus === "NeedsCorrection" ? "Needs correction" : doc.verificationStatus}
                      </Badge>
                      {doc.isExpired
                        ? <Badge variant="destructive">Expired</Badge>
                        : doc.isExpiringSoon
                          ? <Badge variant="warning">Expiring soon</Badge>
                          : <Badge variant="success">Active</Badge>}
                    </div>
                    <p className="text-xs text-muted-foreground">
                      {`Uploaded ${formatDate(doc.uploadedAtUtc)} · ${formatFileSize(doc.fileSize)} · ${doc.contentType} · ${doc.issueDate ? `Issued ${doc.issueDate}` : "Issue date not recorded"} · ${doc.expirationDate ? `Expires ${doc.expirationDate}` : "No expiration"} · Version ${doc.versionCount}`}
                    </p>
                    {doc.issuingAuthority && <p className="text-xs text-muted-foreground">
                      Issuing authority: {doc.issuingAuthority}
                    </p>}
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {currentVersion && <>
                      <Button type="button" variant="outline" size="xs"
                        aria-label={`Preview ${doc.originalFileName}`}
                        onClick={() => void openPreview(doc, currentVersion)}
                        disabled={previewLoading === `${documentKey}:${currentVersion.id}`}>
                        <Eye size={12} aria-hidden="true"/>
                        {previewLoading === `${documentKey}:${currentVersion.id}` ? "Loading…" : "Preview"}
                      </Button>
                      <Button type="button" variant="outline" size="xs"
                        aria-label={`Download ${doc.originalFileName}`}
                        onClick={() => void downloadVersion(doc, currentVersion)}
                        disabled={downloadingKey === `${documentKey}:${currentVersion.id}`}>
                        <Download size={12} aria-hidden="true"/>
                        {downloadingKey === `${documentKey}:${currentVersion.id}` ? "Downloading…" : "Download"}
                      </Button>
                    </>}
                    <Button type="button" variant="outline" size="xs"
                      aria-label={`Version history for ${doc.originalFileName}`}
                      onClick={() => setHistoryId(historyId === doc.id ? null : doc.id)}>
                      <History size={12} aria-hidden="true"/> History ({doc.versionCount})
                    </Button>
                    {((editable && doc.status !== "Archived") || (selfService && canReplaceSelf(doc))) && <Button type="button" variant="outline" size="xs"
                      aria-label={`Replace ${doc.originalFileName}`}
                      onClick={() => openReplacePanel(doc)}>
                      <Upload size={12} aria-hidden="true"/> Replace
                    </Button>}
                    {editable && <Button type="button" variant="outline" size="xs"
                      aria-label={`Edit metadata for ${doc.originalFileName}`}
                      onClick={() => openMetadataEditor(doc)}>
                      <Pencil size={12} aria-hidden="true"/> Edit metadata
                    </Button>}
                    {canVerify && doc.status !== "Archived" && doc.verificationStatus === "Pending" &&
                      <Button type="button" variant="outline" size="xs"
                        onClick={() => {
                          setReviewingId(reviewingId === doc.id ? null : doc.id)
                          setReviewDecision("Verified")
                          setReviewReason("")
                          setReviewError("")
                        }}>
                        Review
                      </Button>}
                    {editable && <Button type="button" variant="outline" size="xs"
                      aria-label={`${doc.status === "Archived" ? "Restore" : "Archive"} ${doc.originalFileName}`}
                      onClick={() => void toggleStatus(doc)} disabled={statusMutation.isPending}>
                      {doc.status === "Archived" ? "Restore" : "Archive"}
                    </Button>}
                  </div>
                </div>

                {historyId === doc.id && <section aria-label={`Version history for ${doc.originalFileName}`}
                  className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">Version history</h4>
                  <ul className="space-y-2">
                    {[...doc.versions].sort((a, b) => b.versionNumber - a.versionNumber).map(version => <li key={version.id}
                      className="flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="min-w-0">
                        <span className="font-medium text-foreground">Version {version.versionNumber}</span>
                        <span className="break-all text-muted-foreground">
                          {` · ${version.originalFileName} · ${formatFileSize(version.fileSize)} · ${formatDate(version.uploadedAtUtc)}`}
                        </span>
                        {version.id === doc.currentVersionId && <Badge variant="info" className="ml-2">Current</Badge>}
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Button type="button" variant="outline" size="xs"
                          aria-label={`Preview version ${version.versionNumber} of ${doc.originalFileName}`}
                          onClick={() => void openPreview(doc, version)}
                          disabled={previewLoading === `${documentKey}:${version.id}`}>
                          <Eye size={12} aria-hidden="true"/>
                          {previewLoading === `${documentKey}:${version.id}` ? "Loading…" : "Preview"}
                        </Button>
                        <Button type="button" variant="outline" size="xs"
                          aria-label={`Download version ${version.versionNumber} of ${doc.originalFileName}`}
                          onClick={() => void downloadVersion(doc, version)}
                          disabled={downloadingKey === `${documentKey}:${version.id}`}>
                          <Download size={12} aria-hidden="true"/>
                          {downloadingKey === `${documentKey}:${version.id}` ? "Downloading…" : "Download"}
                        </Button>
                      </div>
                    </li>)}
                  </ul>
                </section>}

                {doc.verificationHistory.length > 0 && <section
                  aria-label={`Verification history for ${doc.originalFileName}`}
                  className="space-y-2 rounded-lg border border-border bg-muted/20 p-3">
                  <h4 className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                    Verification history
                  </h4>
                  <ul className="space-y-2">
                    {[...doc.verificationHistory].reverse().map((entry, index) => <li key={`${entry.occurredAtUtc}-${index}`}
                      className="text-sm">
                      <span className="font-medium text-foreground">{entry.action.replace(/([A-Z])/g, " $1").trim()}</span>
                      <span className="text-muted-foreground"> · {formatDate(entry.occurredAtUtc)}</span>
                      {entry.reason && canVerify &&
                        <p className="text-xs text-muted-foreground">Reason: {entry.reason}</p>}
                    </li>)}
                  </ul>
                </section>}

                {canVerify && reviewingId === doc.id && <form onSubmit={event => handleReview(event, doc)}
                  className="space-y-3 rounded-lg border border-border bg-muted/20 p-3"
                  aria-label="Review document form">
                  <h4 className="text-sm font-semibold text-foreground">Review document</h4>
                  {reviewError && <Alert variant="destructive">{reviewError}</Alert>}
                  <FormField label="Decision" htmlFor={`review-decision-${doc.id}`} required>
                    <Select id={`review-decision-${doc.id}`} value={reviewDecision}
                      onChange={event => setReviewDecision(event.target.value as typeof reviewDecision)}
                      disabled={reviewMutation.isPending}>
                      <option value="Verified">Verify</option>
                      <option value="Rejected">Reject</option>
                      <option value="NeedsCorrection">Request correction</option>
                    </Select>
                  </FormField>
                  {reviewDecision !== "Verified" && <FormField label="Reason"
                    htmlFor={`review-reason-${doc.id}`} required>
                    <Input id={`review-reason-${doc.id}`} value={reviewReason} maxLength={1000}
                      onChange={event => setReviewReason(event.target.value)}
                      disabled={reviewMutation.isPending}/>
                  </FormField>}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setReviewingId(null)}
                      disabled={reviewMutation.isPending}>Cancel</Button>
                    <Button type="submit" disabled={reviewMutation.isPending ||
                      (reviewDecision !== "Verified" && !reviewReason.trim())}>
                      {reviewMutation.isPending ? "Saving…" : "Save decision"}
                    </Button>
                  </div>
                </form>}

                {((editable && doc.status !== "Archived") || (selfService && canReplaceSelf(doc))) &&
                  replacingId === doc.id && <form onSubmit={event => handleReplace(event, doc)}
                  className="space-y-3 rounded-lg border border-border bg-muted/20 p-3" aria-label="Replace document form">
                  <h4 className="text-sm font-semibold text-foreground">Replace document</h4>
                  <p className="text-xs text-muted-foreground">
                    Uploading a new file creates the next version and keeps earlier versions available.
                  </p>
                  {replaceError && <Alert variant="destructive">{replaceError}</Alert>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Replacement file" htmlFor={`replace-file-${doc.id}`} required
                      error={replaceFileError || undefined} description="The document type's file restrictions apply.">
                      <Input id={`replace-file-${doc.id}`} type="file" accept={DOCUMENT_FILE_ACCEPT}
                        onChange={event => pickReplaceFile(event.target.files?.[0] ?? null, doc.documentTypeId)}
                        disabled={replaceMutation.isPending}/>
                    </FormField>
                    <FormField label="Issue date" htmlFor={`replace-issue-date-${doc.id}`}>
                      <Input id={`replace-issue-date-${doc.id}`} type="date" value={replaceIssueDate}
                        onChange={event => setReplaceIssueDate(event.target.value)}
                        disabled={replaceMutation.isPending}/>
                    </FormField>
                    <FormField label="Issuing authority" htmlFor={`replace-issuer-${doc.id}`}>
                      <Input id={`replace-issuer-${doc.id}`} value={replaceIssuingAuthority} maxLength={200}
                        onChange={event => setReplaceIssuingAuthority(event.target.value)}
                        disabled={replaceMutation.isPending}/>
                    </FormField>
                    <FormField label="Replacement expiration date" htmlFor={`replace-expiration-${doc.id}`}
                      required={Boolean(types.find(type => type.id === doc.documentTypeId)?.requiresExpiration &&
                        !(replaceIssueDate && types.find(type => type.id === doc.documentTypeId)?.validityPeriodDays))}
                      description="If omitted, the configured validity period is calculated from the issue date.">
                      <Input id={`replace-expiration-${doc.id}`} type="date" value={replaceExpiration}
                        onChange={event => setReplaceExpiration(event.target.value)}
                        disabled={replaceMutation.isPending}/>
                    </FormField>
                  </div>
                  <FormField label="Remarks" htmlFor={`replace-remarks-${doc.id}`}>
                    <Input id={`replace-remarks-${doc.id}`} value={replaceRemarks} maxLength={1000}
                      onChange={event => setReplaceRemarks(event.target.value)}
                      disabled={replaceMutation.isPending}/>
                  </FormField>
                  {replaceProgress !== null && <UploadProgress percent={replaceProgress} label="Uploading replacement"/>}
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={closeReplacePanel}
                      disabled={replaceMutation.isPending}>Cancel</Button>
                    <Button type="submit" disabled={replaceMutation.isPending || Boolean(replaceFileError)}>
                      {replaceMutation.isPending ? "Replacing…" :
                        allowDuplicateReplace ? "Save separate version" : "Replace file"}
                    </Button>
                  </div>
                </form>}

                {editable && editingMetaId === doc.id && <form onSubmit={event => handleMetadata(event, doc)}
                  className="space-y-3 rounded-lg border border-border bg-muted/20 p-3" aria-label="Edit document metadata form">
                  <h4 className="text-sm font-semibold text-foreground">Edit document details</h4>
                  {metaError && <Alert variant="destructive">{metaError}</Alert>}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <FormField label="Document type" htmlFor={`meta-type-${doc.id}`} required>
                      <Select id={`meta-type-${doc.id}`} value={metaTypeId}
                        onChange={event => setMetaTypeId(event.target.value)} disabled={metadataMutation.isPending}>
                        {selectTypeOptions(doc.documentTypeId).map(type => <option key={type.id} value={type.id}>
                          {type.name}{type.isActive ? "" : " (inactive)"}
                        </option>)}
                      </Select>
                    </FormField>
                    <FormField label="Issue date" htmlFor={`meta-issue-date-${doc.id}`}>
                      <Input id={`meta-issue-date-${doc.id}`} type="date" value={metaIssueDate}
                        onChange={event => setMetaIssueDate(event.target.value)}
                        disabled={metadataMutation.isPending}/>
                    </FormField>
                    <FormField label="Issuing authority" htmlFor={`meta-issuer-${doc.id}`}>
                      <Input id={`meta-issuer-${doc.id}`} value={metaIssuingAuthority} maxLength={200}
                        onChange={event => setMetaIssuingAuthority(event.target.value)}
                        disabled={metadataMutation.isPending}/>
                    </FormField>
                    <FormField label="Expiration date" htmlFor={`meta-expiration-${doc.id}`}
                      required={Boolean(types.find(type => type.id === metaTypeId)?.requiresExpiration &&
                        !(metaIssueDate && types.find(type => type.id === metaTypeId)?.validityPeriodDays))}
                      description="If omitted, the configured validity period is calculated from the issue date.">
                      <Input id={`meta-expiration-${doc.id}`} type="date" value={metaExpiration}
                        onChange={event => setMetaExpiration(event.target.value)}
                        disabled={metadataMutation.isPending}/>
                    </FormField>
                  </div>
                  <FormField label="Remarks" htmlFor={`meta-remarks-${doc.id}`}>
                    <Input id={`meta-remarks-${doc.id}`} value={metaRemarks} maxLength={1000}
                      onChange={event => setMetaRemarks(event.target.value)}
                      disabled={metadataMutation.isPending}/>
                  </FormField>
                  <div className="flex flex-wrap justify-end gap-2">
                    <Button type="button" variant="outline" onClick={() => setEditingMetaId(null)}
                      disabled={metadataMutation.isPending}>Cancel</Button>
                    <Button type="submit" disabled={metadataMutation.isPending}>
                      {metadataMutation.isPending ? "Saving…" : "Save document details"}
                    </Button>
                  </div>
                </form>}

              </li>
            })}
              </ul>}
          </>}
  </div>
}
