import { Navigate } from "react-router-dom"

export default function LeaveCalendarRedirect() {
  return <Navigate to="/scheduling/calendar" replace />
}
