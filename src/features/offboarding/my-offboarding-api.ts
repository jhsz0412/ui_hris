import { apiRequest } from "@/services/api-client"
import type { ExitInterviewInput, OffboardingCase, TaskAction } from "./case-api"

const root = "/api/offboarding/mine"
export const myOffboardingApi = {
  mine: (companyId: string, signal: AbortSignal) =>
    apiRequest<OffboardingCase[]>(root, { companyId, companyIds: [companyId], signal }),
  taskAction: (companyId: string, id: string, taskId: string, body: TaskAction) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/tasks/" + taskId, { companyId, method: "POST", body }),
  saveExitInterview: (companyId: string, id: string, body: ExitInterviewInput) =>
    apiRequest<OffboardingCase>(root + "/" + id + "/exit-interview", { companyId, method: "POST", body }),
}
