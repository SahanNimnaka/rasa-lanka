import type { ReactNode } from 'react'
import { ShieldAlert } from 'lucide-react'
import { Link, Navigate, useLocation } from 'react-router-dom'
import { useAuth } from '../../context/authStore'
import { useAdminMe } from '../../hooks/queries/useAdmin'
import { toApiError } from '../../services/api'
import { Card } from '../ui/Card'
import { LoadingIndicator } from '../ui/LoadingIndicator'

export interface AdminRouteProps {
  children: ReactNode
}

function CenteredPage({ children }: { children: ReactNode }) {
  return (
    <main className="flex min-h-dvh items-center justify-center p-6">
      {children}
    </main>
  )
}

/**
 * Shows admin pages only to a logged-in admin. A guest is sent to the login
 * page; a normal user sees an "admin access only" message.
 */
export function AdminRoute({ children }: AdminRouteProps) {
  const { status } = useAuth()
  const location = useLocation()
  const adminQuery = useAdminMe(status === 'authenticated')

  if (status === 'unauthenticated') {
    return <Navigate replace state={{ from: location }} to="/login" />
  }

  if (status === 'loading' || adminQuery.isPending) {
    return (
      <CenteredPage>
        <LoadingIndicator label="Checking admin access..." />
      </CenteredPage>
    )
  }

  if (adminQuery.isError) {
    const error = toApiError(adminQuery.error)
    const isForbidden = error.status === 403

    return (
      <CenteredPage>
        <Card className="max-w-md text-center">
          <ShieldAlert
            aria-hidden="true"
            className="mx-auto mb-3 h-10 w-10 text-chilli-red"
          />
          <h1 className="text-heading-3">
            {isForbidden ? 'Admin access only' : 'Could not check access'}
          </h1>
          <p className="mt-2 text-muted">
            {isForbidden
              ? 'This area is for RasaLanka administrators. Your account does not have admin access.'
              : error.message}
          </p>
          <Link
            className="mt-4 inline-block font-semibold text-fresh-green underline"
            to="/home"
          >
            Back to the app
          </Link>
        </Card>
      </CenteredPage>
    )
  }

  return <>{children}</>
}
