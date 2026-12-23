import { apiRequest } from "@/services/api-client"
import { positionSchema, type Position } from "@/features/organization/positions/schemas/position-schema"

export async function getPositions(signal?: AbortSignal): Promise<Position[]> {
  const response = await apiRequest<unknown>("/api/organization/positions", { signal })
  const result = positionSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid position data.")
  return result.data
}
