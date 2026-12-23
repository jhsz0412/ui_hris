import { useQuery } from "@tanstack/react-query"
import { accounts } from "@/features/auth/api/accounts"

export const useAccount = () => useQuery({ queryKey: ["identity", "me"], queryFn: accounts.current, retry: false, staleTime: 30000 })
export const usePermission = (code: string) => useAccount().data?.permissions.includes(code) ?? false
