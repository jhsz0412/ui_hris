import { apiRequest } from "@/services/api-client"
import { positionSchema, type Position, type PositionPayload } from "@/features/organization/positions/schemas/position-schema"

function parsePosition(response: unknown): Position {
  const result = positionSchema.safeParse(response)
  if (!result.success) throw new Error("The server returned invalid position data.")
  return result.data
}

export async function getPositions(signal?: AbortSignal): Promise<Position[]> {
  const response = await apiRequest<unknown>("/api/organization/positions", { signal })
  const result = positionSchema.array().safeParse(response)
  if (!result.success) throw new Error("The server returned invalid position data.")
  return result.data
}

export async function getPosition(id: string, signal?: AbortSignal): Promise<Position> {
  return parsePosition(await apiRequest<unknown>(`/api/organization/positions/${id}`, { signal }))
}

export async function createPosition(values: PositionPayload): Promise<Position> {
  return parsePosition(await apiRequest<unknown>("/api/organization/positions", { method: "POST", body: values }))
}

export async function updatePosition(id: string, values: PositionPayload): Promise<Position> {
  return parsePosition(await apiRequest<unknown>(`/api/organization/positions/${id}`, { method: "PUT", body: values }))
}

export async function setPositionStatus(id: string, values: { isActive: boolean; rowVersion: string }): Promise<Position> {
  return parsePosition(await apiRequest<unknown>(`/api/organization/positions/${id}/status`, { method: "PUT", body: values }))
}

export function deletePosition(id: string): Promise<void> {
  return apiRequest<void>(`/api/organization/positions/${id}`, { method: "DELETE" })
}
