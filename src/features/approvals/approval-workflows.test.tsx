import { pickSearchOption } from "@/test/searchable-select"
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react"
import { afterEach, expect, it, vi } from "vitest"
import RoutePreviewDialog from "./RoutePreviewDialog"
import WorkflowForm from "./WorkflowForm"
import { workflowsApi, type WorkflowDetails, type WorkflowOptions } from "./workflows-api"

const options: WorkflowOptions = {
  businessDate: "2026-12-27",
  applicationTypes: [{ code: "OVERTIME", name: "Overtime", isEnabled: true, isConsumerAvailable: false }],
  employees: [{ id: "employee-1", code: "E001", name: "Alex Santos" }, { id: "employee-2", code: "E002", name: "Cruz Reyes" }],
  departments: [{ id: "department-1", code: "HR", name: "Human Resources" }],
}
const details: WorkflowDetails = {
  workflow: {
    id: "workflow-1", applicationTypeCode: "OVERTIME", code: "OT", name: "Overtime approval", approvalMode: 2,
    coverageMode: 2, effectiveFrom: options.businessDate, effectiveTo: null, isActive: false, version: 1,
  },
  maximumLevels: 3,
  coverageIds: ["department-1"],
  levels: [{
    levelNumber: 1, name: "Review", completionRule: 2, allowSelfApproval: false, approverEmployeeIds: ["employee-1"],
  }],
  rowVersion: "AAAAAAAAAAA=",
}

afterEach(() => { vi.restoreAllMocks() })

it("creates a draft with dynamic department coverage and numbered approval levels", async () => {
  const save = vi.spyOn(workflowsApi, "save").mockResolvedValue(details)
  const saved = vi.fn()
  render(<WorkflowForm options={options} companyId="company-a" onClose={vi.fn()} onSaved={saved} />)
  fireEvent.change(screen.getByRole("combobox", { name: "Application type" }), { target: { value: "OVERTIME" } })
  fireEvent.change(screen.getByRole("textbox", { name: "Workflow code" }), { target: { value: "OT" } })
  fireEvent.change(screen.getByRole("textbox", { name: "Workflow name" }), { target: { value: "Overtime approval" } })
  fireEvent.change(screen.getByLabelText("Approval mode"), { target: { value: "2" } })
  fireEvent.change(screen.getByRole("combobox", { name: "Coverage" }), { target: { value: "2" } })
  fireEvent.click(screen.getByRole("checkbox", { name: "Human Resources (HR)" }))
  fireEvent.click(screen.getByRole("button", { name: "Add level" }))

  const first = within(screen.getByRole("group", { name: "Level 1" }))
  fireEvent.change(first.getByRole("textbox", { name: "Level name" }), { target: { value: "Review" } })
  fireEvent.change(first.getByLabelText("Completion rule"), { target: { value: "2" } })
  fireEvent.click(first.getByRole("checkbox", { name: "Alex Santos (E001)" }))
  const second = within(screen.getByRole("group", { name: "Level 2" }))
  fireEvent.change(second.getByRole("textbox", { name: "Level name" }), { target: { value: "Sign off" } })
  fireEvent.click(second.getByRole("checkbox", { name: "Cruz Reyes (E002)" }))
  fireEvent.click(second.getByRole("checkbox", { name: "Allow self-approval" }))

  fireEvent.click(screen.getByRole("button", { name: "Create draft" }))
  await waitFor(() => expect(saved).toHaveBeenCalledWith(details))
  expect(save).toHaveBeenCalledWith(expect.objectContaining({
    applicationTypeCode: "OVERTIME", approvalMode: 2, coverageMode: 2, coverageIds: ["department-1"],
    levels: [
      { levelNumber: 1, name: "Review", completionRule: 2, allowSelfApproval: false, approverEmployeeIds: ["employee-1"] },
      { levelNumber: 2, name: "Sign off", completionRule: 1, allowSelfApproval: true, approverEmployeeIds: ["employee-2"] },
    ],
  }), undefined, "company-a")
})

it("previews a workflow version for the selected applicant and business date", async () => {
  const preview = vi.spyOn(workflowsApi, "preview").mockResolvedValue({
    workflow: { ...details.workflow, version: 3 },
    workflowRevisionId: "revision-3",
    businessDate: options.businessDate,
    applicant: options.employees[0],
    levels: [{ levelNumber: 1, name: "Review", completionRule: 2, allowSelfApproval: false, approvers: [options.employees[1]] }],
  })
  render(<RoutePreviewDialog options={options} companyId="company-a" onClose={vi.fn()} />)
  fireEvent.change(screen.getByRole("combobox", { name: "Application type" }), { target: { value: "OVERTIME" } })
  await pickSearchOption(screen.getByRole("combobox", { name: "Applicant" }), /Alex Santos/)
  fireEvent.click(screen.getByRole("button", { name: "Preview route" }))

  const result = within(await screen.findByRole("region", { name: "Resolved workflow" }))
  expect(result.getByText(/Version 3/)).toBeTruthy()
  expect(result.getByText("Cruz Reyes (E002)")).toBeTruthy()
  expect(preview).toHaveBeenCalledWith("OVERTIME", "employee-1", options.businessDate, "company-a")
})
