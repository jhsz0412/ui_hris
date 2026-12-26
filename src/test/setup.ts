import { afterEach } from "vitest"
import { cleanup, configure } from "@testing-library/react"

// Under parallel test files, first renders can take longer than the 1s default
// and cause false failures. Allow enough time for UI and data mocks to settle.
configure({ asyncUtilTimeout: 3000 })

// Testing Library only auto-cleans when Vitest globals are enabled, which this
// project does not use. Cleaning up explicitly keeps each test isolated.
afterEach(() => {
  cleanup()
})
