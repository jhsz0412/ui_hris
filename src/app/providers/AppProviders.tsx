import { useEffect, useState, type ReactNode } from "react"
import { Provider } from "react-redux"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { store } from "@/app/store/store"
import ThemeProvider from "@/app/providers/ThemeProvider"
import { Toaster } from "@/components/ui/toaster"
import { companyContext } from "@/services/company-context"

export default function AppProviders({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({
    defaultOptions: { mutations: { gcTime: 0, retry: false } },
  }))

  useEffect(() => companyContext.onCompanyChange(() => {
    void client.cancelQueries()
    client.clear()
  }), [client])

  useEffect(() => () => { void client.cancelQueries(); client.clear() }, [client])
  return <ThemeProvider><Provider store={store}>
    <QueryClientProvider client={client}>{children}<Toaster/></QueryClientProvider>
  </Provider></ThemeProvider>
}
